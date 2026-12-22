#!/usr/bin/env python3
"""Generate synthetic animated RGBA character-silhouette sequence + 4s beat track for smoke test."""

from __future__ import annotations

import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")

DEMO = Path(__file__).resolve().parents[1]
ROOT = DEMO.parents[1]
SEQ_DIR = DEMO / "public/hero_seq"
PUB_DIR = DEMO / "public"


def make_hero_frame(idx: int, total: int = 24, size: tuple[int, int] = (720, 960)) -> Image.Image:
    """Draw a high-contrast painted-style silhouette figure with flowing cloak & ember scarf."""
    w, h = size
    phase = (idx / float(total)) * 2.0 * math.pi
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    cx = w * 0.50
    bob = math.sin(phase) * 14.0
    sway = math.cos(phase) * 28.0
    sway2 = math.sin(phase - 0.9) * 44.0

    # Billowing back cloak (deep slate-navy with animated scalloped tail)
    cloak_pts = [
        (cx - 58, 255 + bob),
        (cx + 58, 255 + bob),
        (cx + 150 + sway * 0.8, 540 + bob * 0.5),
        (cx + 215 + sway2 * 1.1, 800),
        (cx + 115 + sway * 0.9, 765 - math.sin(phase) * 18),
        (cx + 45 + sway2 * 0.5, 835),
        (cx - 45 + sway * 0.4, 785 + math.cos(phase) * 16),
        (cx - 140 + sway2 * 0.8, 845),
        (cx - 210 + sway * 0.7, 730),
        (cx - 125 + sway * 0.3, 495 + bob * 0.6),
    ]
    d.polygon(cloak_pts, fill=(22, 26, 36, 255))

    # Inner vermilion/amber coat lining (catches light in halftone + direct modes)
    lining_pts = [
        (cx - 32, 278 + bob),
        (cx + 44, 278 + bob),
        (cx + 108 + sway * 0.6, 545 + bob * 0.4),
        (cx + 148 + sway2 * 0.9, 745),
        (cx + 68 + sway * 0.7, 710),
        (cx - 18 + sway * 0.2, 570 + bob * 0.5),
    ]
    d.polygon(lining_pts, fill=(232, 92, 46, 255))

    # Flowing scarf ribbon sweeping across shoulder
    scarf_pts = [
        (cx - 42, 262 + bob),
        (cx + 38, 258 + bob),
        (cx + 165 + sway * 1.1, 315 + math.sin(phase + 0.6) * 28),
        (cx + 255 + sway2 * 1.3, 275 + math.cos(phase + 0.4) * 34),
        (cx + 235 + sway2 * 1.2, 330 + math.cos(phase + 0.4) * 34),
        (cx + 142 + sway * 1.0, 355 + math.sin(phase + 0.6) * 24),
        (cx - 22, 294 + bob),
    ]
    d.polygon(scarf_pts, fill=(242, 232, 214, 255))

    # Sculpted shoulders & torso
    torso_pts = [
        (cx - 64, 292 + bob),
        (cx + 64, 292 + bob),
        (cx + 46, 515 + bob * 0.6),
        (cx - 46, 515 + bob * 0.6),
    ]
    d.polygon(torso_pts, fill=(32, 38, 52, 255))

    # Legs / boots
    d.polygon([(cx - 42, 505 + bob * 0.5), (cx - 6, 505 + bob * 0.5), (cx - 34, 860), (cx - 72, 860)], fill=(18, 21, 29, 255))
    d.polygon([(cx + 8, 505 + bob * 0.5), (cx + 48, 505 + bob * 0.5), (cx + 82, 840), (cx + 44, 840)], fill=(26, 30, 42, 255))

    # Head & swept hair silhouette
    hx, hy = cx - 4, 186 + bob
    d.ellipse([hx - 48, hy - 58, hx + 48, hy + 56], fill=(238, 232, 224, 255))
    hair_pts = [
        (hx - 54, hy - 6),
        (hx - 44, hy - 64),
        (hx + 22, hy - 72),
        (hx + 66, hy - 32),
        (hx + 128 + sway * 0.6, hy - 8 + math.sin(phase) * 18),
        (hx + 102 + sway * 0.5, hy + 46 + math.sin(phase - 0.5) * 20),
        (hx + 34, hy + 18),
        (hx + 8, hy - 28),
        (hx - 34, hy - 18),
    ]
    d.polygon(hair_pts, fill=(22, 25, 34, 255))

    # Raised hand / beacon silhouette
    d.line([(cx - 56, 304 + bob), (cx - 138, 230 + bob * 1.1)], fill=(28, 34, 46, 255), width=26)
    d.ellipse([cx - 156, 208 + bob * 1.1, cx - 118, 246 + bob * 1.1], fill=(242, 232, 214, 255))

    # Crisp bright key rim highlight on left contour
    d.line([(cx - 52, hy - 48), (cx - 66, 286 + bob), (cx - 136, 488 + bob * 0.6)], fill=(255, 228, 196, 215), width=5)

    # Slight soft supersampled edge via tiny blur on alpha only
    r, g, b, a = img.split()
    a = a.filter(ImageFilter.GaussianBlur(radius=0.8))
    return Image.merge("RGBA", (r, g, b, a))


def main() -> None:
    SEQ_DIR.mkdir(parents=True, exist_ok=True)
    PUB_DIR.mkdir(parents=True, exist_ok=True)
    for i in range(24):
        im = make_hero_frame(i, total=24)
        im.save(SEQ_DIR / f"{i + 1:04d}.png")
    print(f"Wrote 24 RGBA hero frames -> {SEQ_DIR}")

    bgm_wav = PUB_DIR / "bgm.wav"
    beats_json = DEMO / "beats.json"
    subprocess.check_call(
        [sys.executable, str(ROOT / "tools/bgm_synth.py"), str(bgm_wav), "--bars", "2", "--bpm", "120", "--drop-bar", "1"]
    )
    subprocess.check_call(
        [sys.executable, str(ROOT / "tools/beat_analyzer.py"), str(bgm_wav), "-o", str(beats_json), "--fps", "60"]
    )
    print(f"Generated 4s 120 BPM track -> {bgm_wav} and {beats_json}")


if __name__ == "__main__":
    main()
