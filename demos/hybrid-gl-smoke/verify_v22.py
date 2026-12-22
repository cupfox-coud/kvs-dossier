"""Visual verification sheet for gl_engine v2.2 Editorial Print & Crystal Craft."""

from __future__ import annotations

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from gl_engine import (  # noqa: E402
    OpticalPrinter,
    R,
    T,
    alpha_mul,
    draw_editorial_thread,
    draw_folio_mark,
    draw_mixed_line,
    linear_rgb,
)
from gl_engine.fonts import resolve_font  # noqa: E402

OUT_PATH = Path(__file__).resolve().parent / "out" / "v22_proof.jpg"
HERO_A = ROOT / "demos/poster-flash-test/public/hero_a.png"
SCENE_JPG = ROOT / "demos/poster-flash-test/public/scene.jpg"

# Editorial palette (polarized light cotton stock x deep sapphire x restrained vermilion)
PAPER_WARM = linear_rgb("#EFEAE0")
INK = linear_rgb("#111622")
INDIGO = linear_rgb("#0B1633")
SAPPHIRE = linear_rgb("#0D2C7A")
COBALT = linear_rgb("#2855CC")
ICE_WHITE = linear_rgb("#F2F7FF")
ICE_CYAN = linear_rgb("#8CD8FF")
CRIMSON = linear_rgb("#C93832")
SLATE_BLUE = linear_rgb("#1A2D58")
GOLD = linear_rgb("#D2A85A")


def _crystal_poly(cx: float, cy: float, rx: float, ry: float, sides: int = 6, rot_deg: float = 0.0):
    pts = []
    for i in range(sides):
        a = math.radians(rot_deg + i * (360.0 / sides))
        wob = 1.0 + 0.14 * math.sin(i * 2.1 + 0.4)
        pts.append((cx + math.cos(a) * rx * wob, cy + math.sin(a) * ry * wob))
    return pts


def panel_1_cotton_editorial(p: OpticalPrinter, _f: float) -> None:
    """Light cotton paper spread + multiply ink overprint + duotone art + mixed serif_italic + vtext."""
    p.set_lut("pearl", 0.35)
    p.fx.update(paper=0.78, paper_scale=1.0, grain=0.018, vig=0.14, bl=0.25, ev=1.0)
    p.at()
    p.fill_bg(PAPER_WARM, f=(1.0, 3.0, 0.75, 0.0))

    # Subtle architectural drafting grid & overprinted cobalt plate using multiply
    p.rect(0.0, 0.0, 1920.0, 1080.0, alpha_mul(INK, 0.06), c2=(0.0, 0.0, 0.0, 0.0), f=(4.0, 120.0, 1.2, 0.0))
    p.mode("multiply")
    p.disc(290.0, -40.0, 360.0, alpha_mul(linear_rgb("#DCE6F8"), 0.85))
    p.rect(-560.0, 20.0, 620.0, 760.0, alpha_mul(linear_rgb("#E5DACB"), 0.72), rot=-3.5)
    p.mode("normal")

    # Hero portrait harmonized into the editorial ink ramp via style="duotone", preserve=0.42
    p.image(HERO_A, -300.0, 60.0, 820.0, style="duotone", tint=INDIGO, c2=COBALT, preserve=0.42, highlight=0.90)

    # Mixed-face editorial headline: serif_italic + serif_italic_light + display
    draw_mixed_line(
        p,
        [
            {"text": "Float ", "font": "serif_italic", "size": 152, "color": INK},
            {"text": "into the ", "font": "serif_italic_light", "size": 84, "color": alpha_mul(INK, 0.82), "dy": -12},
            {"text": "LIGHT", "font": "display", "size": 146, "color": COBALT, "tr": 0.02, "dy": -4},
        ],
        x=310.0,
        y=-130.0,
        an=0.5,
    )
    draw_mixed_line(
        p,
        [
            {"text": "paper tooth, ", "font": "serif_italic_light", "size": 52, "color": alpha_mul(INK, 0.78)},
            {"text": "pressed in ink", "font": "serif_display", "size": 48, "color": INK, "tr": 0.06},
        ],
        x=355.0,
        y=-45.0,
        an=0.5,
    )

    # Vertical CJK Mincho column
    p.vtext("透明な光、紙の記憶。", x=835.0, y=10.0, size=36.0, c=INK, font="serif_zh", leading=1.22, an=0.5)

    # Crimson editorial spline thread
    draw_editorial_thread(
        p,
        [(-960.0, 290.0), (-520.0, 180.0), (-60.0, -40.0), (410.0, 150.0), (960.0, 20.0)],
        w=3.2,
        c=CRIMSON,
        progress=1.0,
    )

    # Quiet folio stamp
    draw_folio_mark(p, "PL. 01", "Cotton Editorial", -850.0, -450.0, ink=INK, accent=CRIMSON, sub="星を配る日")


