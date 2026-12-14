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
    from rembg import new_session, remove

    last = None
    for name in ("birefnet-general", "isnet-general-use", "u2net"):
        try:
            session = new_session(name)
            out = remove(img, session=session, only_mask=True, post_process_mask=False)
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
    p = sp.add_parser("plate"); p.add_argument("input"); p.add_argument("output"); p.add_argument("--size", default="2560x1440"); p.set_defaults(fn=plate)
    p = sp.add_parser("probe"); p.add_argument("file"); p.set_defaults(fn=lambda a: print(json.dumps(ffprobe(a.file))))
    p = sp.add_parser("manifest"); p.add_argument("dir"); p.add_argument("-o", "--out", required=True); p.set_defaults(fn=manifest)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
