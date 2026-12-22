#!/usr/bin/env python3
"""ticks_and_reflow.py : multi-scale hairline survival checks & multi-aspect cover reflow math.

    uv run --project tools python tools/motion/ticks_and_reflow.py ticks cover_16x9.png --widths 1920,960,360
    uv run --project tools python tools/motion/ticks_and_reflow.py reflow --from 16:9 --to 4:3,9:16,1:1 --focus 0.5,0.45
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")


def measure_ticks(image_path: Path, widths: list[int]) -> dict:
    """Measure fine-edge energy retention as an image scales down toward thumbnail size."""
    im = Image.open(image_path).convert("L")
    base_w, base_h = im.size
    rows = []
    base_edge = None
    for w in widths:
        h = max(1, int(round(base_h * (w / max(1, base_w)))))
        scaled = np.asarray(im.resize((w, h), Image.Resampling.LANCZOS), dtype=np.float32)
        gx = np.abs(np.diff(scaled, axis=1, prepend=scaled[:, :1]))
        gy = np.abs(np.diff(scaled, axis=0, prepend=scaled[:1, :]))
        grad = np.maximum(gx, gy)
        strong_ratio = float((grad >= 28.0).mean())
        p95 = float(np.percentile(grad, 95))
        if base_edge is None:
            base_edge = max(1e-6, strong_ratio)
        retention = strong_ratio / base_edge
        rows.append(
            {
                "width": w,
                "height": h,
                "strong_edge_share": round(strong_ratio, 4),
                "p95_local_contrast": round(p95, 2),
                "retention_vs_max": round(retention, 3),
                "verdict": "PASS" if p95 >= 22.0 else "WARN_LOW_CONTRAST",
            }
        )
    return {"image": str(image_path), "scales": rows}


def _parse_aspect(spec: str) -> float:
    a, b = map(float, spec.strip().lower().replace("x", ":").split(":"))
    return a / max(1e-6, b)


def compute_reflow(src_ratio: str, dst_ratios: list[str], focus: tuple[float, float] = (0.5, 0.5)) -> dict:
    """Compute safe crop/framing boxes and layout adjustments across aspect ratios."""
    sr = _parse_aspect(src_ratio)
    fx, fy = focus
    items = []
    for raw in dst_ratios:
        dr = _parse_aspect(raw)
        if dr < sr:
            # Target is narrower (e.g., 16:9 -> 4:3 or 9:16): keep full height, crop/reflow width
            frac_w = dr / sr
            x0 = max(0.0, min(1.0 - frac_w, fx - frac_w * 0.5))
            rect = {"x0": round(x0, 4), "y0": 0.0, "w": round(frac_w, 4), "h": 1.0}
            mode = "narrower_reflow_horizontal"
        elif dr > sr:
            frac_h = sr / dr
            y0 = max(0.0, min(1.0 - frac_h, fy - frac_h * 0.5))
            rect = {"x0": 0.0, "y0": round(y0, 4), "w": 1.0, "h": round(frac_h, 4)}
            mode = "wider_reflow_vertical"
        else:
            rect = {"x0": 0.0, "y0": 0.0, "w": 1.0, "h": 1.0}
            mode = "identical"
        items.append({"ratio": raw, "aspect": round(dr, 4), "safe_rect_norm": rect, "strategy": mode})
    return {"from": src_ratio, "focus": list(focus), "targets": items}


def world_to_screen(W: tuple[float, float], C: tuple[float, float], scale: float, O: tuple[float, float] = (960.0, 540.0)) -> tuple[float, float]:
    """Longscroll viewport equation P = O + s * (W - C)."""
    return (O[0] + scale * (W[0] - C[0]), O[1] + scale * (W[1] - C[1]))


def camera_for_target(W: tuple[float, float], P: tuple[float, float], scale: float, O: tuple[float, float] = (960.0, 540.0)) -> tuple[float, float]:
    """Inverse viewport equation keeping world point W pinned at screen P."""
    s = max(1e-6, scale)
    return (W[0] - (P[0] - O[0]) / s, W[1] - (P[1] - O[1]) / s)


def chunk_bounds(world_w: float, chunk_w: float, overlap_px: float) -> list[tuple[float, float]]:
    """Split a longscroll panoramic canvas into overlapping tiles covering blur/displacement margins."""
    out: list[tuple[float, float]] = []
    x = 0.0
    step = max(64.0, chunk_w - overlap_px)
    while x < world_w:
        x1 = min(world_w, x + chunk_w)
        out.append((round(x, 1), round(x1, 1)))
        if x1 >= world_w:
            break
        x += step
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description="Hairline tick contrast check & multi-aspect cover reflow")
    sub = ap.add_subparsers(dest="cmd", required=True)

    pt = sub.add_parser("ticks")
    pt.add_argument("image")
    pt.add_argument("--widths", default="1920,960,360")

    pr = sub.add_parser("reflow")
    pr.add_argument("--from", dest="src_ratio", default="16:9")
    pr.add_argument("--to", dest="dst_ratios", default="4:3,9:16,1:1")
    pr.add_argument("--focus", default="0.5,0.5")

    args = ap.parse_args()
    if args.cmd == "ticks":
        ws = [int(x.strip()) for x in args.widths.split(",") if x.strip()]
        print(json.dumps(measure_ticks(Path(args.image), ws), ensure_ascii=False, indent=2))
    else:
        fx, fy = map(float, args.focus.split(","))
        tos = [x.strip() for x in args.dst_ratios.split(",") if x.strip()]
        print(json.dumps(compute_reflow(args.src_ratio, tos, (fx, fy)), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
