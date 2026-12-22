"""hybrid-gl-smoke: 4s 60fps end-to-end showcase of KVS v2.0 Optical Printer + Motion Craft.

Demonstrates:
  - Shot 1 (F0..F79):  Raymarched 3D metallic light core + depth-tested 3D curved ribbon + radial ticks
  - Shot 2 (F80..F159): OpenGL Z-Axis Four-Layer Sandwich with live animated RGBA character sequence + halftone lens
  - Shot 3 (F160..F239): Voronoi shard fracture & reassembly into Swiss proof poster
  - Multi-aspect cover reflow (`draw_cover` for 16:9 and 4:3)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DEMO = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from gl_engine import (
    I4,
    OpticalPrinter,
    R,
    S,
    T,
    alpha_mul,
    cam,
    draw_ribbon_3d,
    linear_rgb,
    sandwich,
    voronoi_cells,
)
from tools.motion.curves import geo_at, hermite, read_window_at

CONFIG = {
    "fps": 60,
    "frames": 240,
    "width": 1920,
    "height": 1080,
    "focal": 1750.0,
    "shutter": 0.52,
    "samples": 24,
}

# 3+1 Palette: Deep Slate / Bone Paper / Brushed Silver / Concentrated Vermilion Accent
INK = linear_rgb("#111319")
SLATE = linear_rgb("#1E232E")
SILVER = linear_rgb("#BCC2CC")
PAPER = linear_rgb("#ECE8DF")
WARM = linear_rgb("#D9D3C7")
ACCENT = linear_rgb("#E84B28")
WHITE = linear_rgb("#F7FAFF")

_SHARDS = voronoi_cells(1920.0, 1080.0, count=26, seed=21, center=(0.0, 0.0))
_SEQ_CACHE = {}


def _get_hero_seq(p: OpticalPrinter):
    key = id(p.media)
    if key not in _SEQ_CACHE:
        _SEQ_CACHE[key] = p.media.load_sequence(DEMO / "public/hero_seq", fps=24.0)
    return _SEQ_CACHE[key]


def _seam1_x(f: float) -> float:
    """Continuous world X rail crossing F79 -> F80 at matched ~560 px/s velocity."""
    t = f / 60.0
    if t <= 1.3333:
        return hermite(-140.0, 180.0, 80.0, 540.0, 1.3333, t)
    return hermite(180.0, 560.0, 540.0, 320.0, 1.3333, t - 1.3333)


def _seam2_x(f: float) -> float:
    """Continuous X rail crossing F159 -> F160 at matched ~460 px/s velocity."""
    t = (f - 80.0) / 60.0
    if t <= 1.3333:
        return hermite(-260.0, 120.0, 120.0, 460.0, 1.3333, t)
    return hermite(120.0, 0.0, 460.0, 0.0, 0.65, t - 1.3333)


def shot_name(f: float) -> str:
    if f < 80:
        return "core"
    if f < 160:
        return "sandwich"
    return "shatter"


def shutter(f: float) -> float:
    if 160 <= f < 185:
        return 0.40  # crisp Voronoi shards
    if 70 <= f < 95:
        return 0.58  # silky whip handoff
    return 0.50


def samples(f: float, base_n: int) -> int:
    if base_n >= 16 and (70 <= f < 95 or 155 <= f < 190):
        return int(base_n * 1.4)
    return base_n


def cuts() -> list[tuple[str, str, int, str, str, int]]:
    return [
        ("core", "core_ring", 79, "sandwich", "type_anchor", 80),
        ("sandwich", "optic_lens", 159, "shatter", "poster_core", 160),
    ]


def _draw_shot_core(p: OpticalPrinter, f: float) -> None:
    """Shot 1: Raymarched 3D metallic core + depth-sorted 3D ribbon + radial ticks."""
    t = f / 60.0
    enter = geo_at(t, f1=0.14, q=0.88, fps=60.0)
    cx = _seam1_x(f) * 0.45
    zoom = 0.86 + 0.28 * enter
    yaw = -18.0 + 38.0 * (f / 80.0)

    p.fx.update(bl=0.58, vig=0.26, grain=0.024, ev=1.02, ca=0.0014 * (1.0 - enter * 0.6))
    p.camera(cam(x=0.0, y=0.0, zoom=zoom, yaw=yaw * 0.15, ox=cx * 0.3))
    p.at()
    p.fill_bg(SLATE, f=(1.0, 2.0, 0.7, 0.0))

    # Background technical arcs & hairline ticks
    p.ring(0.0, 0.0, 410.0, 1.5, alpha_mul(SILVER, 0.35))
    p.ticks(0.0, 0.0, 355.0, 404.0, 72, alpha_mul(PAPER, 0.78), maj=6, w=2.0, minor=0.42, a=t * 18.0)
    p.ticks(0.0, 0.0, 270.0, 300.0, 48, alpha_mul(ACCENT, 0.90), maj=8, w=2.4, minor=0.35, a=-t * 28.0, win=(t * 45.0, 72.0))

    # Raymarched brushed metallic rings + glowing core
    rings = [
        (248.0, 34.0, 28.0, R("x", 18.0 + t * 42.0) @ R("y", -24.0 + t * 32.0), 0.35, 24.0, 3.0, 4.0, (0.72, 0.76, 0.82)),
        (178.0, 24.0, 22.0, R("y", 38.0 - t * 65.0) @ R("z", t * 50.0), 0.55, 0.0, 2.5, 0.0, (0.86, 0.89, 0.94)),
    ]
    p.chrome(
        rings=rings,
        core=66.0 + 10.0 * math.sin(t * 4.5),
        glow=1.18,
        blades=6,
        blade_len=145.0,
        blade_open=0.18 + 0.55 * enter,
        spin=t * 1.4,
        accent_light=(0.95, 0.24, 0.12),
        core_tint=(0.98, 0.95, 0.92),
        floor_tint=(0.45, 0.42, 0.38),
    )

    # 3D typography ribbon weaving BEHIND and IN FRONT of the metallic rings via CZ depth test
    draw_ribbon_3d(
        p,
        radius=305.0,
        band_h=56.0,
        start_deg=-150.0 + t * 62.0,
        span_deg=300.0,
        segments=42,
        tilt_x=22.0,
        tilt_y=12.0,
        spin_z=-8.0,
        front_color=PAPER,
        back_color=alpha_mul(INK, 0.92),
        ink_color=INK,
        label="KVS·V2·OPTICAL·",
        font="display",
        depth_test=True,
    )

    # Handoff anchor riding the shared X rail
    p.track("core_ring", _seam1_x(f), 0.0, 0.0)

    # Screen-pinned editorial marks
    with p.screen():
        p.reg(-870.0, -455.0, 18.0, alpha_mul(PAPER, 0.75), w=1.6)
        p.text("01 / OPTICAL CORE", -830.0, -448.0, 20.0, alpha_mul(PAPER, 0.82), font="mono", tr=0.16)
        p.text("60 FPS · LINEAR", 865.0, 488.0, 18.0, alpha_mul(SILVER, 0.7), font="mono", tr=0.14, an=1.0)
        p.rect(-865.0 + 180.0 * enter, 480.0, 96.0, 6.0, ACCENT)


def _draw_shot_sandwich(p: OpticalPrinter, f: float) -> None:
    """Shot 2: OpenGL Z-Axis Four-Layer Sandwich with live animated RGBA character sequence."""
    lf = f - 80.0
    lt = lf / 60.0
    seq = _get_hero_seq(p)
    lead_x = _seam1_x(f)
    lens_x = _seam2_x(f)
    type_slide = read_window_at(max(0.0, min(1.0, lf / 79.0)), v_in=2.6, v_mid=0.22, v_out=2.4)

    p.fx.update(bl=0.40, vig=0.16, grain=0.022, ev=1.0, ca=0.0008)
    p.camera(cam(x=0.0, y=0.0, zoom=1.0 + 0.04 * (lf / 80.0)))
    p.at()

    def _back() -> None:
        p.fill_bg(PAPER, f=(1.0, 7.0, 0.75, 0.0))
        # Subtle drafting grid + bold accent sun circle off-axis
        p.rect(0.0, 0.0, 1960.0, 1120.0, alpha_mul(INK, 0.09), c2=(0.0, 0.0, 0.0, 0.0), f=(4.0, 120.0, 1.4, 0.0))
        p.disc(-360.0 + lt * 45.0, -70.0, 320.0, ACCENT)
        p.ring(-360.0 + lt * 45.0, -70.0, 368.0, 2.0, alpha_mul(INK, 0.65))

    def _mid_behind() -> None:
        # Giant impact typography placed behind the moving character
        word_x = 190.0 - 240.0 * type_slide
        p.text("OPTIC", word_x, 115.0, 420.0, INK, font="display", an=0.5, tr=-0.02)
        p.line(-920.0, 225.0, 920.0, 225.0, 3.0, ACCENT)
        p.ruler(0.0, 240.0, 1680.0, 18.0, alpha_mul(INK, 0.65), pitch=20.0, maj=10, tw=1.6)
        p.track("type_anchor", lead_x, 0.0, 0.0)

    def _hero() -> None:
        # Live animated RGBA character sequence moving in Z-Mid-Hero
        p.at(T(10.0 + lt * 28.0, 45.0, 0.0) @ R("z", math.sin(lt * 2.5) * 1.6))
        p.sequence(seq, lt, 0.0, 0.0, 780.0, rate=1.25, loop=True, contrast=1.08, exposure=1.04)
        # Local circular halftone print scanner lens on the cloak edge (off the face!)
        lx = 10.0 + lt * 28.0 + 75.0
        ly = 175.0
        p.at()
        p.clip("c", lx, ly, 165.0)
        p.disc(lx, ly, 168.0, PAPER)
        p.at(T(10.0 + lt * 28.0, 45.0, 0.0) @ R("z", math.sin(lt * 2.5) * 1.6))
        p.sequence(seq, lt, 0.0, 0.0, 780.0, rate=1.25, loop=True, style="halftone", tint=INK, c2=PAPER, pitch=9.0, angle=0.65)
        p.at()
        p.clip(None)
        p.ring(lx, ly, 166.0, 3.2, ACCENT)
        p.ticks(lx, ly, 174.0, 194.0, 36, INK, maj=6, w=1.8, a=-lt * 24.0)
        p.track("optic_lens", lens_x, 0.0, 0.0)

    def _front() -> None:
        with p.screen():
            p.reg(-870.0, -455.0, 18.0, INK, w=1.8)
            p.text("02 / HYBRID SANDWICH", -830.0, -448.0, 20.0, INK, font="mono", tr=0.14)
            p.text("RGBA SEQ + HALFTONE LENS", 865.0, 488.0, 18.0, alpha_mul(INK, 0.72), font="mono", tr=0.12, an=1.0)
            p.text("光学印刷", -860.0, 472.0, 56.0, ACCENT, font="serif_zh", tr=0.12)

    sandwich(p, _back, _mid_behind, _hero, _front)


def _draw_poster_contents(p: OpticalPrinter, t_settle: float) -> None:
    """Crisp Swiss proof poster rendered both into offscreen L0 (for Voronoi shatter) and settled card."""
    p.fill_bg(PAPER, f=(1.0, 11.0, 0.68, 0.0))
    p.rect(520.0, 0.0, 880.0, 1120.0, INK)
    p.disc(460.0, 0.0, 315.0, ACCENT)
    p.ring(460.0, 0.0, 355.0, 2.4, PAPER)
    p.ticks(460.0, 0.0, 362.0, 392.0, 60, alpha_mul(PAPER, 0.85), maj=5, w=2.0, a=t_settle * 24.0)
    # Live halftone hero silhouette printed inside the poster circle
    p.clip("c", 460.0, 0.0, 308.0)
    seq = _get_hero_seq(p)
    p.sequence(seq, t_settle * 0.8, 460.0, 95.0, 520.0, style="halftone", tint=INK, c2=ACCENT, pitch=7.5, angle=0.55)
    p.clip(None)

    p.text("KVS · V2.0", -815.0, -250.0, 42.0, ACCENT, font="mono", tr=0.22)
    p.text("光学", -820.0, -20.0, 215.0, INK, font="serif_zh", tr=0.04)
    p.text("印刷机", -820.0, 210.0, 215.0, INK, font="serif_zh", tr=0.04)
    p.line(-815.0, 285.0, -10.0, 285.0, 3.0, INK)
    p.text("LINEAR LIGHT · SHUTTER 24X · HANDOFF VERIFIED", -815.0, 342.0, 22.0, alpha_mul(INK, 0.78), font="mono", tr=0.10)


def _draw_shot_shatter(p: OpticalPrinter, f: float) -> None:
    """Shot 3: Voronoi shard fracture exploding then reassembling onto the crisp proof poster."""
    lf = f - 160.0
    lt = lf / 60.0
    settle = geo_at(max(0.0, lt - 0.14), f1=0.22, q=0.84, fps=60.0)
    explode = math.sin(max(0.0, min(1.0, lt / 0.58)) * math.pi) * (1.0 - settle * 0.85)
    core_x = _seam2_x(f)

    p.fx.update(bl=0.45, vig=0.18, grain=0.020, ev=1.02, ca=0.0022 * explode)

    # Render finished poster to offscreen layer 0
    p.layer(0, (0.0, 0.0, 0.0, 0.0))
    p.camera(I4)
    p.at()
    _draw_poster_contents(p, lt)

    # Main print sheet
    p.layer(3, (0.0, 0.0, 0.0, 1.0))
    p.fill_bg(SLATE)
    p.camera(cam(x=0.0, y=0.0, zoom=1.0 + 0.06 * explode))

    if explode > 0.015:
        for cell in _SHARDS:
            d_frac = explode * (0.45 + cell["dist"] * 0.85)
            dx = cell["dir"][0] * 380.0 * d_frac
            dy = cell["dir"][1] * 260.0 * d_frac
            dz = (cell["idx"] % 7 - 3) * 115.0 * d_frac
            rot_x = ((cell["idx"] * 37) % 180 - 90) * 0.55 * d_frac
            rot_y = ((cell["idx"] * 53) % 180 - 90) * 0.65 * d_frac
            p.at(T(cell["cx"] + dx, cell["cy"] + dy, dz) @ R("x", rot_x) @ R("y", rot_y))
            p.poly(cell["pts"], c=(1.0, 1.0, 1.0, 1.0), f=(16.0, 0.0, 0.0, 0.0), q=(-cell["cx"], -cell["cy"], 1.0, 0.0))
            p.poly(cell["pts"], c=alpha_mul(ACCENT, 0.28 * explode), st=2.0)
    else:
        p.at()
        _draw_poster_contents(p, lt)

    p.at()
    p.track("poster_core", core_x, 0.0, 0.0)


def draw(p: OpticalPrinter, f: float) -> None:
    if f < 80.0:
        _draw_shot_core(p, f)
    elif f < 160.0:
        _draw_shot_sandwich(p, f)
    else:
        _draw_shot_shatter(p, f)


def draw_cover(p: OpticalPrinter, ratio_label: str) -> None:
    """Multi-aspect cover reflow adapting typography, circle radius, and hero to p.width x p.height."""
    p.camera(I4)
    p.at()
    p.fill_bg(PAPER, f=(1.0, 5.0, 0.72, 0.0))
    wide = p.width >= p.height * 1.55
    seq = _get_hero_seq(p)

    if wide:
        # 16:9 broadsheet layout
        p.rect(p.width * 0.26, 0.0, p.width * 0.50, p.height + 80.0, INK)
        cx, cy, cr = p.width * 0.23, 0.0, p.height * 0.31
        p.disc(cx, cy, cr, ACCENT)
        p.ring(cx, cy, cr + 34.0, 2.5, PAPER)
        p.ticks(cx, cy, cr + 42.0, cr + 72.0, 60, alpha_mul(PAPER, 0.9), maj=5, w=2.0)
        p.clip("c", cx, cy, cr - 4.0)
        p.sequence(seq, 0.35, cx, cy + 88.0, cr * 1.72, style="halftone", tint=INK, c2=ACCENT, pitch=7.0, angle=0.55)
        p.clip(None)
        tx = -p.width * 0.43
        p.text("KVS · V2.0", tx, -260.0, 38.0, ACCENT, font="mono", tr=0.22)
        p.text("光学", tx, -25.0, 210.0, INK, font="serif_zh")
        p.text("印刷机", tx, 200.0, 210.0, INK, font="serif_zh")
        p.line(tx, 275.0, -30.0, 275.0, 3.0, INK)
        p.text("OPTICAL PRINTER · 16:9", tx, 330.0, 22.0, alpha_mul(INK, 0.78), font="mono", tr=0.14)
    else:
        # 4:3 / compact vertical reflow
        p.rect(0.0, -p.height * 0.20, p.width + 80.0, p.height * 0.62, INK)
        cx, cy, cr = 0.0, -p.height * 0.21, min(p.width, p.height) * 0.22
        p.disc(cx, cy, cr, ACCENT)
        p.ring(cx, cy, cr + 28.0, 2.5, PAPER)
        p.ticks(cx, cy, cr + 36.0, cr + 60.0, 48, alpha_mul(PAPER, 0.9), maj=4, w=2.0)
        p.clip("c", cx, cy, cr - 4.0)
        p.sequence(seq, 0.35, cx, cy + 72.0, cr * 1.72, style="halftone", tint=INK, c2=ACCENT, pitch=6.5, angle=0.55)
        p.clip(None)
        p.text("KVS · V2.0", 0.0, p.height * 0.22, 32.0, ACCENT, font="mono", tr=0.22, an=0.5)
        p.text("光学印刷机", 0.0, p.height * 0.36, 128.0, INK, font="serif_zh", an=0.5)
        p.line(-p.width * 0.34, p.height * 0.40, p.width * 0.34, p.height * 0.40, 2.5, INK)
        p.text(f"REFLOW · {ratio_label}", 0.0, p.height * 0.445, 20.0, alpha_mul(INK, 0.75), font="mono", tr=0.16, an=0.5)
