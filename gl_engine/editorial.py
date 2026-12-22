"""Editorial typography, spline threads, and print-folio helpers for gl_engine v2.2."""

from __future__ import annotations

import math
from typing import Any, Mapping, Sequence

from .math3d import alpha_mul, linear_rgb

_DEFAULT_INK = linear_rgb("#131419")
_PASSTHROUGH_KEYS = ("f", "q", "c2", "st", "soft", "dep", "z")


def _normalize_run(run: Mapping[str, Any] | Sequence[Any]) -> dict[str, Any]:
    if isinstance(run, Mapping):
        return {
            "text": str(run["text"]),
            "font": str(run.get("font", "serif_italic")),
            "size": float(run.get("size", 64.0)),
            "color": run.get("color", _DEFAULT_INK),
            "tr": float(run.get("tr", 0.0)),
            "dx": float(run.get("dx", 0.0)),
            "dy": float(run.get("dy", 0.0)),
            "vis": run.get("vis"),
            "extra": {k: run[k] for k in _PASSTHROUGH_KEYS if k in run},
        }
    text, font, size, color = run[0], run[1], run[2], run[3]
    return {
        "text": str(text),
        "font": str(font),
        "size": float(size),
        "color": color,
        "tr": 0.0,
        "dx": 0.0,
        "dy": 0.0,
        "vis": None,
        "extra": {},
    }


def draw_mixed_line(
    p,
    runs: Sequence[Mapping[str, Any] | Sequence[Any]],
    x: float,
    y: float,
    an: float = 0.5,
    gap: float = 0.0,
    rot: float = 0.0,
) -> float:
    """Render mixed-face editorial runs along one shared optical baseline.

    Each item in `runs` is either `(text, font, size, color)` or a dict with keys:
      `text`, `font`, `size`, `color`, plus optional `tr`, `dx`, `dy`, `vis`,
      `f`, `q`, `c2`, `st`, `soft`, `dep`, `z`.
    Returns the total horizontal advance width.
    """
    norm = [_normalize_run(r) for r in runs if r]
    if not norm:
        return 0.0
    widths = [p.width_of(r["text"], r["font"], r["size"], r["tr"]) for r in norm]
    total_w = sum(widths) + gap * max(0, len(norm) - 1)
    cursor = -total_w * an
    rad = math.radians(rot)
    cs, sn = math.cos(rad), math.sin(rad)

    for r, rw in zip(norm, widths):
        lx = cursor + r["dx"]
        ly = r["dy"]
        px = x + cs * lx - sn * ly
        py = y + sn * lx + cs * ly
        p.text(
            r["text"],
            px,
            py,
            r["size"],
            r["color"],
            font=r["font"],
            tr=r["tr"],
            an=0.0,
            rot=rot,
            vis=r["vis"],
            **r["extra"],
        )
        cursor += rw + gap
    return total_w


def _catmull_rom_point(p0, p1, p2, p3, u: float) -> tuple[float, float]:
    """Centripetal-style clamped Catmull-Rom interpolation (alpha=0.5 fallback to uniform when degenerate)."""
    def _tj(ti: float, a, b) -> float:
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        return ti + max(1e-3, d ** 0.5)

    t0 = 0.0
    t1 = _tj(t0, p0, p1)
    t2 = _tj(t1, p1, p2)
    t3 = _tj(t2, p2, p3)
    t = t1 + (t2 - t1) * u

    def _mix(a, b, ta: float, tb: float, tv: float) -> tuple[float, float]:
        den = tb - ta
        if abs(den) < 1e-6:
            return a
        w0 = (tb - tv) / den
        w1 = (tv - ta) / den
        return (a[0] * w0 + b[0] * w1, a[1] * w0 + b[1] * w1)

    a1 = _mix(p0, p1, t0, t1, t)
    a2 = _mix(p1, p2, t1, t2, t)
    a3 = _mix(p2, p3, t2, t3, t)
    b1 = _mix(a1, a2, t0, t2, t)
    b2 = _mix(a2, a3, t1, t3, t)
    return _mix(b1, b2, t1, t2, t)