def panel_2_rime_crystal(p: OpticalPrinter, _f: float) -> None:
    """Deep sapphire plate + rime frost typography (fmode=17) + faceted crystal caustics (fmode=18)."""
    p.set_lut("indigo", 0.52)
    p.fx.update(paper=0.35, paper_scale=1.0, grain=0.022, vig=0.28, bl=0.52, ev=1.06)
    p.at()
    p.fill_bg(INDIGO, f=(1.0, 9.0, 0.65, 0.0))

    # Atmospheric radial lift behind subject
    p.mode("screen")
    p.disc(0.0, -80.0, 680.0, alpha_mul(COBALT, 0.42), soft=260.0)
    p.mode("normal")

    # Faceted crystal shards with Jacobian caustic shimmer (fmode=18)
    for cx, cy, rx, ry, rot in [
        (-560.0, -140.0, 250.0, 320.0, -24.0),
        (580.0, 120.0, 290.0, 220.0, 18.0),
        (460.0, -280.0, 160.0, 190.0, 42.0),
    ]:
        pts = _crystal_poly(cx, cy, rx, ry, sides=6, rot_deg=rot)
        p.poly(pts, c=alpha_mul(SAPPHIRE, 0.90), c2=ICE_CYAN, f=(18.0, 1.35, 0.011, 0.48))
        p.poly(pts, c=alpha_mul(ICE_WHITE, 0.45), st=2.2)

    # Hero portrait softly tinted & seated behind the frosted title
    p.image(HERO_A, -120.0, 40.0, 760.0, tint=linear_rgb("#D8EAFF"), contrast=1.08, exposure=1.04)

    # Giant Bodoni + NotoSerifSC lettering with rime frost growth (fmode=17)
    p.text(
        "CRYOGENIC",
        20.0,
        280.0,
        250.0,
        SLATE_BLUE,
        font="serif",
        an=0.5,
        tr=0.04,
        c2=ICE_WHITE,
        f=(17.0, 0.88, 0.024, 0.98),
    )
    p.text(
        "絶対零度",
        20.0,
        -290.0,
        118.0,
        COBALT,
        font="serif_zh",
        an=0.5,
        tr=0.28,
        c2=ICE_WHITE,
        f=(17.0, 0.78, 0.028, 0.95),
    )

    p.mode("screen")
    p.ring(0.0, -20.0, 415.0, 2.5, alpha_mul(ICE_CYAN, 0.65))
    p.mode("normal")
    draw_editorial_thread(
        p,
        [(-960.0, 160.0), (-260.0, 260.0), (280.0, -80.0), (960.0, -180.0)],
        w=2.8,
        c=CRIMSON,
        glow_c=alpha_mul(CRIMSON, 0.45),
        glow_w=12.0,
    )
    draw_folio_mark(p, "PL. 02", "Rime & Caustics", -850.0, -450.0, ink=ICE_WHITE, accent=ICE_CYAN, sub="氷晶と霜")


def panel_3_glass_lens(p: OpticalPrinter, _f: float) -> None:
    """Offscreen L0 scene + bold headline, refracted cleanly through two fmode=20 crystal lenses."""
    p.set_lut("brine", 0.35)
    p.fx.update(paper=0.28, paper_scale=1.0, grain=0.02, vig=0.20, bl=0.38, ev=1.04)

    # Render underprint scene + headline into L0
    p.layer(0, (0.0, 0.0, 0.0, 0.0))
    p.at()
    p.fill_bg(PAPER_WARM)
    p.image(SCENE_JPG, 0.0, 0.0, 1980.0, 1120.0, contrast=1.06, exposure=1.02)
    p.rect(0.0, 0.0, 1920.0, 1080.0, alpha_mul(INK, 0.34))
    draw_mixed_line(
        p,
        [
            {"text": "Refracted ", "font": "serif_italic", "size": 170, "color": ICE_WHITE},
            {"text": "OPTICS", "font": "display", "size": 168, "color": GOLD, "tr": 0.03},
        ],
        x=0.0,
        y=45.0,
        an=0.5,
    )
    p.text("LENS ARCHIVE · THROUGH CLEAR GLASS", 0.0, 180.0, 28.0, alpha_mul(ICE_WHITE, 0.88), font="sans_heavy", tr=0.22, an=0.5)

    # Paste L0 into L3 main sheet
    p.layer(3, (0.0, 0.0, 0.0, 1.0))
    p.rect(0.0, 0.0, 1920.0, 1080.0, (1.0, 1.0, 1.0, 1.0), f=(6.0, 0.0, 0.0, 0.0), q=(0.0, 0.0, 1.0, 0.0))

    # Circular optical magnifying glass lens refracting & splitting L0 RGB
    p.disc(
        -250.0,
        -10.0,
        295.0,
        alpha_mul(linear_rgb("#DCEEFF"), 0.24),
        c2=ICE_WHITE,
        f=(20.0, 0.0, 32.0, 0.65),
        q=(0.08, 0.92, 0.0, 0.0),
    )
    p.ring(-250.0, -10.0, 297.0, 3.0, alpha_mul(ICE_WHITE, 0.85))
    p.ticks(-250.0, -10.0, 308.0, 328.0, 72, alpha_mul(ICE_WHITE, 0.72), maj=6, w=1.5, minor=0.45)

    # Frosted faceted crystal polygon overlapping the right half of the headline
    shard = _crystal_poly(340.0, 30.0, 290.0, 280.0, sides=7, rot_deg=14.0)
    p.poly(
        shard,
        c=alpha_mul(linear_rgb("#B8DCFF"), 0.34),
        c2=ICE_CYAN,
        f=(20.0, 0.0, 24.0, 0.52),
        q=(0.42, 0.95, 0.0, 0.0),
    )
    p.poly(shard, c=alpha_mul(ICE_WHITE, 0.78), st=2.4)

    draw_folio_mark(p, "PL. 03", "Refractive Glass", -850.0, -450.0, ink=ICE_WHITE, accent=GOLD, sub="屈折レンズ")


