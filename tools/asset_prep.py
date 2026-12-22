#!/usr/bin/env python3
"""asset_prep.py : turn raw generations into film-ready assets.

    uv run --project tools python tools/asset_prep.py cutout <in.png> <out.png> [--method auto|model|key] [--max 2400] [--pad 0.04]
        Role A HERO_CUTOUT. Removes the background -> transparent PNG, trims to the subject,
        de-fringes the edge, and writes side files next to <out>:
            <out>.matte.png   alpha matte          <out>.edge.png   rim/edge mask (for rim light)
            <out>.depth.png   pseudo depth (centre of mass near, silhouette edge far) for 2.5D parallax
            <out>.qc.json     coverage, bbox, cropped-edge check, method used  -> PASS / FAIL
        method auto = segmentation model (rembg) first, solid-background keying as fallback.

    uv run --project tools python tools/asset_prep.py video <in.mp4> <out.mp4> [--fps 30] [--size 1920x1080] [--fit cover|contain]
            [--start S] [--dur D] [--speed 1.0] [--reverse]
        Role C TK66_CLIP. Conforms a clip to the film's fps and size, cuts the 1.2-3.5 s slice,
        strips audio, encodes all-intra H.264 so every frame seeks exactly in Remotion.

    uv run --project tools python tools/asset_prep.py matte-video <in.mp4> <out_base> [--fps 30] [--size 1920x1080] [--start S] [--dur D]
            [--speed 1.0] [--model auto|birefnet-general|isnet-anime|isnet-general-use|u2net] [--smooth 1.0] [--seq] [--bg]
        Moving foreground of a clip: the figure cut out on every frame, the mattes steadied in time so the
        edge does not boil, the rim de-fringed. Writes
            <out_base>_fg.webm      VP9 with alpha, every frame a key frame   -> matte('<name>_fg.webm') in the engine
            <out_base>_bg.mp4       the same slice, whole picture (all-intra H.264) -> vid(...) as the back layer   (--bg)
            <out_base>_fg_seq/      0001.webp ... numbered stills with alpha        -> <MatteSequence>              (--seq)
            <out_base>_fg.sheet.jpg six frames on a loud ground to judge the edge by eye
            <out_base>_fg.qc.json   coverage per frame, edge flicker before / after smoothing -> PASS / FAIL
        Use the same --start / --dur / --speed / --size for the back clip, or pass --bg, so both stay registered.

    uv run --project tools python tools/asset_prep.py plate <in> <out.jpg> [--size 2560x1440]
        Role B PLATE_OR_TEX. Fit and save a plate / texture.

    uv run --project tools python tools/asset_prep.py probe <file>
    uv run --project tools python tools/asset_prep.py manifest <film>/public -o <film>/assets.json
        Scan a public folder and write the Asset List JSON skeleton (role guessed from the file name
        prefix: hero_ / plate_ / tex_ / clip_).
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")


# ---------------------------------------------------------------- GPU session
_GPU = (("CUDAExecutionProvider", "cuda"), ("DmlExecutionProvider", "directml"))
# Measured on an RTX 4070 Ti SUPER with birefnet-general (1080p frame): onnxruntime's memory-pattern planner makes
# the model spill past 16 GB of video memory (2.7 s a frame); with it off, a heuristic convolution pick and the small
# cuDNN workspace it is 0.38 s a frame in 11.7 GB. isnet-anime: 0.09 s a frame.
_GPU_OPTS = {"CUDAExecutionProvider": {"cudnn_conv_algo_search": "HEURISTIC", "cudnn_conv_use_max_workspace": "0"}}


def _new(name: str, providers: list):
    """rembg's session class built directly, so the session options are ours (rembg's new_session hides them)."""
    import os

    import onnxruntime as ort
    from rembg.sessions import sessions_class

    cls = next((c for c in sessions_class if c.name() == name), None)
    if cls is None:
        raise ValueError(f"no rembg model named {name}")
    so = ort.SessionOptions()
    so.enable_mem_pattern = False
    so.log_severity_level = 3
    if "OMP_NUM_THREADS" in os.environ:
        so.inter_op_num_threads = so.intra_op_num_threads = int(os.environ["OMP_NUM_THREADS"])
    return cls(name, so, providers=providers)


def _session(name: str):
    """rembg session on the GPU when the runtime has one (CUDA, then DirectML), else CPU. Returns (session, provider).

    KVS_CUTOUT_DEVICE=cpu forces the CPU. A GPU that is listed but fails to start (missing DLL, no memory) is
    reported on stderr and the CPU takes over: the cutout still gets made.
    """
    import os

    import onnxruntime as ort

    want = os.environ.get("KVS_CUTOUT_DEVICE", "auto").lower()
    have = ort.get_available_providers()
    if want != "cpu":
        if hasattr(ort, "preload_dlls"):  # CUDA / cuDNN shipped as wheels: put their DLLs on the path
            try:
                ort.preload_dlls()
            except Exception:
                pass
        for prov, tag in _GPU:
            if prov not in have or want not in ("auto", "gpu", tag):
                continue
            try:
                s = _new(name, [(prov, _GPU_OPTS[prov]) if prov in _GPU_OPTS else prov, "CPUExecutionProvider"])
                got = s.inner_session.get_providers()
                if got and got[0] == prov:
                    return s, prov
                print(f"cutout: {prov} is listed but did not start for {name} (got {got}); trying the next device", file=sys.stderr)
            except Exception as e:
                print(f"cutout: {prov} failed for {name}: {str(e)[:200]}", file=sys.stderr)
    return _new(name, ["CPUExecutionProvider"]), "CPUExecutionProvider"


# ---------------------------------------------------------------- cutout
def _key_matte(rgb: np.ndarray) -> np.ndarray:
    """Solid / near-solid background removal: border colour model + flood fill from the frame edge."""
    import cv2

    h, w = rgb.shape[:2]
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    b = max(4, min(h, w) // 60)
    border = np.concatenate([lab[:b].reshape(-1, 3), lab[-b:].reshape(-1, 3), lab[:, :b].reshape(-1, 3), lab[:, -b:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    spread = float(np.percentile(np.linalg.norm(border - bg, axis=1), 90))
    dist = np.linalg.norm(lab - bg, axis=2)
    thr = max(10.0, spread * 2.2 + 6)
    near = (dist < thr).astype(np.uint8)
    # only background that is connected to the frame edge counts (keeps same-coloured details inside the subject)
    mask = np.zeros((h + 2, w + 2), np.uint8)
    flood = near.copy()
    for x in range(0, w, max(1, w // 200)):
        for y in (0, h - 1):
            if flood[y, x] == 1:
                cv2.floodFill(flood, mask, (x, y), 2)
    for y in range(0, h, max(1, h // 200)):
        for x in (0, w - 1):
            if flood[y, x] == 1:
                cv2.floodFill(flood, mask, (x, y), 2)
    bgmask = flood == 2
    # soft edge: alpha ramps with colour distance in a thin band around the hard matte
    hard = (~bgmask).astype(np.uint8)
    band = cv2.dilate(hard, np.ones((5, 5), np.uint8)) - cv2.erode(hard, np.ones((5, 5), np.uint8))
    soft = np.clip((dist - thr * 0.55) / (thr * 0.9), 0, 1)
    alpha = hard.astype(np.float32)
    edge_bg = (band == 1) & bgmask  # background pixels hugging the subject keep partial alpha (anti-aliasing, hair)
    alpha[edge_bg] = soft[edge_bg]
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.8)
    return alpha


def _model_matte(img: Image.Image) -> np.ndarray:
    import time

    from rembg import remove

    last = None
    for name in ("birefnet-general", "isnet-general-use", "u2net"):
        try:
            t0 = time.time()
            session, prov = _session(name)
            out = remove(img, session=session, only_mask=True, post_process_mask=False)
            print(f"cutout: model {name} on {prov}, {time.time() - t0:.1f} s", file=sys.stderr)
            return np.asarray(out.convert("L"), dtype=np.float32) / 255.0
        except Exception as e:  # model download blocked, onnx error... try the next one
            last = e
    raise RuntimeError(f"no segmentation model available: {last}")


def _defringe(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """Replace colour in the semi-transparent rim with the nearest solid subject colour (kills the bg halo)."""
    import cv2

    solid = (alpha > 0.95).astype(np.uint8)
    if solid.sum() == 0:
        return rgb
    src = rgb.copy()
    src[solid == 0] = 0
    k = np.ones((3, 3), np.uint8)
    filled, cover = src.astype(np.float32), solid.astype(np.float32)
    for _ in range(6):  # push solid colours outward a few px
        f2 = cv2.blur(filled * cover[..., None], (5, 5))
        c2 = cv2.blur(cover, (5, 5))
        grow = (c2 > 0.01) & (cover < 0.5)
        filled[grow] = (f2[grow] / c2[grow][:, None])
        cover[grow] = 1
    out = rgb.astype(np.float32)
    rim = (alpha > 0.01) & (alpha <= 0.95) & (cover > 0.5)
    out[rim] = filled[rim]
    _ = k
    return np.clip(out, 0, 255).astype(np.uint8)


def cutout(a: argparse.Namespace) -> None:
    import cv2

    src = Image.open(a.input).convert("RGBA")
    arr = np.asarray(src)
    rgb = arr[..., :3].copy()
    method = a.method
    alpha = None
    used = None
    if arr[..., 3].min() < 250:  # already transparent
        alpha, used = arr[..., 3].astype(np.float32) / 255.0, "source-alpha"
    if alpha is None and method in ("auto", "model"):
        try:
            alpha, used = _model_matte(src.convert("RGB")), "model"
        except Exception as e:
            if method == "model":
                sys.exit(f"cutout: {e}")
            print(f"cutout: model unavailable ({e}); falling back to solid-background keying", file=sys.stderr)
    key_alpha = None
    if alpha is None or method == "auto":
        key_alpha = _key_matte(rgb)
    if alpha is None:
        alpha, used = key_alpha, "key"
    elif used == "model" and key_alpha is not None:
        # a clean solid background makes keying very exact on fine detail (hair, straps);
        # trust the key where both agree it is subject, and the model for holes and soft areas
        agree = float(((key_alpha > 0.5) == (alpha > 0.5)).mean())
        if agree > 0.93:
            alpha = np.clip(np.maximum(alpha * (key_alpha > 0.02), key_alpha * (alpha > 0.3)), 0, 1)
            used = "model+key"
    # enclosed pockets of a saturated key ground (between an arm and the body, inside a loop of hose) never touch the
    # frame edge, so the flood fill keeps them. When the ground is a strong key colour, remove them by colour.
    pockets = 0
    lab_img = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    bw = max(4, min(rgb.shape[:2]) // 60)
    border = np.concatenate([lab_img[:bw].reshape(-1, 3), lab_img[-bw:].reshape(-1, 3), lab_img[:, :bw].reshape(-1, 3), lab_img[:, -bw:].reshape(-1, 3)])
    bg_lab = np.median(border, axis=0)
    if used != "source-alpha" and float(np.hypot(bg_lab[1] - 128, bg_lab[2] - 128)) > 45:
        d = np.linalg.norm(lab_img - bg_lab, axis=2)
        keep_k = np.clip((d - 30) / 45, 0, 1)  # at the key colour -> 0, clearly different -> 1; the blended rim goes semi-transparent and is recoloured by _defringe
        pockets = int(((alpha > 0.5) & (keep_k < 0.5)).sum())
        alpha = alpha * keep_k
    # drop specks: keep components above 0.2% of the subject area
    hard = (alpha > 0.5).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(hard, 8)
    if n > 2:
        area = stats[1:, cv2.CC_STAT_AREA]
        keep = np.zeros(n, bool)
        keep[1:] = area >= max(64, area.max() * 0.002)
        alpha = alpha * cv2.dilate(keep[lab].astype(np.uint8), np.ones((7, 7), np.uint8))
    rgb = _defringe(rgb, alpha)
    # despill what the key ground left in blended edge pixels (the two standard keys: magenta and green): completely within
    # 6 px of the outline, where a cast shows as a thin violet or green line on any flat ground; with a tolerance inside
    if used != "source-alpha" and float(np.hypot(bg_lab[1] - 128, bg_lab[2] - 128)) > 45:
        bg_rgb = cv2.cvtColor(bg_lab.reshape(1, 1, 3).astype(np.uint8), cv2.COLOR_LAB2RGB).reshape(3).astype(np.float32)
        f = rgb.astype(np.float32)
        rim = cv2.distanceTransform((alpha > 0.5).astype(np.uint8), cv2.DIST_L2, 5) <= 6
        tol = np.where(rim, 0.0, 8.0)
        if bg_rgb[0] > bg_rgb[1] + 60 and bg_rgb[2] > bg_rgb[1] + 60:  # magenta
            spill = np.clip(np.minimum(f[..., 0], f[..., 2]) - f[..., 1] - tol, 0, None)
            f[..., 0] -= spill
            f[..., 2] -= spill * np.where(rim, 1.0, 0.6)
        elif bg_rgb[1] > bg_rgb[0] + 60 and bg_rgb[1] > bg_rgb[2] + 60:  # green
            f[..., 1] = np.minimum(f[..., 1], np.maximum(f[..., 0], f[..., 2]) + tol)
        rgb = np.clip(f, 0, 255).astype(np.uint8)

    h, w = alpha.shape
    ys, xs = np.where(alpha > 0.05)
    if len(xs) == 0:
        sys.exit("cutout: nothing left after background removal")
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    m = max(2, int(min(h, w) * 0.004))
    touches = {"left": x0 <= m, "right": x1 >= w - m, "top": y0 <= m, "bottom": y1 >= h - m}
    coverage = float((alpha > 0.5).mean())
    pad = int(max(x1 - x0, y1 - y0) * a.pad)
    cx0, cy0, cx1, cy1 = max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)
    out = np.dstack([rgb, (alpha * 255).astype(np.uint8)])[cy0:cy1, cx0:cx1]
    im = Image.fromarray(out, "RGBA")
    if max(im.size) > a.max:
        s = a.max / max(im.size)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    outp = Path(a.output)
    outp.parent.mkdir(parents=True, exist_ok=True)
    im.save(outp)
    al = np.asarray(im)[..., 3]
    Image.fromarray(al, "L").save(f"{outp}.matte.png")
    edge = cv2.morphologyEx((al > 127).astype(np.uint8) * 255, cv2.MORPH_GRADIENT, np.ones((5, 5), np.uint8))
    Image.fromarray(cv2.GaussianBlur(edge, (0, 0), 1.2), "L").save(f"{outp}.edge.png")
    dist = cv2.distanceTransform((al > 127).astype(np.uint8), cv2.DIST_L2, 5)
    depth = (np.clip(dist / (dist.max() + 1e-6), 0, 1) ** 0.5 * 255).astype(np.uint8)
    Image.fromarray(cv2.GaussianBlur(depth, (0, 0), 6), "L").save(f"{outp}.depth.png")

    problems = []
    if any(touches.values()):
        problems.append("subject touches the frame edge (" + ",".join(k for k, v in touches.items() if v) + "): regenerate with the whole subject in frame, or accept only if that edge is hidden by the layout")
    if coverage < 0.04:
        problems.append("subject under 4% of the frame: generate closer")
    if coverage > 0.85:
        problems.append("matte covers over 85% of the frame: the background was not removed (not a clean ground?)")
    semi = float(((alpha > 0.1) & (alpha < 0.9)).mean() / max(coverage, 1e-6))
    if semi > 0.35:
        problems.append("very soft matte (over 35% semi-transparent): the edge will look foggy")
    qc = {"input": str(a.input), "output": str(outp), "method": used, "source_size": [w, h], "size": list(im.size),
          "bbox": [x0, y0, x1, y1], "coverage": round(coverage, 4), "touches_edge": touches, "semi_ratio": round(semi, 3), "key_pockets_removed": pockets,
          "verdict": "PASS" if not problems else "FAIL", "problems": problems}
    Path(f"{outp}.qc.json").write_text(json.dumps(qc, indent=1), encoding="utf-8")
    print(json.dumps(qc))


# ---------------------------------------------------------------- video
def ffprobe(path: str) -> dict:
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", path], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit(f"ffprobe failed: {r.stderr.strip()}")
    j = json.loads(r.stdout)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), None)
    out = {"file": path, "duration": float(j["format"].get("duration", 0)), "size_bytes": int(j["format"].get("size", 0))}
    if v:
        num, den = (v.get("avg_frame_rate") or "0/1").split("/")
        out.update(width=v["width"], height=v["height"], fps=round(float(num) / float(den or 1), 3) if float(den or 1) else 0,
                   frames=int(v.get("nb_frames", 0) or 0), codec=v["codec_name"], pix_fmt=v.get("pix_fmt"))
    out["has_audio"] = any(s["codec_type"] == "audio" for s in j["streams"])
    return out


def video(a: argparse.Namespace) -> None:
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not on PATH")
    info = ffprobe(a.input)
    W, H = (int(x) for x in a.size.lower().split("x"))
    start = a.start or 0.0
    dur = a.dur if a.dur else max(0.1, info["duration"] - start)
    warn = []
    eff = dur / a.speed
    if eff < 1.2 or eff > 3.5:
        warn.append(f"slice is {eff:.2f}s on the timeline; the TK66_CLIP window is 1.2-3.5 s (longer clips must be re-cut or carry code enhancement throughout)")
    if a.fit == "cover":
        vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}"
    else:
        vf = f"scale={W}:{H}:force_original_aspect_ratio=decrease:flags=lanczos,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=black"
    if a.speed != 1.0:
        vf = f"setpts=PTS/{a.speed}," + vf
    if a.reverse:
        vf = "reverse," + vf
    # motion-interpolate only when the source rate is lower than the target (keeps TK66 24 fps clips smooth at 30)
    if info.get("fps") and abs(info["fps"] * a.speed - a.fps) > 0.5 and a.interp:
        vf += f",minterpolate=fps={a.fps}:mi_mode=mci:mc_mode=aobmc:vsbmc=1"
    else:
        vf += f",fps={a.fps}"
    vf += ",format=yuv420p"
    Path(a.output).parent.mkdir(parents=True, exist_ok=True)
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{start}", "-t", f"{dur}", "-i", a.input, "-vf", vf, "-an",
           "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-g", "1", "-movflags", "+faststart", a.output]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit(f"ffmpeg failed: {r.stderr.strip()[-800:]}")
    out = ffprobe(a.output)
    out.update(source=info, slice={"start": start, "dur": dur, "speed": a.speed, "reverse": a.reverse}, warnings=warn,
               verdict="PASS" if (out["width"], out["height"]) == (W, H) and abs(out["fps"] - a.fps) < 0.01 else "FAIL")
    Path(f"{a.output}.qc.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(json.dumps(out))

def _guided(guide: np.ndarray, src: np.ndarray, r: int, eps: float) -> np.ndarray:
    """Guided filter (He et al.): pulls a soft matte onto the edges of the picture itself (hair, blades)."""
    import cv2

    k = (2 * r + 1, 2 * r + 1)
    mI, mp = cv2.blur(guide, k), cv2.blur(src, k)
    a = (cv2.blur(guide * src, k) - mI * mp) / (cv2.blur(guide * guide, k) - mI * mI + eps)
    b = mp - a * mI
    return cv2.blur(a, k) * guide + cv2.blur(b, k)


def _steady(alpha: np.ndarray, gray: np.ndarray, strength: float) -> np.ndarray:
    """Temporal bilateral filter on the mattes: a pixel borrows the matte of the frames before and after
    only where the picture itself did not change there. Still edges stop boiling; a moving blade or
    flying hair keeps its own frame (no ghost trail)."""
    from concurrent.futures import ThreadPoolExecutor

    T = alpha.shape[0]
    out = np.empty_like(alpha)
    taps = ((-2, 0.5), (-1, 1.0), (1, 1.0), (2, 0.5))
    sigma = 10.0  # grey levels: how much the picture may change and still count as "the same place"

    def one(t: int) -> None:
        acc = alpha[t].astype(np.float32)
        wsum = np.ones_like(acc)
        for d, g in taps:
            n = t + d
            if n < 0 or n >= T:
                continue
            diff = np.abs(gray[t].astype(np.float32) - gray[n].astype(np.float32))
            w = g * strength * np.exp(-((diff / sigma) ** 2))
            acc += w * alpha[n]
            wsum += w
        out[t] = np.clip(acc / wsum, 0, 255).astype(np.uint8)

    with ThreadPoolExecutor(8) as ex:
        list(ex.map(one, range(T)))
    return out


def _flicker(alpha: np.ndarray, gray: np.ndarray) -> float:
    """Mean matte change between neighbouring frames where the picture stands still (0..255). Lower = calmer edge."""
    from concurrent.futures import ThreadPoolExecutor

    def one(t: int):
        still = np.abs(gray[t].astype(np.int16) - gray[t - 1].astype(np.int16)) < 6
        band = (alpha[t] > 8) & (alpha[t] < 247) & still
        return float(np.abs(alpha[t].astype(np.int16) - alpha[t - 1].astype(np.int16))[band].mean()) if band.any() else None

    with ThreadPoolExecutor(8) as ex:
        vals = [v for v in ex.map(one, range(1, alpha.shape[0])) if v is not None]
    return round(sum(vals) / max(1, len(vals)), 2)


def matte_video(a: argparse.Namespace) -> None:
    import time

    import cv2
    from rembg import remove

    t_all = time.time()
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not on PATH")
    info = ffprobe(a.input)
    W, H = (int(x) for x in a.size.lower().split("x"))
    start = a.start or 0.0
    dur = a.dur if a.dur else max(0.1, info["duration"] - start)
    vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}"
    if a.speed != 1.0:
        vf = f"setpts=PTS/{a.speed}," + vf
    vf += f",fps={a.fps}"
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{start}", "-t", f"{dur}", "-i", a.input, "-vf", vf, "-an", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
    if r.returncode:
        sys.exit(f"ffmpeg decode failed: {r.stderr.decode('utf-8', 'ignore')[-600:]}")
    rgb = np.frombuffer(r.stdout, np.uint8)
    T = rgb.size // (W * H * 3)
    if T < 2:
        sys.exit("slice has fewer than 2 frames")
    rgb = rgb[: T * W * H * 3].reshape(T, H, W, 3)
    gray = np.stack([cv2.GaussianBlur(cv2.cvtColor(f, cv2.COLOR_RGB2GRAY), (0, 0), 1.5) for f in rgb])
    base = Path(a.output)
    base.parent.mkdir(parents=True, exist_ok=True)
    bg_job = None
    if a.bg:  # the clean plate needs no matte: encode it on the CPU while the GPU works
        import threading

        bg_job = {"path": Path(f"{base}_bg.mp4")}

        def _bg() -> None:
            bg_job["r"] = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", f"{a.fps}", "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "14",
                                          "-g", "1", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(bg_job["path"])], input=rgb.tobytes(), capture_output=True)

        bg_job["thread"] = threading.Thread(target=_bg)
        bg_job["thread"].start()

    names = ("birefnet-general", "isnet-anime", "isnet-general-use", "u2net") if a.model == "auto" else (a.model,)
    session, used, last, prov = None, None, None, None
    t_model = time.time()
    for name in names:
        try:
            session, prov = _session(name)
            first = remove(Image.fromarray(rgb[0]), session=session, only_mask=True, post_process_mask=False)
            used = name
            break
        except Exception as e:
            last, session = e, None
    if session is None:
        sys.exit(f"no segmentation model available: {last}")
    raw = np.empty((T, H, W), np.uint8)
    for t in range(T):
        m = first if t == 0 else remove(Image.fromarray(rgb[t]), session=session, only_mask=True, post_process_mask=False)
        raw[t] = np.asarray(m.convert("L").resize((W, H), Image.BILINEAR))
        if t % 10 == 0:
            print(f"matte {t + 1}/{T} ({used} on {prov})", file=sys.stderr, flush=True)
    t_model = time.time() - t_model

    t_post = time.time()
    before = _flicker(raw, gray)
    alpha = _steady(raw, gray, a.smooth) if a.smooth > 0 else raw.copy()
    def edge(t: int) -> None:  # pull the matte onto the picture's own edges, in the uncertain band only
        al = alpha[t].astype(np.float32) / 255.0
        band = cv2.dilate(((al > 0.03) & (al < 0.97)).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
        if band.any():
            g = _guided(gray[t].astype(np.float32) / 255.0, al, 5, 2e-4)
            al[band] = g[band]
        al = np.clip((al - 0.06) / 0.88, 0, 1)
        alpha[t] = (al * 255).astype(np.uint8)

    from concurrent.futures import ThreadPoolExecutor

    with ThreadPoolExecutor(8) as ex:
        list(ex.map(edge, range(T)))
    after = _flicker(alpha, gray)
    cover = [round(float((alpha[t] > 127).mean()), 4) for t in range(T)]

    t_post = time.time() - t_post
    t_enc = time.time()
    fg = Path(f"{base}_fg.webm")
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", f"{a.fps}", "-i", "-",
                            "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-crf", "16", "-b:v", "0", "-g", "1", "-auto-alt-ref", "0",
                            "-deadline", "realtime", "-cpu-used", "6", "-row-mt", "1", "-tile-columns", "2", "-threads", "16", "-an", str(fg)],
                           stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    seq = Path(f"{base}_fg_seq")
    if a.seq:
        seq.mkdir(parents=True, exist_ok=True)
    picks = sorted({int(round(i * (T - 1) / 5)) for i in range(6)})
    cells = []
    from concurrent.futures import ThreadPoolExecutor

    pool = ThreadPoolExecutor(8)  # numpy, OpenCV and Pillow release the GIL: frames are prepared and saved side by side
    jobs = []
    cols = pool.map(lambda t: _defringe(rgb[t], alpha[t].astype(np.float32) / 255.0), range(T))
    for t, col in zip(range(T), cols):
        rgba = np.dstack([col, alpha[t]])
        enc.stdin.write(rgba.tobytes())
        if a.seq:
            jobs.append(pool.submit(Image.fromarray(rgba, "RGBA").save, seq / f"{t + 1:04d}.webp", quality=92, method=4))
        if t in picks:
            al = alpha[t].astype(np.float32)[..., None] / 255.0
            ground = np.empty_like(col)
            ground[:] = (255, 0, 190) if len(cells) % 2 == 0 else (240, 240, 235)
            cells.append(Image.fromarray((col * al + ground * (1 - al)).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS))
    for j in jobs:
        j.result()
    pool.shutdown()
    enc.stdin.close()
    err = enc.stderr.read().decode("utf-8", "ignore")
    if enc.wait():
        sys.exit(f"ffmpeg encode failed: {err[-600:]}")
    sheet = Image.new("RGB", (W // 2 * 3, H // 2 * 2))
    for i, c in enumerate(cells[:6]):
        sheet.paste(c, ((i % 3) * (W // 2), (i // 3) * (H // 2)))
    sheet.save(f"{base}_fg.sheet.jpg", quality=90)
    out = {"foreground": str(fg), "frames": T, "fps": a.fps, "size": [W, H], "model": used,
           "slice": {"start": start, "dur": dur, "speed": a.speed}, "coverage_min": min(cover), "coverage_max": max(cover),
           "edge_flicker_before": before, "edge_flicker_after": after, "sheet": f"{base}_fg.sheet.jpg"}
    if a.seq:
        out["sequence"] = {"dir": str(seq), "count": T}
    if bg_job:
        bg_job["thread"].join()
        if bg_job["r"].returncode:
            sys.exit(f"ffmpeg bg encode failed: {bg_job['r'].stderr.decode('utf-8', 'ignore')[-600:]}")
        out["background"] = str(bg_job["path"])
    warn = []
    if min(cover) < 0.01:
        warn.append("a frame has almost no foreground: the model lost the figure there")
    if max(cover) > 0.97:
        warn.append("a frame is almost all foreground: the model kept the background there")
    notes = []
    if max(cover) - min(cover) > 0.25:
        notes.append("foreground size changes a lot inside the slice (a cut to a close-up, or a lost frame): look at the sheet")
    out["warnings"] = warn
    out["notes"] = notes
    out["verdict"] = "PASS" if not warn else "FAIL"
    out["provider"] = prov
    out["seconds"] = {"model": round(t_model, 1), "matte_cleanup": round(t_post, 1), "encode": round(time.time() - t_enc, 1), "total": round(time.time() - t_all, 1), "per_frame_model": round(t_model / T, 2)}
    print(f"matte-video: {T} frames, {used} on {prov}: model {t_model:.1f} s, total {time.time() - t_all:.1f} s", file=sys.stderr)
    Path(f"{base}_fg.qc.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(json.dumps(out))



def plate(a: argparse.Namespace) -> None:
    W, H = (int(x) for x in a.size.lower().split("x"))
    im = Image.open(a.input).convert("RGB")
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    im = im.crop((x, y, x + W, y + H))
    Path(a.output).parent.mkdir(parents=True, exist_ok=True)
    im.save(a.output, quality=94)
    print(json.dumps({"output": a.output, "size": [W, H]}))


def manifest(a: argparse.Namespace) -> None:
    root = Path(a.dir)
    roles = {"hero": "HERO_CUTOUT", "plate": "PLATE_OR_TEX", "tex": "PLATE_OR_TEX", "clip": "TK66_CLIP"}
    items = []
    for p in sorted(root.rglob("*")):
        if p.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp", ".mp4", ".mov", ".webm") or ".png." in p.name:
            continue
        role = roles.get(p.stem.split("_")[0].lower(), "UNDECLARED")
        item = {"id": p.stem, "role": role, "file": p.relative_to(root).as_posix()}
        if p.suffix.lower() in (".mp4", ".mov", ".webm"):
            i = ffprobe(str(p))
            item.update(width=i.get("width"), height=i.get("height"), fps=i.get("fps"), frames=i.get("frames"), seconds=round(i["duration"], 3))
        else:
            with Image.open(p) as im:
                item.update(width=im.width, height=im.height, alpha=im.mode in ("RGBA", "LA"))
            qc = Path(f"{p}.qc.json")
            if qc.exists():
                item["qc"] = json.loads(qc.read_text(encoding="utf-8"))["verdict"]
        item.update(channel="TODO codex-image | image-api | tk66", prompt_file="TODO", used_in=[])
        items.append(item)
    out = {"version": 1, "public_dir": str(root), "assets": items,
           "counts": {r: sum(1 for i in items if i["role"] == r) for r in ("HERO_CUTOUT", "PLATE_OR_TEX", "TK66_CLIP", "UNDECLARED")}}
    Path(a.out).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(out["counts"]))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("cutout"); p.add_argument("input"); p.add_argument("output")
    p.add_argument("--method", choices=("auto", "model", "key"), default="auto"); p.add_argument("--max", type=int, default=2400); p.add_argument("--pad", type=float, default=0.04)
    p.set_defaults(fn=cutout)
    p = sp.add_parser("video"); p.add_argument("input"); p.add_argument("output")
    p.add_argument("--fps", type=int, default=30); p.add_argument("--size", default="1920x1080"); p.add_argument("--fit", choices=("cover", "contain"), default="cover")
    p.add_argument("--start", type=float); p.add_argument("--dur", type=float); p.add_argument("--speed", type=float, default=1.0)
    p.add_argument("--reverse", action="store_true"); p.add_argument("--interp", action="store_true", help="motion-interpolate when the source fps differs")
    p.set_defaults(fn=video)
    p = sp.add_parser("matte-video"); p.add_argument("input"); p.add_argument("output")
    p.add_argument("--fps", type=int, default=30); p.add_argument("--size", default="1920x1080"); p.add_argument("--start", type=float); p.add_argument("--dur", type=float)
    p.add_argument("--speed", type=float, default=1.0); p.add_argument("--model", default="auto"); p.add_argument("--smooth", type=float, default=1.0)
    p.add_argument("--seq", action="store_true"); p.add_argument("--bg", action="store_true")
    p.set_defaults(fn=matte_video)
    p = sp.add_parser("plate"); p.add_argument("input"); p.add_argument("output"); p.add_argument("--size", default="2560x1440"); p.set_defaults(fn=plate)
    p = sp.add_parser("probe"); p.add_argument("file"); p.set_defaults(fn=lambda a: print(json.dumps(ffprobe(a.file))))
    p = sp.add_parser("manifest"); p.add_argument("dir"); p.add_argument("-o", "--out", required=True); p.set_defaults(fn=manifest)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
