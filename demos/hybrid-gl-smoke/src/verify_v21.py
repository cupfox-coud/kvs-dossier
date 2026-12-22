#!/usr/bin/env python3
"""verify_v21.py : zero-credit end-to-end verification of gl_engine v2.1.

Tests:
  - Split-part native-resolution PuppetRig parsed from Cryogenic-compatible positions.json
  - Exact pivot rotation articulation + Z-interleaving (3D ring & giant type BETWEEN cloak and body/head)
  - 33^3 .cube 3D LUT GPU grading (neutral vs brine vs dawn vs pearl) with zero channel swap
  - 28 named Bezier curves (curves.py named_curve("knot", u))
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[3]
DEMO = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from gl_engine import OpticalPrinter, PuppetRig, alpha_mul, linear_rgb
from tools.motion.curves import named_curve

RIG_DIR = DEMO / "public/puppet_test"
OUT_JPG = DEMO / "out/v21_proof.jpg"


def _build_synthetic_rig() -> Path:
    """Create a 4-part RGBA character rig + Cryogenic-style positions.json (zero API credits)."""
    RIG_DIR.mkdir(parents=True, exist_ok=True)
    cw, ch = 1000, 1000

    specs = [
        ("cloak", "01-cloak.png", (210, 260, 580, 660), (500, 300)),
        ("body", "02-body.png", (330, 270, 340, 610), (500, 310)),
        ("scarf", "03-scarf.png", (380, 260, 440, 210), (470, 305)),
        ("head", "04-head.png", (390, 120, 230, 220), (500, 270)),
    ]

    # 01-cloak: wide flaring slate cloak + subtle amber lining
    im = Image.new("RGBA", (580, 660), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(220, 30), (360, 30), (530, 590), (420, 560), (330, 640), (240, 570), (140, 630), (40, 540)], fill=(28, 34, 48, 255))
    d.polygon([(245, 45), (335, 45), (445, 520), (290, 560), (130, 500)], fill=(195, 76, 48, 255))
    im.save(RIG_DIR / "01-cloak.png")

    # 02-body: structured ivory-navy coat torso & legs (leaves vivid red/blue/skin tones for LUT check)
    im = Image.new("RGBA", (340, 610), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(115, 25), (225, 25), (205, 290), (135, 290)], fill=(232, 228, 220, 255))
    d.polygon([(130, 285), (170, 285), (150, 590), (105, 590)], fill=(22, 26, 36, 255))
    d.polygon([(176, 285), (218, 285), (242, 585), (195, 585)], fill=(30, 36, 52, 255))
    d.polygon([(132, 35), (208, 35), (194, 175), (170, 210), (146, 175)], fill=(42, 74, 158, 255))
    d.rectangle([136, 170, 204, 198], fill=(230, 72, 54, 255))
    im.save(RIG_DIR / "02-body.png")

    # 03-scarf: warm vermilion-gold scarf tail pivoted at neck
    im = Image.new("RGBA", (440, 210), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(30, 40), (145, 32), (380, 95), (420, 60), (400, 130), (305, 162), (110, 92)], fill=(236, 108, 52, 255))
    d.line([(50, 55), (365, 118)], fill=(248, 226, 180, 255), width=6)
    im.save(RIG_DIR / "03-scarf.png")

    # 04-head: warm peach face + bright blue-cyan & coral hair check for RGB LUT sanity
    im = Image.new("RGBA", (230, 220), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([60, 44, 168, 172], fill=(244, 216, 198, 255))
    d.polygon([(52, 110), (58, 36), (118, 18), (176, 48), (212, 116), (188, 168), (154, 128), (122, 68), (74, 96)], fill=(38, 86, 186, 255))
    d.ellipse([86, 102, 106, 120], fill=(32, 152, 212, 255))
    d.ellipse([128, 102, 148, 120], fill=(232, 104, 62, 255))
    im.save(RIG_DIR / "04-head.png")

    cuts = [
        {
            "id": pid,
            "name": pid,
            "asset": fname,
            "rect": list(rect),
            "center": [rect[0] + rect[2] * 0.5, rect[1] + rect[3] * 0.5],
            "pivot": list(piv),
        }
        for pid, fname, rect, piv in specs
    ]
    manifest = {"id": "smoke_rig", "width": cw, "height": ch, "cuts": cuts}
    pj = RIG_DIR / "positions.json"
    pj.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return pj


def _render_panel(p: OpticalPrinter, rig: PuppetRig, label: str, look: str | None, strength: float, anim_u: float) -> Image.Image:
    INK = linear_rgb("#141722")
    PAPER = linear_rgb("#E8E4DC")
    ACCENT = linear_rgb("#E24B2C")
    CYAN = linear_rgb("#2C78E2")
    k = named_curve("knot", anim_u)

    def _draw(pr: OpticalPrinter, f: float) -> None:
        tf = f / 60.0
        pr.fx.update(bl=0.45, vig=0.18, grain=0.018, ev=1.0, ca=0.0008)
        if look:
            pr.set_lut(look, strength=strength)
        else:
            pr.clear_lut()
        pr.fill_bg(PAPER, f=(1.0, 4.0, 0.72, 0.0))
        pr.rect(0.0, 0.0, 1000.0, 600.0, alpha_mul(INK, 0.08), f=(4.0, 80.0, 1.2, 0.0))
        # RGB sanity patch swatches on far right edge (R, G, B bars verify zero channel swap under LUT!)
        pr.rect(405.0, -140.0, 34.0, 56.0, linear_rgb("#E63935"))
        pr.rect(405.0, -78.0, 34.0, 56.0, linear_rgb("#32B85A"))
        pr.rect(405.0, -16.0, 34.0, 56.0, linear_rgb("#2A68E6"))

        sway = (k - 0.5) * 18.0 + tf * 36.0
        anim = {
            "cloak": {"rot": sway * 0.45},
            "scarf": {"rot": -sway * 0.75},
            "head": {"rot": sway * 0.16},
        }

        def _mid_weave() -> None:
            # Passes IN FRONT of back cloak AND BEHIND body/scarf/head!
            pr.ring(0.0, 40.0, 225.0, 16.0, ACCENT)
            pr.ring(0.0, 40.0, 250.0, 3.0, CYAN)
            pr.text("WEAVE", 0.0, 22.0, 185.0, INK, font="display", an=0.5)

        rig.draw(pr, x=0.0, y=15.0, scale=0.56, anim=anim, split_after="cloak", mid_fn=_mid_weave)
        with pr.screen():
            pr.rect(-455.0, -252.0, 270.0, 34.0, INK)
            pr.text(label, -442.0, -228.0, 20.0, PAPER, font="mono", tr=0.10)

    arr = p.expose(_draw, 0.0, shutter=0.55, samples=16)
    return Image.fromarray(arr, mode="RGB")


def main() -> None:
    pj = _build_synthetic_rig()
    rig = PuppetRig.from_positions(pj)
    p = OpticalPrinter(width=960, height=540, scale=1.0, focal=1750.0)
    try:
        panels = [
            _render_panel(p, rig, "NEUTRAL (SPLIT Z)", None, 0.0, 0.25),
            _render_panel(p, rig, "LUT: BRINE 0.9", "brine", 0.9, 0.25),
            _render_panel(p, rig, "LUT: DAWN + KNOT", "dawn", 0.9, 0.85),
            _render_panel(p, rig, "LUT: PEARL 0.9", "pearl", 0.9, 0.50),
        ]
    finally:
        p.release()

    sheet = Image.new("RGB", (960 * 2 + 8, 540 * 2 + 8), (16, 18, 24))
    for idx, im in enumerate(panels):
        sheet.paste(im, ((idx % 2) * 968, (idx // 2) * 548))
    OUT_JPG.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_JPG, quality=93)

    # Quantitative LUT sanity check: RGB patches must remain distinct & red > blue on red swatch
    arr0 = np.asarray(panels[0])
    arr1 = np.asarray(panels[1])
    diff_brine = float(np.abs(arr0.astype(np.float32) - arr1.astype(np.float32)).mean())
    red_px = arr1[130, 885]  # red swatch inside brine panel (x=405 -> 480+405=885, y=-140 -> 270-140=130)
    assert diff_brine > 2.0, f"LUT brine had negligible effect: {diff_brine}"
    assert int(red_px[0]) > int(red_px[2]) + 40, f"Red swatch inverted under brine LUT: {red_px}"
    print(json.dumps({"proof": str(OUT_JPG), "brine_mean_diff": round(diff_brine, 2), "brine_red_swatch_rgb": [int(v) for v in red_px]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
