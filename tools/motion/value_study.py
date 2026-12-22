#!/usr/bin/env python3
"""value_study.py : 3-value grayscale silhouette check, accent share report, and image diff.

    uv run --project tools python tools/motion/value_study.py img1.png img2.png -o checks/01_value_study.png
    uv run --project tools python tools/motion/value_study.py diff before.png after.png -o checks/diff.png
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")


def analyze_image(path: Path) -> tuple[Image.Image, Image.Image, dict]:
    im = Image.open(path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    lum = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]
    dark = float((lum < 85.0).mean())
    mid = float(((lum >= 85.0) & (lum <= 170.0)).mean())
    light = float((lum > 170.0).mean())

    max_c = arr.max(axis=-1)
    min_c = arr.min(axis=-1)
    sat = np.where(max_c > 1.0, (max_c - min_c) / np.maximum(max_c, 1.0), 0.0)
    accent = float(((sat > 0.35) & (max_c > 45.0)).mean())

    # 3-value posterization: D=26, M=128, L=232
    val3 = np.where(lum < 85.0, 26, np.where(lum <= 170.0, 128, 232)).astype(np.uint8)
    val_rgb = np.stack([val3, val3, val3], axis=-1)
    val_im = Image.fromarray(val_rgb, mode="RGB")

    stats = {
        "file": path.name,
        "dark": round(dark, 3),
        "mid": round(mid, 3),
        "light": round(light, 3),
        "accent": round(accent, 3),
        "accent_warn": accent > 0.15,
    }
    return im, val_im, stats


def build_sheet(paths: list[Path], out_path: Path, tile_w: int = 480) -> dict:
    pairs = [analyze_image(p) for p in paths]
    if not pairs:
        raise ValueError("No images provided")
    aspect = pairs[0][0].height / max(1, pairs[0][0].width)
    th = max(120, int(round(tile_w * aspect)))
    hdr = 34
    cols = min(len(pairs), 2) if len(pairs) > 2 else len(pairs)
    rows = (len(pairs) + cols - 1) // cols
    cell_w = tile_w * 2 + 8
    cell_h = th + hdr + 8
    sheet = Image.new("RGB", (cols * cell_w + 8, rows * cell_h + 8), (15, 17, 22))
    draw = ImageDraw.Draw(sheet)

    stats_list = []
    for idx, (orig, val3, st) in enumerate(pairs):
        cx = 8 + (idx % cols) * cell_w
        cy = 8 + (idx // cols) * cell_h
        orig_r = orig.resize((tile_w, th), Image.Resampling.LANCZOS)
        val_r = val3.resize((tile_w, th), Image.Resampling.LANCZOS)
        sheet.paste(orig_r, (cx, cy + hdr))
        sheet.paste(val_r, (cx + tile_w + 4, cy + hdr))
        warn = " [HIGH ACCENT]" if st["accent_warn"] else ""
        label = f"{st['file']}  D:{st['dark']*100:.0f}% M:{st['mid']*100:.0f}% L:{st['light']*100:.0f}%  Acc:{st['accent']*100:.1f}%{warn}"
        draw.rectangle([cx, cy, cx + cell_w - 4, cy + hdr - 2], fill=(24, 28, 36))
        draw.text((cx + 8, cy + 10), label, fill=(246, 200, 100) if st["accent_warn"] else (228, 232, 240))
        stats_list.append(st)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path)
    out_json = out_path.with_suffix(".json")
    out_json.write_text(json.dumps(stats_list, indent=2, ensure_ascii=False), encoding="utf-8")
    return {"sheet": str(out_path), "stats": stats_list}


def diff_images(a_path: Path, b_path: Path, out_path: Path | None) -> dict:
    a = np.asarray(Image.open(a_path).convert("RGB"), dtype=np.int16)
    b = np.asarray(Image.open(b_path).convert("RGB"), dtype=np.int16)
    if a.shape != b.shape:
        raise ValueError(f"Size mismatch: {a.shape} vs {b.shape}")
    d = np.abs(a - b).astype(np.float32)
    res = {
        "a": str(a_path),
        "b": str(b_path),
        "max_diff": float(d.max()),
        "mean_diff": round(float(d.mean()), 4),
        "p99_diff": round(float(np.percentile(d, 99)), 3),
        "identical": bool(d.max() == 0.0),
    }
    if out_path:
        vis = np.clip(d * 4.0, 0, 255).astype(np.uint8)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(vis, mode="RGB").save(out_path)
        res["diff_image"] = str(out_path)
    return res


def main() -> None:
    if len(sys.argv) >= 4 and sys.argv[1] == "diff":
        ap = argparse.ArgumentParser()
        ap.add_argument("cmd")
        ap.add_argument("a")
        ap.add_argument("b")
        ap.add_argument("-o", "--out", default="")
        args = ap.parse_args()
        res = diff_images(Path(args.a), Path(args.b), Path(args.out) if args.out else None)
        print(json.dumps(res, ensure_ascii=False))
        return

    ap = argparse.ArgumentParser(description="3-value composition & accent-share sheet")
    ap.add_argument("images", nargs="+")
    ap.add_argument("-o", "--out", required=True)
    ap.add_argument("--tile-width", type=int, default=480)
    args = ap.parse_args()
    paths = [Path(p) for p in args.images]
    res = build_sheet(paths, Path(args.out), tile_w=args.tile_width)
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