def draw_editorial_thread(
    p,
    ctrl_pts: Sequence[tuple[float, float]],
    w: float = 2.2,
    c=None,
    progress: float = 1.0,
    samples_per_seg: int = 18,
    soft: float = 0.35,
    glow_c=None,
    glow_w: float = 0.0,
) -> list[tuple[float, float]]:
    """Draw a smooth Catmull-Rom editorial thread sliced cleanly at `progress` (0..1)."""
    pts_in = [(float(pt[0]), float(pt[1])) for pt in ctrl_pts]
    if len(pts_in) < 2 or progress <= 0.001:
        return []
    col = _DEFAULT_INK if c is None else c
    prog = max(0.0, min(1.0, float(progress)))

    if len(pts_in) == 2:
        p0, p1 = pts_in[0], pts_in[1]
        ex = p0[0] + (p1[0] - p0[0]) * prog
        ey = p0[1] + (p1[1] - p0[1]) * prog
        sampled = [p0, (ex, ey)]
    else:
        ext = [
            (2.0 * pts_in[0][0] - pts_in[1][0], 2.0 * pts_in[0][1] - pts_in[1][1]),
            *pts_in,
            (2.0 * pts_in[-1][0] - pts_in[-2][0], 2.0 * pts_in[-1][1] - pts_in[-2][1]),
        ]
        n_seg = len(pts_in) - 1
        sp = max(4, int(samples_per_seg))
        dense: list[tuple[float, float]] = [pts_in[0]]
        for s in range(n_seg):
            p0, p1, p2, p3 = ext[s], ext[s + 1], ext[s + 2], ext[s + 3]
            for k in range(1, sp + 1):
                dense.append(_catmull_rom_point(p0, p1, p2, p3, k / float(sp)))
        # Arc-length slicing for smooth constant-feel thread draw-on
        cum = [0.0]
        for i in range(1, len(dense)):
            cum.append(cum[-1] + math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
        target = cum[-1] * prog
        sampled = [dense[0]]
        for i in range(1, len(dense)):
            if cum[i] <= target:
                sampled.append(dense[i])
            else:
                seg_len = max(1e-6, cum[i] - cum[i - 1])
                f = (target - cum[i - 1]) / seg_len
                sampled.append(
                    (
                        dense[i - 1][0] + (dense[i][0] - dense[i - 1][0]) * f,
                        dense[i - 1][1] + (dense[i][1] - dense[i - 1][1]) * f,
                    )
                )
                break

    if glow_c is not None and glow_w > w * 0.5:
        prev_mode = p.blend
        p.mode("screen")
        for i in range(len(sampled) - 1):
            (x0, y0), (x1, y1) = sampled[i], sampled[i + 1]
            p.line(x0, y0, x1, y1, glow_w, glow_c, soft=glow_w * 0.85)
        p.mode(prev_mode)

    for i in range(len(sampled) - 1):
        (x0, y0), (x1, y1) = sampled[i], sampled[i + 1]
        p.line(x0, y0, x1, y1, w, col, soft=soft)
        p.disc(x1, y1, w * 0.5, col, soft=soft)
    if sampled:
        p.disc(sampled[0][0], sampled[0][1], w * 0.5, col, soft=soft)
    return sampled


def draw_folio_mark(
    p,
    code: str,
    title: str,
    x: float,
    y: float,
    ink,
    accent,
    sub: str = "",
    align: str = "left",
    vertical: bool = False,
    rule_len: float = 140.0,
    alpha: float = 0.85,
) -> None:
    """Stamp a quiet museum/editorial folio plate mark (index code + hairline + title + accent dot)."""
    ic = alpha_mul(ink, alpha)
    ic_sub = alpha_mul(ink, alpha * 0.62)
    ac = alpha_mul(accent, min(1.0, alpha * 1.08))

    if vertical:
        p.disc(x, y, 4.2, ac)
        p.text(code, x, y + 26.0, 13.0, ic_sub, font="mono", tr=0.2, an=0.5)
        p.line(x, y + 40.0, x, y + 40.0 + rule_len * 0.55, 1.1, alpha_mul(ink, alpha * 0.48))
        p.vtext(title, x, y + 54.0 + rule_len * 0.55, 22.0, ic, font="serif_zh", leading=1.22, an=0.0)
        if sub:
            p.text(sub, x + 28.0, y + 54.0 + rule_len * 0.55 + 22.0, 13.0, ic_sub, font="serif_italic_light", tr=0.04, an=0.0, rot=90.0)
        return

    an = {"left": 0.0, "center": 0.5, "right": 1.0}.get(align, 0.0)
    sgn = -1.0 if align == "right" else 1.0
    p.disc(x, y - 5.0, 3.8, ac)
    tx = x + sgn * 14.0
    p.text(code, tx, y, 13.0, ic_sub, font="mono", tr=0.22, an=an)
    if align == "center":
        p.line(x - rule_len * 0.5, y + 12.0, x + rule_len * 0.5, y + 12.0, 1.1, alpha_mul(ink, alpha * 0.45))
        p.text(title, x, y + 36.0, 21.0, ic, font="serif_italic", tr=0.04, an=0.5)
        if sub:
            p.text(sub, x, y + 56.0, 12.0, ic_sub, font="serif_zh", tr=0.14, an=0.5)
    else:
        p.line(x, y + 11.0, x + sgn * rule_len, y + 11.0, 1.1, alpha_mul(ink, alpha * 0.45))
        p.text(title, x, y + 35.0, 21.0, ic, font="serif_italic", tr=0.04, an=an)
        if sub:
            p.text(sub, x, y + 55.0, 12.0, ic_sub, font="serif_zh", tr=0.14, an=an)
