"""3D graphic helpers for OpticalPrinter: Voronoi shard fracture, curved 3D ribbons, Z-sandwich."""

from __future__ import annotations

import math
from typing import Callable

import numpy as np

from .math3d import R, T, linear_rgb


def _clip_poly_halfplane(
    poly: list[tuple[float, float]], nx: float, ny: float, c: float
) -> list[tuple[float, float]]:
    """Keep region where nx * x + ny * y <= c (Sutherland-Hodgman)."""
    if not poly:
        return []
    out: list[tuple[float, float]] = []
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        da = nx * ax + ny * ay - c
        db = nx * bx + ny * by - c
        in_a = da <= 1e-6
        in_b = db <= 1e-6
        if in_a and in_b:
            out.append((bx, by))
        elif in_a and not in_b:
            t = da / (da - db)
            out.append((ax + t * (bx - ax), ay + t * (by - ay)))
        elif not in_a and in_b:
            t = da / (da - db)
            out.append((ax + t * (bx - ax), ay + t * (by - ay)))
            out.append((bx, by))
    return out


def voronoi_cells(
    width: float,
    height: float,
    count: int = 26,
    seed: int = 7,
    center: tuple[float, float] = (0.0, 0.0),
) -> list[dict]:
    """Generate deterministic Voronoi polygons clipped to [-w/2, w/2] x [-h/2, h/2].

    Each returned dict holds:
      - `cx`, `cy`: cell centroid in world coordinates
      - `pts`: vertices relative to centroid
      - `dir`: unit radial direction vector from `center`
      - `dist`: normalized distance from `center` (0..~1)
      - `seed`: cell index float
    """
    rng = np.random.default_rng(int(seed))
    hw, hh = width * 0.5, height * 0.5
    sites = np.column_stack(
        [
            rng.uniform(-hw * 0.96, hw * 0.96, size=count),
            rng.uniform(-hh * 0.96, hh * 0.96, size=count),
        ]
    )
    rect = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]
    max_r = max(1.0, math.hypot(hw, hh))
    cells: list[dict] = []
    for i in range(count):
        si = sites[i]
        poly = list(rect)
        for j in range(count):
            if i == j:
                continue
            sj = sites[j]
            nx = float(sj[0] - si[0])
            ny = float(sj[1] - si[1])
            mid_x = 0.5 * float(si[0] + sj[0])
            mid_y = 0.5 * float(si[1] + sj[1])
            c = nx * mid_x + ny * mid_y
            poly = _clip_poly_halfplane(poly, nx, ny, c)
            if len(poly) < 3:
                break
        if len(poly) < 3:
            continue
        cx = sum(p[0] for p in poly) / len(poly)
        cy = sum(p[1] for p in poly) / len(poly)
        local_pts = [(p[0] - cx, p[1] - cy) for p in poly]
        dx = cx - center[0]
        dy = cy - center[1]
        dist = math.hypot(dx, dy)
        ux, uy = (dx / dist, dy / dist) if dist > 1e-3 else (1.0, 0.0)
        cells.append(
            {
                "cx": cx,
                "cy": cy,
                "pts": local_pts,
                "dir": (ux, uy),
                "dist": min(1.5, dist / max_r),
                "idx": i,
            }
        )
    return cells


def draw_ribbon_3d(
    printer,
    radius: float,
    band_h: float,
    start_deg: float,
    span_deg: float,
    segments: int = 36,
    tilt_x: float = 0.0,
    tilt_y: float = 0.0,
    spin_z: float = 0.0,
    front_color=None,
    back_color=None,
    ink_color=None,
    label: str = "",
    font: str = "display",
    depth_test: bool = True,
) -> None:
    """Draw a 3D cylindrical ribbon wrapping around the origin (depth-tested against 3D chrome)."""
    fc = linear_rgb("#E9E5DB") if front_color is None else front_color
    bc = linear_rgb("#24315E") if back_color is None else back_color
    ic = linear_rgb("#131419") if ink_color is None else ink_color
    base_m = R("x", tilt_x) @ R("y", tilt_y) @ R("z", spin_z)
    seg_deg = span_deg / float(max(1, segments))
    arc_w = radius * math.radians(abs(seg_deg)) * 1.12
    prev_dt = printer.depth_test
    printer.depth_test = 1.0 if depth_test else 0.0
    chars = list(label) if label else []

    seg_data = []
    for i in range(segments):
        ang = start_deg + (i + 0.5) * seg_deg
        rad = math.radians(ang)
        px = radius * math.sin(rad)
        pz = radius * math.cos(rad)
        seg_m = base_m @ T(px, 0.0, pz) @ R("y", ang)
        view_pos = printer.C @ seg_m @ np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)
        seg_data.append((float(view_pos[2]), i, seg_m))
    seg_data.sort(key=lambda item: item[0])

    for _, i, seg_m in seg_data:
        nz = float(seg_m[2, 2])
        col = fc if nz >= 0.0 else bc
        printer.at(seg_m)
        printer.rect(0.0, 0.0, arc_w, band_h, col)
        printer.line(-arc_w * 0.5, -band_h * 0.48, arc_w * 0.5, -band_h * 0.48, 2.0, ic)
        printer.line(-arc_w * 0.5, band_h * 0.48, arc_w * 0.5, band_h * 0.48, 2.0, ic)
        if chars and nz >= 0.0 and i % max(1, segments // max(1, len(chars))) == 0:
            ci = (i // max(1, segments // max(1, len(chars)))) % len(chars)
            printer.text(chars[ci], 0.0, band_h * 0.28, band_h * 0.72, ic, font=font, an=0.5)

    printer.at()
    printer.depth_test = prev_dt


def sandwich(
    printer,
    back_fn: Callable[[], None],
    mid_behind_fn: Callable[[], None],
    hero_fn: Callable[[], None],
    front_fn: Callable[[], None],
) -> None:
    """Execute the studio's mandatory Z-axis four-layer sandwich cleanly inside OpenGL."""
    back_fn()
    printer.flush()
    mid_behind_fn()
    printer.flush()
    hero_fn()
    printer.flush()
    front_fn()
    printer.flush()
