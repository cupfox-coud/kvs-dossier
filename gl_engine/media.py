"""Linear-light GPU media bridge for images, RGBA frame sequences, and video clips.

Uploads PIL images / matte-video RGBA sequences / Blender transparent passes / MP4 frames
as premultiplied linear-light float16 OpenGL textures with bounded LRU eviction.
Rows are kept top-down (PIL/OpenCV row 0 -> texture v=0) matching the quad shader UV convention.
"""

from __future__ import annotations

from collections import OrderedDict
from pathlib import Path
from typing import Iterable

import moderngl
import numpy as np
from PIL import Image

from .math3d import srgb_to_linear_array


def _pil_to_linear_premult_f2(img: Image.Image) -> tuple[bytes, tuple[int, int]]:
    rgba = np.asarray(img.convert("RGBA"), dtype=np.float32) / 255.0
    rgba = srgb_to_linear_array(rgba)
    alpha = rgba[..., 3:4]
    rgba[..., :3] *= alpha
    f16 = rgba.astype(np.float16)
    h, w = f16.shape[:2]
    return f16.tobytes(), (w, h)


def _bgr_to_linear_f2(bgr: np.ndarray) -> tuple[bytes, tuple[int, int]]:
    rgb = bgr[..., ::-1].astype(np.float32) / 255.0
    rgb = srgb_to_linear_array(rgb)
    h, w = rgb.shape[:2]
    rgba = np.empty((h, w, 4), dtype=np.float16)
    rgba[..., :3] = rgb.astype(np.float16)
    rgba[..., 3] = np.float16(1.0)
    return rgba.tobytes(), (w, h)


def _natural_key(path: Path) -> tuple:
    parts: list[tuple[int, int | str]] = []
    buf = ""
    is_num = False
    for ch in path.stem:
        if ch.isdigit() != is_num and buf:
            parts.append((0, int(buf)) if is_num else (1, buf.lower()))
            buf = ""
        is_num = ch.isdigit()
        buf += ch
    if buf:
        parts.append((0, int(buf)) if is_num else (1, buf.lower()))
    return tuple(parts)


class SequenceHandle:
    """Indexed RGBA frame sequence (e.g. from asset_prep.py matte-video --seq)."""

    def __init__(self, bank: "MediaBank", key: str, files: list[Path], fps: float = 30.0) -> None:
        if not files:
            raise ValueError(f"Empty frame sequence: {key}")
        self.bank = bank
        self.key = key
        self.files = files
        self.fps = float(fps)
        self.count = len(files)
        with Image.open(files[0]) as im:
            self.size = im.size  # (w, h)

    def frame_index(
        self,
        t_sec: float,
        fps: float | None = None,
        loop: bool = True,
        pingpong: bool = False,
        rate: float = 1.0,
    ) -> int:
        eff_fps = self.fps if fps is None else float(fps)
        raw = int(round(max(0.0, t_sec) * rate * eff_fps))
        n = self.count
        if n <= 1:
            return 0
        if pingpong:
            period = 2 * (n - 1)
            k = raw % period if loop else min(raw, period)
            return k if k < n else period - k
        return raw % n if loop else min(n - 1, raw)

    def get_frame(self, idx: int) -> moderngl.Texture:
        i = max(0, min(self.count - 1, int(idx)))
        return self.bank.load_image(self.files[i])

    def get_at_time(
        self,
        t_sec: float,
        fps: float | None = None,
        loop: bool = True,
        pingpong: bool = False,
        rate: float = 1.0,
    ) -> moderngl.Texture:
        return self.get_frame(self.frame_index(t_sec, fps=fps, loop=loop, pingpong=pingpong, rate=rate))