def panel_4_riso_collision(p: OpticalPrinter, _f: float) -> None:
    """Risograph 2-ink duotone (preserve=0) x live halftone print collision under iris LUT."""
    p.set_lut("iris", 0.42)
    p.fx.update(paper=0.62, paper_scale=1.0, grain=0.024, vig=0.18, bl=0.30, ev=1.02)
    p.at()
    p.fill_bg(PAPER_WARM, f=(1.0, 12.0, 0.82, 0.0))

    # Diagonal color field overprint with multiply
    p.mode("multiply")
    p.rect(520.0, 0.0, 960.0, 1200.0, alpha_mul(linear_rgb("#E8DDE4"), 0.92), rot=6.0)
    p.mode("normal")

    # Left half: pure 2-ink Risograph duotone (preserve=0.0)
    p.clip("r", -430.0, 0.0, 820.0, 980.0)
    p.image(HERO_A, -120.0, 10.0, 860.0, style="duotone", tint=INDIGO, c2=CRIMSON, preserve=0.0, highlight=0.82)
    p.clip(None)

    # Right half: live 2-ink halftone screen preserving subject alpha
    p.clip("r", 390.0, 0.0, 820.0, 980.0)
    p.image(HERO_A, -120.0, 10.0, 860.0, style="halftone", tint=COBALT, c2=PAPER_WARM, pitch=9.0, angle=0.58)
    p.clip(None)

    # Crisp cut seam & typography collision (on a clean lower band so Riso stays razor-legible)
    p.line(-20.0, -470.0, -20.0, 470.0, 2.2, INK)
    p.rect(0.0, 315.0, 1920.0, 165.0, alpha_mul(PAPER_WARM, 0.88))
    draw_mixed_line(
        p,
        [
            {"text": "Riso ", "font": "serif_italic", "size": 124, "color": INK},
            {"text": "× ", "font": "serif_display", "size": 96, "color": CRIMSON},
            {"text": "HALFTONE", "font": "sans_italic", "size": 106, "color": COBALT, "tr": -0.02},
        ],
        x=0.0,
        y=350.0,
        an=0.5,
    )
    p.vtext("二色刷りと網点", x=-835.0, y=20.0, size=36.0, c=INK, font="serif_zh", leading=1.22, an=0.5)
    draw_editorial_thread(
        p,
        [(-960.0, -140.0), (-20.0, -20.0), (460.0, -180.0), (960.0, -40.0)],
        w=2.6,
        c=CRIMSON,
    )
    draw_folio_mark(p, "PL. 04", "Print Collision", 850.0, -450.0, ink=INK, accent=CRIMSON, align="right", sub="版画衝突")


def main() -> None:
    print("Resolved editorial fonts:")
    for role in ("serif", "serif_display", "serif_italic", "serif_italic_light", "sans_heavy", "sans_italic", "serif_zh", "display"):
        print(f"  {role:20s} -> {resolve_font(role)}")

    p = OpticalPrinter(width=1920, height=1080, scale=0.5)
    panels = [
        ("1. Cotton Paper + Duotone + Mixed Italic", panel_1_cotton_editorial),
        ("2. Rime Frost (17) + Crystal Caustics (18)", panel_2_rime_crystal),
        ("3. Offscreen Refractive Glass Lens (20)", panel_3_glass_lens),
        ("4. Risograph Duotone (19) x Halftone", panel_4_riso_collision),
    ]
    sheet = Image.new("RGB", (1920, 1080), (16, 16, 20))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, fn) in enumerate(panels):
        arr = p.expose(fn, float(idx), samples=1)
        im = Image.fromarray(arr)
        cx, cy = (idx % 2) * 960, (idx // 2) * 540
        sheet.paste(im, (cx, cy))
        draw.rectangle([cx + 12, cy + 506, cx + 380, cy + 532], fill=(0, 0, 0))
        draw.text((cx + 20, cy + 512), label, fill=(255, 240, 180))
    p.release()
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_PATH, quality=92)
    print(f"Saved {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
