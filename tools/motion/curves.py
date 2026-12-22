#!/usr/bin/env python3
"""curves.py : computable nonlinear motion curves for deterministic animation.

    uv run --project tools python tools/motion/curves.py geo --f1 0.30 --q 0.80 --frames 20 --from 0 --to 360
    uv run --project tools python tools/motion/curves.py launch --n 10 --r 1.24 --frames 10 --from 0 --to 500
    uv run --project tools python tools/motion/curves.py read --frames 36 --from 0 --to 1
    uv run --project tools python tools/motion/curves.py --selftest
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Callable, Sequence

_CURVES_JSON = Path(__file__).resolve().parents[2] / ".claude/skills/ice-motion-design/libraries/curves.json"

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")


def geo(f1: float, q: float, frames: int, start: float = 0.0, end: float = 1.0) -> list[float]:
    """Geometric settle curve: first step covers `f1`, remaining distance decays by `q` each step."""
    n = max(1, int(frames))
    out = [float(start)]
    span = float(end - start)
    for i in range(1, n + 1):
        p = 1.0 - (1.0 - f1) * (q ** (i - 1))
        out.append(float(start) + span * min(1.0, max(0.0, p)))
    return out


def geo_at(t: float, f1: float = 0.32, q: float = 0.80, fps: float = 60.0) -> float:
    """Continuous normalized geometric settle evaluated at elapsed seconds `t`."""
    if t <= 0.0:
        return 0.0
    step = t * fps
    if step < 1.0:
        return f1 * step
    return 1.0 - (1.0 - f1) * (q ** (step - 1.0))


def launch(n: int, r: float, frames: int, start: float = 0.0, end: float = 1.0) -> list[float]:
    """Geometric launch curve accelerating by ratio `r` per step over `n` steps."""
    m = max(1, int(frames))
    denom = float(n) if abs(r - 1.0) < 1e-6 else (r ** n - 1.0)
    span = float(end - start)
    out = []
    for i in range(m + 1):
        k = min(float(i), float(n))
        p = (k / denom) if abs(r - 1.0) < 1e-6 else ((r ** k - 1.0) / denom)
        out.append(float(start) + span * p)
    return out


def launch_at(u: float, r: float = 1.24, n: float = 10.0) -> float:
    """Continuous normalized launch curve for progress `u` in [0, 1]."""
    x = min(1.0, max(0.0, u))
    if abs(r - 1.0) < 1e-6:
        return x
    return (r ** (x * n) - 1.0) / (r ** n - 1.0)


def read_window(
    frames: int,
    v_in: float = 2.8,
    v_mid: float = 0.30,
    v_out: float = 2.6,
    start: float = 0.0,
    end: float = 1.0,
) -> list[float]:
    """Monotonic fast-entry / low-speed readable plateau / fast-exit curve."""
    n = max(2, int(frames))
    vels: list[float] = []
    for i in range(1, n + 1):
        u = (i - 0.5) / float(n)
        in_peak = v_in * math.exp(-((u - 0.08) / 0.14) ** 2)
        out_peak = v_out * math.exp(-((u - 0.92) / 0.14) ** 2)
        vels.append(max(1e-4, v_mid + in_peak + out_peak))
    total = sum(vels)
    span = float(end - start)
    acc = 0.0
    out = [float(start)]
    for v in vels:
        acc += v
        out.append(float(start) + span * (acc / total))
    out[-1] = float(end)
    return out


def read_window_at(u: float, v_in: float = 2.8, v_mid: float = 0.30, v_out: float = 2.6, steps: int = 128) -> float:
    """Continuous lookup into read_window curve for `u` in [0, 1]."""
    x = min(1.0, max(0.0, u))
    tbl = read_window(steps, v_in=v_in, v_mid=v_mid, v_out=v_out, start=0.0, end=1.0)
    pos = x * steps
    i0 = min(steps - 1, int(pos))
    frac = pos - i0
    return tbl[i0] + (tbl[i0 + 1] - tbl[i0]) * frac


def hermite(p0: float, p1: float, v0: float, v1: float, dur: float, t: float) -> float:
    """C1 cubic Hermite interpolation matching endpoint velocities `v0`, `v1` (units/sec)."""
    d = max(1e-6, float(dur))
    u = min(1.0, max(0.0, float(t) / d))
    u2 = u * u
    u3 = u2 * u
    h00 = 2.0 * u3 - 3.0 * u2 + 1.0
    h10 = u3 - 2.0 * u2 + u
    h01 = -2.0 * u3 + 3.0 * u2
    h11 = u3 - u2
    return h00 * p0 + h10 * (v0 * d) + h01 * p1 + h11 * (v1 * d)


def rescale_q(q_old: float, fps_old: float, fps_new: float) -> float:
    """Convert per-frame exponential decay ratio `q` across frame rates."""
    return float(q_old) ** (float(fps_old) / max(1e-6, float(fps_new)))


def unfold_angles(deg_seq: Sequence[float]) -> list[float]:
    """Unwrap degree angles to prevent +/-180 or 0/360 jump rotations."""
    if not deg_seq:
        return []
    out = [float(deg_seq[0])]
    for raw in deg_seq[1:]:
        a = float(raw)
        delta = (a - out[-1] + 180.0) % 360.0 - 180.0
        out.append(out[-1] + delta)
    return out


def stagger_lag(fn: Callable[[float], float], t: float, lag_s: float, follow: float = 1.0, rest: float = 0.0) -> float:
    """Evaluate child state trailing parent trajectory `fn` by `lag_s` seconds (no double transform)."""
    return rest + (fn(t - lag_s) - rest) * float(follow)


def _cubic(p0: float, p1: float, p2: float, p3: float, t: float) -> float:
    mt = 1.0 - t
    return mt * mt * mt * p0 + 3.0 * mt * mt * t * p1 + 3.0 * mt * t * t * p2 + t * t * t * p3


def bezier(x1: float, y1: float, x2: float, y2: float, u: float) -> float:
    """Evaluate cubic Bezier easing (0,0)-(x1,y1)-(x2,y2)-(1,1) at normalized time u in [0, 1].

    Supports y overshoot (< 0 or > 1, e.g. 'thread' and 'knot' curves) via bisection on X(t).
    """
    if u <= 0.0:
        return 0.0
    if u >= 1.0:
        return 1.0
    lo, hi = 0.0, 1.0
    for _ in range(28):
        mid = 0.5 * (lo + hi)
        if _cubic(0.0, x1, x2, 1.0, mid) < u:
            lo = mid
        else:
            hi = mid
    return _cubic(0.0, y1, y2, 1.0, 0.5 * (lo + hi))


def load_named_curves(path: Path | None = None) -> dict[str, list[float]]:
    """Load the 28 named Bezier curves from .claude/skills/ice-motion-design/libraries/curves.json."""
    src = _CURVES_JSON if path is None else Path(path)
    return json.loads(src.read_text(encoding="utf-8"))


def named_curve(name: str, u: float, curves: dict[str, list[float]] | None = None) -> float:
    """Evaluate a named cubic Bezier curve from the integrated curve library."""
    table = load_named_curves() if curves is None else curves
    if name not in table:
        raise KeyError(f"Unknown curve {name!r}; available: {', '.join(sorted(table))}")
    x1, y1, x2, y2 = table[name]
    return bezier(float(x1), float(y1), float(x2), float(y2), float(u))


def bezier_table(name: str, frames: int, start: float = 0.0, end: float = 1.0) -> list[float]:
    n = max(1, int(frames))
    curves = load_named_curves()
    span = float(end - start)
    return [float(start) + span * named_curve(name, i / float(n), curves=curves) for i in range(n + 1)]


def second_diff(values: Sequence[float]) -> list[float]:
    """Compute discrete second differences (acceleration smoothness check)."""
    if len(values) < 3:
        return []
    return [float(values[i + 1]) - 2.0 * float(values[i]) + float(values[i - 1]) for i in range(1, len(values) - 1)]


def _print_table(vals: list[float]) -> None:
    print(f"{'frame':>5} {'value':>10} {'step':>10}")
    for i, v in enumerate(vals):
        step = 0.0 if i == 0 else v - vals[i - 1]
        print(f"{i:5d} {v:10.4f} {step:10.4f}")


def _selftest() -> None:
    g = geo(0.32, 0.80, 20, 0.0, 100.0)
    assert g[0] == 0.0 and abs(g[1] - 32.0) < 1e-6
    assert all(g[i] >= g[i - 1] for i in range(1, len(g))), "geo not monotonic"
    assert g[-1] > 98.0

    ln = launch(10, 1.25, 10, 10.0, 110.0)
    assert abs(ln[0] - 10.0) < 1e-6 and abs(ln[-1] - 110.0) < 1e-6
    steps = [ln[i] - ln[i - 1] for i in range(1, len(ln))]
    assert all(steps[i] >= steps[i - 1] - 1e-6 for i in range(1, len(steps))), "launch steps not accelerating"

    rw = read_window(30, 2.8, 0.3, 2.6, 0.0, 1.0)
    assert abs(rw[0]) < 1e-6 and abs(rw[-1] - 1.0) < 1e-6
    assert all(rw[i] > rw[i - 1] for i in range(1, len(rw))), "read_window not strictly monotonic"
    s_in = rw[2] - rw[1]
    s_mid = rw[15] - rw[14]
    s_out = rw[-1] - rw[-2]
    assert s_in > s_mid * 2.0 and s_out > s_mid * 2.0, "read_window missing slow plateau"

    # C1 slope continuity at segment join
    eps = 1e-4
    slope_end = (hermite(0.0, 10.0, 5.0, 12.0, 2.0, 2.0) - hermite(0.0, 10.0, 5.0, 12.0, 2.0, 2.0 - eps)) / eps
    slope_beg = (hermite(10.0, 30.0, 12.0, 2.0, 1.5, eps) - hermite(10.0, 30.0, 12.0, 2.0, 1.5, 0.0)) / eps
    assert abs(slope_end - slope_beg) < 0.05, f"Hermite slope mismatch: {slope_end} vs {slope_beg}"

    q60 = rescale_q(0.64, 30.0, 60.0)
    assert abs(q60 - 0.8) < 1e-6

    ua = unfold_angles([350, 358, 5, 12, 359])
    assert abs(ua[-1] - 359) < 1e-6 and all(abs(ua[i] - ua[i - 1]) < 20 for i in range(1, len(ua)))

    if _CURVES_JSON.exists():
        curves = load_named_curves()
        assert len(curves) >= 28, f"Expected >=28 named curves, got {len(curves)}"
        for cname in curves:
            y0 = named_curve(cname, 0.0, curves)
            y1 = named_curve(cname, 1.0, curves)
            ym = named_curve(cname, 0.5, curves)
            assert abs(y0) < 1e-6 and abs(y1 - 1.0) < 1e-6 and math.isfinite(ym), f"Bad curve {cname}"
        # Linear curve must yield near-zero second differences
        lin_tbl = bezier_table("linear", 12, 0.0, 120.0)
        d2 = second_diff(lin_tbl)
        assert all(abs(v) < 1e-3 for v in d2), f"Linear second_diff non-zero: {d2}"
    print("curves.py selftest PASS")


def main() -> None:
    ap = argparse.ArgumentParser(description="Computable nonlinear & Bezier curves for KVS v2.1")
    ap.add_argument("mode", nargs="?", choices=("geo", "launch", "read", "bezier"))
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--list-curves", action="store_true")
    ap.add_argument("--name", default="knot")
    ap.add_argument("--f1", type=float, default=0.30)
    ap.add_argument("--q", type=float, default=0.80)
    ap.add_argument("--n", type=int, default=10)
    ap.add_argument("--r", type=float, default=1.24)
    ap.add_argument("--frames", type=int, default=20)
    ap.add_argument("--from", dest="start", type=float, default=0.0)
    ap.add_argument("--to", dest="end", type=float, default=1.0)
    args = ap.parse_args()

    if args.selftest:
        _selftest()
        return
    if args.list_curves:
        for k, v in sorted(load_named_curves().items()):
            print(f"{k:12s} {v}")
        return
    if args.mode == "geo":
        _print_table(geo(args.f1, args.q, args.frames, args.start, args.end))
    elif args.mode == "launch":
        _print_table(launch(args.n, args.r, args.frames, args.start, args.end))
    elif args.mode == "read":
        _print_table(read_window(args.frames, start=args.start, end=args.end))
    elif args.mode == "bezier":
        _print_table(bezier_table(args.name, args.frames, args.start, args.end))
    else:
        ap.error("Specify mode (geo|launch|read|bezier), --list-curves, or --selftest")


if __name__ == "__main__":
    main()