class VideoHandle:
    """OpenCV-backed video frame provider with LRU GPU texture caching."""

    def __init__(self, bank: "MediaBank", path: Path) -> None:
        import cv2

        self.bank = bank
        self.path = path.resolve()
        self._cap = cv2.VideoCapture(str(self.path))
        if not self._cap.isOpened():
            raise RuntimeError(f"Could not open video: {self.path}")
        self.fps = float(self._cap.get(cv2.CAP_PROP_FPS) or 30.0)
        self.count = max(1, int(self._cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1))
        self.size = (
            int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
            int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT)),
        )
        self._last_idx = -1

    def get_frame(self, idx: int) -> moderngl.Texture:
        import cv2

        i = max(0, min(self.count - 1, int(idx)))
        cache_key = f"vid:{self.path}:{i}"
        cached = self.bank._get_cached(cache_key)
        if cached is not None:
            return cached
        if i != self._last_idx + 1:
            self._cap.set(cv2.CAP_PROP_POS_FRAMES, float(i))
        ok, bgr = self._cap.read()
        if not ok:
            self._cap.set(cv2.CAP_PROP_POS_FRAMES, 0.0)
            ok, bgr = self._cap.read()
            if not ok:
                raise RuntimeError(f"Failed reading frame {i} from {self.path}")
        self._last_idx = i
        data, dim = _bgr_to_linear_f2(bgr)
        return self.bank._upload_rgba_f2(cache_key, dim, data)

    def get_at_time(
        self, t_sec: float, loop: bool = False, rate: float = 1.0, start_sec: float = 0.0
    ) -> moderngl.Texture:
        raw = int(round(max(0.0, start_sec + t_sec * rate) * self.fps))
        idx = raw % self.count if loop else min(self.count - 1, raw)
        return self.get_frame(idx)

    def release(self) -> None:
        if self._cap is not None:
            self._cap.release()
            self._cap = None


class MediaBank:
    """Bounded LRU GPU texture cache for still images, RGBA sequences, and video clips."""

    def __init__(self, gl: moderngl.Context, max_cached: int = 48) -> None:
        self.gl = gl
        self.max_cached = max(8, int(max_cached))
        self._cache: OrderedDict[str, moderngl.Texture] = OrderedDict()
        self._seqs: dict[str, SequenceHandle] = {}
        self._videos: dict[str, VideoHandle] = {}
        self._placeholder = self._make_placeholder()

    def _make_placeholder(self) -> moderngl.Texture:
        px = np.ones((1, 1, 4), dtype=np.float16)
        tex = self.gl.texture((1, 1), 4, data=px.tobytes(), dtype="f2")
        tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
        return tex

    @property
    def placeholder(self) -> moderngl.Texture:
        return self._placeholder

    def _get_cached(self, key: str) -> moderngl.Texture | None:
        tex = self._cache.get(key)
        if tex is not None:
            self._cache.move_to_end(key)
        return tex

    def _upload_rgba_f2(self, key: str, dim: tuple[int, int], data: bytes) -> moderngl.Texture:
        existing = self._cache.get(key)
        if existing is not None:
            self._cache.move_to_end(key)
            return existing
        while len(self._cache) >= self.max_cached:
            _, old = self._cache.popitem(last=False)
            old.release()
        tex = self.gl.texture(dim, 4, data=data, dtype="f2")
        tex.repeat_x = False
        tex.repeat_y = False
        tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
        try:
            tex.anisotropy = 8.0
        except Exception:
            pass
        tex.build_mipmaps()
        self._cache[key] = tex
        return tex

    def load_image(self, path: str | Path) -> moderngl.Texture:
        p = Path(path).resolve()
        key = f"img:{p}"
        cached = self._get_cached(key)
        if cached is not None:
            return cached
        with Image.open(p) as im:
            data, dim = _pil_to_linear_premult_f2(im)
        return self._upload_rgba_f2(key, dim, data)

    def load_sequence(
        self, dir_or_glob: str | Path, fps: float = 30.0, exts: Iterable[str] = (".png", ".webp", ".jpg", ".jpeg")
    ) -> SequenceHandle:
        s = str(dir_or_glob)
        if s in self._seqs:
            return self._seqs[s]
        p = Path(s)
        if p.is_dir():
            ext_set = {e.lower() for e in exts}
            files = sorted((f for f in p.iterdir() if f.is_file() and f.suffix.lower() in ext_set), key=_natural_key)
        else:
            parent = p.parent if p.parent != Path("") else Path(".")
            files = sorted(parent.glob(p.name), key=_natural_key)
        handle = SequenceHandle(self, s, files, fps=fps)
        self._seqs[s] = handle
        return handle

    def load_video(self, path: str | Path) -> VideoHandle:
        p = Path(path).resolve()
        key = str(p)
        if key not in self._videos:
            self._videos[key] = VideoHandle(self, p)
        return self._videos[key]

    def release(self) -> None:
        for vid in self._videos.values():
            vid.release()
        self._videos.clear()
        for tex in self._cache.values():
            tex.release()
        self._cache.clear()
        self._seqs.clear()
        self._placeholder.release()
