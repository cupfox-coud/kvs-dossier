"""OpticalPrinter: linear-light OpenGL 4.3 instanced renderer with temporal shutter supersampling."""

from __future__ import annotations

import contextlib
import math
from pathlib import Path
from typing import Callable, Iterator

import moderngl
import numpy as np

from .fonts import GlyphAtlas
from .lut import LutBank
from .math3d import I4, linear_rgb, project_point
from .media import MediaBank, SequenceHandle, VideoHandle
from .shaders import BLUR_FS, CHROME_FS, COPY_FS, MAIN_FS, MAIN_VS, POST_FS, QUAD_VS

CLEAR: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0)
INK: tuple[float, float, float, float] = linear_rgb("#131419")


class OpticalPrinter:
    """Multi-scale, multi-aspect linear-light GPU compositor with shutter motion blur."""

    def __init__(
        self,
        width: int = 1920,
        height: int = 1080,
        scale: float = 1.0,
        focal: float = 1750.0,
        max_media_cache: int = 48,
    ) -> None:
        self.width = int(width)
        self.height = int(height)
        self.scale = float(scale)
        self.focal = float(focal)
        self.dim = (max(16, int(round(self.width * self.scale))), max(16, int(round(self.height * self.scale))))
        self.ref_half = (self.width * 0.5, self.height * 0.5)

        gl = self.gl = moderngl.create_standalone_context(require=430)
        self.prog = gl.program(vertex_shader=MAIN_VS, fragment_shader=MAIN_FS)
        self.ch_prog = gl.program(vertex_shader=QUAD_VS, fragment_shader=CHROME_FS)
        self.blur_prog = gl.program(vertex_shader=QUAD_VS, fragment_shader=BLUR_FS)
        self.post_prog = gl.program(vertex_shader=QUAD_VS, fragment_shader=POST_FS)
        self.copy_prog = gl.program(vertex_shader=QUAD_VS, fragment_shader=COPY_FS)

        quad = gl.buffer(np.array([-1.0, -1.0, 1.0, -1.0, -1.0, 1.0, 1.0, 1.0], dtype="f4").tobytes())
        self.ib = gl.buffer(reserve=32 * 4 * 24000, dynamic=True)
        self.va = gl.vertex_array(
            self.prog,
            [(quad, "2f", "q"), (self.ib, " ".join(["4f"] * 8) + "/i", *[f"a{i}" for i in range(8)])],
        )
        self.q_va = {
            "ch": gl.vertex_array(self.ch_prog, [(quad, "2f", "q")]),
            "blur": gl.vertex_array(self.blur_prog, [(quad, "2f", "q")]),
            "post": gl.vertex_array(self.post_prog, [(quad, "2f", "q")]),
            "copy": gl.vertex_array(self.copy_prog, [(quad, "2f", "q")]),
        }
        self.mb = gl.buffer(reserve=64 * 4096, dynamic=True)
        self.pb = gl.buffer(reserve=16 * 16384, dynamic=True)
        self.cb = gl.buffer(reserve=32 * 1024, dynamic=True)

        def _f16_tex(d: tuple[int, int], ch: int = 4) -> moderngl.Texture:
            t = gl.texture(d, ch, dtype="f2")
            t.repeat_x = False
            t.repeat_y = False
            return t

        self.L = [_f16_tex(self.dim) for _ in range(4)]
        self.F = [gl.framebuffer([t]) for t in self.L]
        self.cht = _f16_tex(self.dim)
        self.chz = gl.texture(self.dim, 4, dtype="f4")
        self.chz.filter = (moderngl.NEAREST, moderngl.NEAREST)
        self.chf = gl.framebuffer([self.cht, self.chz])
        self.acc = gl.texture(self.dim, 4, dtype="f4")
        self.acc.repeat_x = False
        self.acc.repeat_y = False
        self.acf = gl.framebuffer([self.acc])

        self.bt = [
            (_f16_tex((max(4, self.dim[0] // k), max(4, self.dim[1] // k))),
             _f16_tex((max(4, self.dim[0] // k), max(4, self.dim[1] // k))))
            for k in (4, 12, 32)
        ]
        self.bf = [[gl.framebuffer([t]) for t in pair] for pair in self.bt]
        self.out_tex = gl.texture(self.dim, 3, dtype="f1")
        self.out_fbo = gl.framebuffer([self.out_tex])

        self.atlas = GlyphAtlas(gl)
        self.media = MediaBank(gl, max_cached=max_media_cache)
        self.luts = LutBank(gl)
        self._default_lut: tuple[str | Path, float] | None = None
        self.rec: dict[str, tuple[float, float]] | None = None
        self.fc: float = 0.0
        self.jit: tuple[float, float] = (0.0, 0.0)
        self._active_media: moderngl.Texture = self.media.placeholder
        self.reset()
        gl.enable(moderngl.BLEND)

    def set_lut(self, name_or_path: str | Path, strength: float = 1.0, persistent: bool = False) -> "OpticalPrinter":
        """Apply a 33^3 .cube 3D LUT ('pearl'|'brine'|'indigo'|'iris'|'dawn' or custom path)."""
        entry = (name_or_path, max(0.0, min(1.0, float(strength))))
        self.fx["lut"] = entry
        if persistent:
            self._default_lut = entry
        return self

    def clear_lut(self, persistent: bool = False) -> "OpticalPrinter":
        self.fx["lut"] = None
        if persistent:
            self._default_lut = None
        return self

    def reset(self) -> None:
        self.I: list[tuple[float, ...]] = []
        self.MS: list[np.ndarray] = []
        self.PS: list[tuple[float, float, float, float]] = []
        self.CS: list[tuple[float, ...]] = []
        self.C: np.ndarray = I4
        self.M: np.ndarray = I4
        self._mi: int | None = None
        self.tgt: int = 3
        self.blend: str = "normal"
        self.depth_test: float = 0.0
        self._clip: int = 0
        self._active_media = self.media.placeholder
        self.fx: dict = {
            "ca": 0.0,
            "cac": (0.5, 0.5),
            "bl": 0.52,
            "vig": 0.20,
            "grain": 0.026,
            "ev": 1.0,
            "th": 1.05,
            "lut": self._default_lut,
            "paper": 0.0,
            "paper_scale": 1.0,
        }

    # -------------------- 3-coordinate-space separation --------------------
    def camera(self, mat: np.ndarray) -> "OpticalPrinter":
        """Set world-to-view camera matrix (Coordinate Space 1)."""
        self.C = np.asarray(mat, dtype=np.float64)
        self._mi = None
        return self

    def at(self, mat: np.ndarray | None = None) -> "OpticalPrinter":
        """Set local object/hinge matrix (Coordinate Space 2)."""
        self.M = I4 if mat is None else np.asarray(mat, dtype=np.float64)
        self._mi = None
        return self

    @contextlib.contextmanager
    def screen(self) -> Iterator["OpticalPrinter"]:
        """Temporarily switch to screen-pinned coordinates (Coordinate Space 3)."""
        prev_c, prev_m, prev_mi = self.C, self.M, self._mi
        self.C = I4
        self.M = I4
        self._mi = None
        try:
            yield self
        finally:
            self.C, self.M, self._mi = prev_c, prev_m, prev_mi

    def _mat_idx(self) -> int:
        if self._mi is None:
            self._mi = len(self.MS)
            self.MS.append((self.C @ self.M).T.astype("f4"))
        return self._mi

    def proj(self, x: float, y: float, z: float = 0.0) -> tuple[float, float, float]:
        return project_point(self.C @ self.M, x, y, z, self.width, self.height, self.focal)

    def track(self, name: str, x: float, y: float, z: float = 0.0) -> None:
        """Record final screen pixel coordinates for cut-seam handoff verification."""
        if self.rec is not None:
            sx, sy, _ = self.proj(x, y, z)
            self.rec[name] = (sx, sy)

    # -------------------- State & clipping --------------------
    def clip(self, kind: str | None = None, *args, inv: bool = False) -> None:
        if kind is None:
            self._clip = 0
            return
        if kind == "c":
            v = (0.0, float(args[0]), float(args[1]), float(args[2]), 0.0, 0.0, 0.0, float(inv))
        elif kind == "r":
            ang = math.radians(args[4]) if len(args) > 4 else 0.0
            v = (1.0, float(args[0]), float(args[1]), float(args[2]) * 0.5, float(args[3]) * 0.5, ang, 0.0, float(inv))
        elif kind == "p":
            pts = args[0]
            offset = len(self.PS)
            self.PS.extend((float(px), float(py), 0.0, 0.0) for px, py in pts)
            v = (2.0, float(offset), float(len(pts)), 0.0, 0.0, 0.0, 0.0, float(inv))
        else:
            raise ValueError(f"Unknown clip kind: {kind!r}")
        self.CS.append(v)
        self._clip = len(self.CS)

    def mode(self, blend: str = "normal") -> None:
        b = {"n": "normal", "m": "multiply", "a": "add", "s": "screen"}.get(blend, blend)
        if b != self.blend:
            self.flush()
            self.blend = b

    def layer(self, idx: int, clear: tuple[float, float, float, float] | None = CLEAR) -> None:
        """Switch active render target (0..2 = offscreen resampling layers, 3 = main print sheet)."""
        self.flush()
        self.blend = "normal"
        self.tgt = int(idx)
        self._mi = None
        if clear is not None:
            self.F[self.tgt].use()
            self.gl.clear(clear[0] * clear[3], clear[1] * clear[3], clear[2] * clear[3], clear[3])

    def _bind_media(self, tex: moderngl.Texture) -> None:
        if tex is not self._active_media:
            self.flush()
            self._active_media = tex

    # -------------------- Primitive & typography API --------------------
    def raw(
        self,
        stype: int,
        x: float,
        y: float,
        hw: float,
        hh: float,
        rot: float = 0.0,
        p: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
        c: tuple[float, float, float, float] = INK,
        c2: tuple[float, float, float, float] = CLEAR,
        f: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
        q: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
        z: float = 0.0,
        st: float = 0.0,
        soft: float = 0.0,
        tex: float = 0.0,
        dep: float | None = None,
    ) -> None:
        dt = self.depth_test if dep is None else float(dep)
        self.I.append(
            (
                float(x), float(y), float(hw), float(hh),
                math.radians(rot), float(stype), float(self._mat_idx()), float(soft),
                float(p[0]), float(p[1]), float(p[2]), float(p[3]),
                float(c[0]), float(c[1]), float(c[2]), float(c[3]),
                float(c2[0]), float(c2[1]), float(c2[2]), float(c2[3]),
                float(f[0]) + 100.0 * float(self._clip), float(f[1]), float(f[2]), float(f[3]),
                float(q[0]), float(q[1]), float(q[2]), float(q[3]),
                float(z), float(st), float(tex), dt,
            )
        )

    def rect(self, x: float, y: float, w: float, h: float, c=INK, rot: float = 0.0, r: float = 0.0, **k) -> None:
        self.raw(0, x, y, w * 0.5, h * 0.5, rot, (r, 0.0, 0.0, 0.0), c, **k)

    def disc(self, x: float, y: float, r: float, c=INK, **k) -> None:
        self.raw(1, x, y, r, r, 0.0, (0.0, 0.0, 0.0, 0.0), c, **k)

    def ring(self, x: float, y: float, r: float, w: float, c=INK, **k) -> None:
        self.raw(1, x, y, r, r, 0.0, (0.0, 0.0, 0.0, 0.0), c, st=w, **k)

    def arc(self, x: float, y: float, r: float, w: float, a0: float, a1: float, c=INK, **k) -> None:
        if a1 - a0 <= 0.01:
            return
        self.raw(2, x, y, r + w * 0.5, r + w * 0.5, 0.0, (r, w, math.radians((a0 + a1) * 0.5), math.radians((a1 - a0) * 0.5)), c, **k)

    def ticks(
        self,
        x: float,
        y: float,
        r0: float,
        r1: float,
        n: int,
        c=INK,
        maj: int = 10,
        w: float = 2.0,
        minor: float = 0.42,
        a: float = 0.0,
        win: tuple[float, float] | None = None,
        **k,
    ) -> None:
        m = max(r0, r1)
        f = (0.0, math.radians(win[0]), 0.0, 0.0) if win else (0.0, 0.0, 0.0, 0.0)
        hw = math.radians(win[1]) if win else 0.0
        self.raw(3, x, y, m, m, 0.0, (r0, r1, float(n), float(maj)), c, f=f, q=(w, math.radians(a), minor, hw), **k)

    def ruler(self, x: float, y: float, w: float, h: float, c=INK, pitch: float = 10.0, maj: int = 10, tw: float = 2.0, minor: float = 0.45, rot: float = 0.0, **k) -> None:
        self.raw(4, x, y, w * 0.5, h * 0.5, rot, (pitch, float(maj), tw, minor), c, **k)

    def poly(self, pts: list[tuple[float, float]], c=INK, **k) -> None:
        offset = len(self.PS)
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        cx, cy = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5
        self.PS.extend((float(px - cx), float(py - cy), 0.0, 0.0) for px, py in pts)
        self.raw(5, cx, cy, (max(xs) - min(xs)) * 0.5, (max(ys) - min(ys)) * 0.5, 0.0, (float(offset), float(len(pts)), 0.0, 0.0), c, **k)

    def gear(self, x: float, y: float, r: float, n: int, d: float, c=INK, a: float = 0.0, hole: float = 0.0, **k) -> None:
        self.raw(7, x, y, r + d, r + d, 0.0, (r, float(n), d, math.radians(a)), c, q=(hole, 0.0, 0.0, 0.0), **k)

    def ngon(self, x: float, y: float, r: float, n: int, c=INK, a: float = 0.0, **k) -> None:
        self.raw(8, x, y, r, r, 0.0, (r, float(n), math.radians(a), 0.0), c, **k)

    def reg(self, x: float, y: float, r: float, c=INK, w: float = 2.0, rot: float = 0.0, **k) -> None:
        self.raw(9, x, y, r, r, rot, (w, 0.0, 0.0, 0.0), c, **k)

    def wave(self, x: float, y: float, w: float, h: float, amp: float, freq: float, phase: float = 0.0, stroke: float = 2.0, c=INK, rot: float = 0.0, **k) -> None:
        self.raw(10, x, y, w * 0.5, h * 0.5, rot, (amp, freq, phase, stroke), c, **k)

    def line(self, x0: float, y0: float, x1: float, y1: float, w: float, c=INK, **k) -> None:
        length = math.hypot(x1 - x0, y1 - y0)
        if length > 0.01:
            self.rect((x0 + x1) * 0.5, (y0 + y1) * 0.5, length, w, c, rot=math.degrees(math.atan2(y1 - y0, x1 - x0)), **k)

    def fill_bg(self, c, **k) -> None:
        with self.screen():
            self.rect(0.0, 0.0, self.width + 120.0, self.height + 120.0, c, **k)

    def width_of(self, txt: str, font: str = "sans", size: float = 48.0, tr: float = 0.0) -> float:
        if not txt:
            return 0.0
        vpx = size * self.scale
        return sum(self.atlas.glyph(ch, font, vpx)[9] * size + tr * size for ch in txt) - tr * size

    def text(
        self,
        txt: str,
        x: float,
        y: float,
        size: float,
        c=INK,
        font: str = "sans",
        tr: float = 0.0,
        an: float = 0.0,
        rot: float = 0.0,
        vis: int | None = None,
        **k,
    ) -> float:
        """Draw text with anchor `an` (0=left, 0.5=center, 1=right) on baseline `y`."""
        w = self.width_of(txt, font, size, tr)
        u = -w * an
        cs, sn = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        vpx = size * self.scale
        for i, ch in enumerate(txt):
            g = self.atlas.glyph(ch, font, vpx)
            if ch != " " and (vis is None or i < vis):
                px = u + (g[7] + g[5] * 0.5) * size
                py = (g[8] + g[6] * 0.5) * size
                self.raw(6, x + cs * px - sn * py, y + sn * px + cs * py, g[5] * size * 0.5, g[6] * size * 0.5, rot, g[:4], c, tex=float(g[4]), **k)
            u += g[9] * size + tr * size
        return w

    def ctext(
        self,
        txt: str,
        x: float,
        y: float,
        r: float,
        a: float,
        size: float,
        c=INK,
        font: str = "sans",
        tr: float = 0.06,
        flip: bool = False,
        **k,
    ) -> None:
        """Draw text curved along circular arc centered at (x, y) with radius `r`."""
        w = self.width_of(txt, font, size, tr)
        sgn = -1.0 if flip else 1.0
        u = -w * 0.5
        vpx = size * self.scale
        for ch in txt:
            g = self.atlas.glyph(ch, font, vpx)
            mid = u + g[9] * size * 0.5
            ang = math.radians(a) + sgn * mid / max(1.0, r)
            cx = x + r * math.cos(ang)
            cy = y + r * math.sin(ang)
            rot = math.degrees(ang) + 90.0 * sgn
            if ch != " ":
                px = (g[7] + g[5] * 0.5 - g[9] * 0.5) * size
                py = (g[8] + g[6] * 0.5) * size
                cs, sn = math.cos(math.radians(rot)), math.sin(math.radians(rot))
                self.raw(6, cx + cs * px - sn * py, cy + sn * px + cs * py, g[5] * size * 0.5, g[6] * size * 0.5, rot, g[:4], c, tex=float(g[4]), **k)
            u += g[9] * size + tr * size

    def vtext(
        self,
        txt: str,
        x: float,
        y: float,
        size: float,
        c=INK,
        font: str = "serif_zh",
        leading: float = 1.18,
        an: float = 0.0,
        rot: float = 0.0,
        vis: int | None = None,
        **k,
    ) -> float:
        """Draw a vertical CJK/editorial column centered horizontally on `x` (`an`: 0=top, 0.5=mid, 1=bottom)."""
        if not txt:
            return 0.0
        step = size * leading
        total_h = len(txt) * step
        top_y = -total_h * an
        cs, sn = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        vpx = size * self.scale
        dash_chars = "ー—―─–-"
        punct_chars = "。、，．"
        for i, ch in enumerate(txt):
            if ch.isspace() or (vis is not None and i >= vis):
                continue
            g = self.atlas.glyph(ch, font, vpx)
            cell_cy = top_y + (i + 0.5) * step
            glyph_rot = rot
            if ch in dash_chars:
                lx, ly = 0.0, cell_cy
                glyph_rot = rot + 90.0
            else:
                lx = (g[7] + g[5] * 0.5 - g[9] * 0.5) * size
                ly = cell_cy + 0.36 * size + (g[8] + g[6] * 0.5) * size
                if ch in punct_chars:
                    lx += 0.28 * size
                    ly -= 0.26 * size
            self.raw(
                6,
                x + cs * lx - sn * ly,
                y + sn * lx + cs * ly,
                g[5] * size * 0.5,
                g[6] * size * 0.5,
                glyph_rot,
                g[:4],
                c,
                tex=float(g[4]),
                **k,
            )
        return total_h

    # -------------------- Hybrid media API --------------------
    def image(
        self,
        src: str | Path | moderngl.Texture,
        x: float,
        y: float,
        w: float,
        h: float | None = None,
        rot: float = 0.0,
        uv: tuple[float, float, float, float] = (0.0, 0.0, 1.0, 1.0),
        tint: tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0),
        c2: tuple[float, float, float, float] = CLEAR,
        contrast: float = 1.0,
        exposure: float = 1.0,
        style: str = "direct",
        pitch: float = 7.0,
        angle: float = 0.6,
        preserve: float = 0.0,
        highlight: float = 0.86,
        z: float = 0.0,
        soft: float = 0.5,
        dep: float | None = None,
    ) -> None:
        """Draw a linear-light RGBA image/matte texture (`style`: direct|halftone|engraving|silhouette|duotone)."""
        tex = src if isinstance(src, moderngl.Texture) else self.media.load_image(src)
        self._bind_media(tex)
        if h is None:
            tw, th = tex.size
            h = w * (float(th) / max(1.0, float(tw)))
        fmode = {"direct": 12.0, "halftone": 13.0, "engraving": 14.0, "silhouette": 15.0, "duotone": 19.0}.get(style, 12.0)
        if fmode == 19.0:
            q = (contrast, exposure, preserve, 0.0)
            f_vec = (19.0, highlight, angle, 0.0)
        elif fmode == 12.0:
            q = (contrast, exposure, 0.0, 0.0)
            f_vec = (fmode, pitch, angle, 0.0)
        else:
            q = (0.0, 0.0, 0.0, 0.0)
            f_vec = (fmode, pitch, angle, 0.0)
        self.raw(11, x, y, w * 0.5, h * 0.5, rot, uv, c=tint, c2=c2, f=f_vec, q=q, z=z, soft=soft, dep=dep)

    def sequence(
        self,
        handle: SequenceHandle,
        t_sec: float,
        x: float,
        y: float,
        w: float,
        h: float | None = None,
        fps: float | None = None,
        loop: bool = True,
        pingpong: bool = False,
        rate: float = 1.0,
        **kwargs,
    ) -> None:
        """Draw the RGBA frame from a SequenceHandle at time `t_sec`."""
        tex = handle.get_at_time(t_sec, fps=fps, loop=loop, pingpong=pingpong, rate=rate)
        self.image(tex, x, y, w, h, **kwargs)

    def video(
        self,
        handle: VideoHandle,
        t_sec: float,
        x: float,
        y: float,
        w: float,
        h: float | None = None,
        loop: bool = False,
        rate: float = 1.0,
        start_sec: float = 0.0,
        **kwargs,
    ) -> None:
        """Draw a video frame from a VideoHandle at time `t_sec`."""
        tex = handle.get_at_time(t_sec, loop=loop, rate=rate, start_sec=start_sec)
        self.image(tex, x, y, w, h, **kwargs)

    # -------------------- Raymarched 3D centerpiece --------------------
    def chrome(
        self,
        rings: list[tuple],
        core: float = 60.0,
        glow: float = 1.0,
        blades: int = 0,
        blade_len: float = 0.0,
        blade_open: float = 0.0,
        spin: float = 0.0,
        M: np.ndarray | None = None,
        light: float = 1.0,
        floor_light: float = 0.0,
        accent_light: tuple[float, float, float] = (0.04, 0.14, 0.95),
        core_tint: tuple[float, float, float] = (0.94, 0.97, 1.0),
        floor_tint: tuple[float, float, float] = (0.55, 0.54, 0.50),
        paste: bool = True,
        bound: float | None = None,
    ) -> None:
        """Render raymarched brushed-metal rings + iris blades + light core with depth output."""
        self.flush()
        p = self.ch_prog
        fw = self.C @ (I4 if M is None else M)
        inv = np.linalg.inv(fw)
        n = min(6, len(rings))
        b_rad = bound or max(
            [core + 2.0] + [r[0] + r[1] + r[2] for r in rings[:n]] + ([blade_len * 1.8] if blades else [0.0])
        )
        uniforms = {
            "jit": self.jit,
            "ref_half": self.ref_half,
            "focal": self.focal,
            "inv_xf": tuple(inv.T.astype("f4").ravel()),
            "fw_xf": tuple(fw.T.astype("f4").ravel()),
            "core_r": float(core),
            "core_glow": float(glow),
            "blade_len": float(blade_len),
            "blade_open": float(blade_open),
            "light_gain": float(light),
            "spin": float(spin),
            "floor_light": float(floor_light),
            "bound_r": float(b_rad),
            "num_rings": n,
            "num_blades": int(blades),
            "accent_light": tuple(float(v) for v in accent_light),
            "core_tint": tuple(float(v) for v in core_tint),
            "floor_tint": tuple(float(v) for v in floor_tint),
        }
        for k, v in uniforms.items():
            if k in p:
                p[k].value = v
        if n > 0:
            pad = lambda arr: arr + [arr[-1]] * (6 - len(arr))
            p["rg"].value = pad([(r[0], r[1], r[2], 0.0) for r in rings[:n]])
            p["rx"].value = pad([(r[4], r[5], r[6], r[7]) for r in rings[:n]])
            p["tint"].value = pad([tuple(float(v) for v in r[8][:3]) for r in rings[:n]])
            p["rm"].value = pad([tuple(np.asarray(r[3], dtype="f4")[:3, :3].ravel()) for r in rings[:n]])
        self.chf.use()
        self.gl.clear()
        self.gl.disable(moderngl.BLEND)
        self.q_va["ch"].render(moderngl.TRIANGLE_STRIP)
        self.gl.enable(moderngl.BLEND)
        if paste:
            self.paste(self.cht)

    def paste(self, tex: moderngl.Texture, gain: float = 1.0) -> None:
        self.flush()
        self.F[self.tgt].use()
        tex.use(0)
        self.copy_prog["A"].value = 0
        self.copy_prog["g"].value = float(gain)
        self.gl.blend_func = (moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA)
        self.q_va["copy"].render(moderngl.TRIANGLE_STRIP)

    # -------------------- Flush & multi-sample shutter exposure --------------------
    def flush(self) -> None:
        if not self.I:
            return
        self.atlas.sync()
        n = len(self.I)
        self.mb.orphan()
        self.mb.write(np.asarray(self.MS, dtype="f4").tobytes())
        self.ib.orphan()
        self.ib.write(np.asarray(self.I, dtype="f4").tobytes())
        if self.PS:
            self.pb.orphan()
            self.pb.write(np.asarray(self.PS, dtype="f4").tobytes())
        if self.CS:
            self.cb.orphan()
            self.cb.write(np.asarray(self.CS, dtype="f4").tobytes())
        for buf, slot in ((self.mb, 1), (self.pb, 2), (self.cb, 3)):
            buf.bind_to_storage_buffer(slot)

        self.F[self.tgt].use()
        self.atlas.tex.use(0)
        for i in range(3):
            src_tex = self.L[i] if i != self.tgt else self.L[0 if self.tgt != 0 else 3]
            src_tex.use(1 + i)
        self.cht.use(4)
        self.chz.use(5)
        self._active_media.use(6)

        for k, v in (
            ("atlas", 0), ("L0", 1), ("L1", 2), ("L2", 3), ("CH", 4), ("CZ", 5), ("MEDIA", 6),
            ("res", (float(self.dim[0]), float(self.dim[1]))),
            ("ref_half", self.ref_half),
            ("focal", self.focal),
            ("jit", self.jit),
        ):
            if k in self.prog:
                self.prog[k].value = v

        if self.blend == "multiply":
            self.gl.blend_func = (moderngl.DST_COLOR, moderngl.ONE_MINUS_SRC_ALPHA)
        elif self.blend == "screen":
            self.gl.blend_func = (moderngl.ONE_MINUS_DST_COLOR, moderngl.ONE)
        elif self.blend == "add":
            self.gl.blend_func = (moderngl.ONE, moderngl.ONE)
        else:
            self.gl.blend_func = (moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA)

        self.va.render(moderngl.TRIANGLE_STRIP, vertices=4, instances=n)
        self.I.clear()

    def expose(
        self,
        draw_fn: Callable[["OpticalPrinter", float], None],
        frame_idx: float,
        shutter: float = 0.5,
        samples: int = 24,
    ) -> np.ndarray:
        """Render frame_idx with linear-light temporal supersampling + 3-tier HDR bloom."""
        n = max(1, int(samples))
        self.acf.use()
        self.gl.clear()
        rng = np.random.default_rng(int(round(frame_idx)) + 17)
        offset = rng.random(2)
        self.fc = float(frame_idx)

        def _tri(u: float) -> float:
            return (math.sqrt(2.0 * u) - 1.0 if u < 0.5 else 1.0 - math.sqrt(2.0 - 2.0 * u)) * 0.95

        for i in range(n):
            self.reset()
            if n == 1:
                self.jit = (0.0, 0.0)
                sub_f = float(frame_idx)
            else:
                j = (offset + np.array([i * 0.7548776662, i * 0.5698402909])) % 1.0
                self.jit = (_tri(float(j[0])) * 2.0 / self.dim[0], _tri(float(j[1])) * 2.0 / self.dim[1])
                sub_f = float(frame_idx) + shutter * ((i + 0.5) / float(n) - 0.5)
            self.layer(3, (0.0, 0.0, 0.0, 1.0))
            draw_fn(self, sub_f)
            self.flush()
            self.acf.use()
            self.L[3].use(0)
            self.copy_prog["A"].value = 0
            self.copy_prog["g"].value = 1.0 / float(n)
            self.gl.blend_func = (moderngl.ONE, moderngl.ONE)
            self.q_va["copy"].render(moderngl.TRIANGLE_STRIP)

        # 3-tier separable Gaussian bloom
        self.gl.disable(moderngl.BLEND)
        src = self.acc
        for k, (pair, fbs) in enumerate(zip(self.bt, self.bf)):
            for j, (tx, axis) in enumerate(((src, (1.0, 0.0)), (pair[0], (0.0, 1.0)))):
                fbs[j].use()
                tx.use(0)
                self.blur_prog["A"].value = 0
                self.blur_prog["th"].value = float(self.fx["th"]) if (k == 0 and j == 0) else 0.0
                self.blur_prog["dir"].value = (axis[0] * 1.1 / pair[0].size[0], axis[1] * 1.1 / pair[0].size[1])
                self.q_va["blur"].render(moderngl.TRIANGLE_STRIP)
            src = pair[1]

        self.out_fbo.use()
        for i, tex in enumerate((self.acc, self.bt[0][1], self.bt[1][1], self.bt[2][1])):
            tex.use(i)
        lut_cfg = self.fx.get("lut")
        if lut_cfg and lut_cfg[1] > 0.001:
            lut_tex, lut_data = self.luts.load(lut_cfg[0])
            lut_tex.use(4)
            lut_mix = float(lut_cfg[1])
            lut_size = float(lut_data.size)
            lut_min = lut_data.domain_min
            lut_max = lut_data.domain_max
        else:
            self.luts.fallback.use(4)
            lut_mix = 0.0
            lut_size = 1.0
            lut_min = (0.0, 0.0, 0.0)
            lut_max = (1.0, 1.0, 1.0)
        for k, v in (
            ("A", 0), ("B1", 1), ("B2", 2), ("B3", 3), ("LUT", 4),
            ("seed", float(int(round(frame_idx)) % 977)),
            ("ca", float(self.fx["ca"])),
            ("cac", tuple(self.fx["cac"])),
            ("bl", float(self.fx["bl"])),
            ("vig", float(self.fx["vig"])),
            ("grain", float(self.fx["grain"])),
            ("ev", float(self.fx["ev"])),
            ("paper", float(self.fx.get("paper", 0.0))),
            ("paper_scale", float(self.fx.get("paper_scale", 1.0))),
            ("lut_mix", lut_mix),
            ("lut_size", lut_size),
            ("lut_min", lut_min),
            ("lut_max", lut_max),
        ):
            if k in self.post_prog:
                self.post_prog[k].value = v
        self.q_va["post"].render(moderngl.TRIANGLE_STRIP)
        self.gl.enable(moderngl.BLEND)
        return np.frombuffer(self.out_fbo.read(components=3, alignment=1), dtype="u1").reshape(self.dim[1], self.dim[0], 3)[::-1].copy()

    def release(self) -> None:
        self.luts.release()
        self.media.release()
        self.atlas.release()
        self.gl.release()
