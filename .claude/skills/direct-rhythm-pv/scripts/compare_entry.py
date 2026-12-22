"""Compare local entrance speed over aligned native frames. Python 3.11+, stdlib.

Intervals name their END frames. 'bird=x,y@18:22' uses frame 17 too.
Use a single coordinate for signed horizontal or vertical motion. Never
bridge a shot boundary without verifying anchor identity and declaring --carry.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory


def require(ok, problem):
    if not ok:
        raise ValueError(problem)


def number(s, label):
    try:
        x = float(s)
    except (ValueError, TypeError):
        raise ValueError(f"{label}: missing or non-numeric coordinate {s!r}") from None
    require(math.isfinite(x), f"{label}: non-finite value")
    return x


def read_source(path, clock, fps):
    raw = path.read_bytes()
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
    names = reader.fieldnames or []
    require(clock in names, f"{path.name}: missing {clock} column")
    require(all(x.strip() == x and x for x in names) and len(names) == len(set(names)),
            f"{path.name}: blank, untrimmed or duplicate column name")
    require("time_s" in names or fps is not None,
            "Need time_s in both inputs or an explicit --fps for a known constant rate.")
    items = {}
    prev = None
    offset = None
    for row in reader:
        require(None not in row and None not in row.values(), f"{path.name}: ragged row {reader.line_num}")
        lab = f"{path.name} line {reader.line_num}"
        clocks = {key: int(row[key]) for key in ("F", "P") if key in names}
        n = clocks[clock]
        if len(clocks) == 2:
            diff = clocks["F"] - clocks["P"]
            if offset is None:
                offset = diff
            require(diff == offset, f"{lab}: changed F-P mapping. Split at the recut.")
        stamp = number(row["time_s"], lab) if "time_s" in names else n / fps
        if "pts" in names:
            int(row["pts"])
        if prev is not None:
            pn, pt, prevrow = prev
            require(n == pn + 1, f"{lab}: duplicate, missing or unordered frame after {clock}{pn}")
            require(stamp > pt and math.isfinite(stamp - pt), f"{lab}: non-increasing time")
            if "pts" in names:
                require(int(row["pts"]) > int(prevrow["pts"]), f"{lab}: non-increasing pts")
            if fps is not None:
                require(abs(stamp - pt - 1 / fps) <= 0.000002, f"{lab}: interval disagrees with --fps")
        items[n] = (row, stamp)
        prev = n, stamp, row
    require(len(items) > 1, f"{path.name}: two or more rows required")
    return names, items, hashlib.sha256(raw).hexdigest()


def window(spec, tracks=False):
    try:
        label, span = spec.rsplit("@", 1)
        start, end = map(int, span.split(":"))
        name, coords = label.split("=", 1) if tracks else ("", label)
        columns = [c.strip() for c in coords.split(",")]
    except ValueError:
        raise ValueError(f"Invalid spec {spec!r}, expected " +
                         ("name=x[,y]@first:last" if tracks else "column[,more]@first:last")) from None
    require(start <= end and all(columns) and len(set(columns)) == len(columns),
            f"Invalid columns or reversed window {spec!r}")
    if tracks:
        require(0 < len(columns) <= 2 and name.strip() == name and name, "Track needs a name and 1–2 axes.")
    return name, columns, start, end


def matching(a, b, clock):
    fields = ("F", "P", "shot", "time_s", "pts")
    for field in fields:
        require((field in a[0]) == (field in b[0]), f"Incompatible column: {field}")
    require(a[1].keys() == b[1].keys(), f"Different frame ranges on clock {clock}")
    for n, (r, t) in a[1].items():
        s, u = b[1][n]
        for field in ("F", "P", "pts"):
            if field in r:
                require(int(r[field]) == int(s[field]), f"{clock}{n}: mismatched {field}")
        if "shot" in r:
            require(r["shot"].strip() and r["shot"] == s["shot"], f"{clock}{n}: shot labels differ")
        require(abs(t - u) <= 0.000002, f"{clock}{n}: timestamps differ")


def sample(track, data, clock, fps, carry):
    name, cols, start, end = track
    require(start - 1 in data and end in data, f"{name}: include {clock}{start-1} through {clock}{end}.")
    points = []
    for n in range(start, end + 1):
        r, t = data[n]
        p, u = data[n - 1]
        crossed = r.get("shot") != p.get("shot")
        require(not crossed or name in carry,
                f"{name}: shot boundary at {clock}{n}. Split, or verify continuous identity before --carry {name}.")
        delta = [number(r[k], f"{name} {clock}{n}/{k}") -
                 number(p[k], f"{name} {clock}{n-1}/{k}") for k in cols]
        dt = 1 / fps if fps is not None else t - u
        length = math.hypot(*delta)
        require(math.isfinite(length / dt), f"Excessive displacement at {clock}{n}")
        points.append({k: int(r[k]) for k in ("F", "P") if k in r} | {
            "time_s": t, "dt_s": dt, "delta": delta, "distance": length,
            "speed_per_s": length / dt, "crosses_shot": crossed,
        })
    # Keep the first peak when multiple samples tie.
    peak = max(points, key=lambda q: q["speed_per_s"])
    return {"peak": peak, "distance_total": math.fsum(q["distance"] for q in points), "steps": points}


def compare(before, after, tracks, locks=(), carry=(), clock="F", fps=None, tol=0.0, audit=False):
    require(fps is None or (math.isfinite(fps) and fps > 0 and math.isfinite(1/fps)), "Invalid --fps")
    require(math.isfinite(tol) and tol >= 0, "Invalid tolerance")
    a, b = [read_source(path, clock, fps) for path in (before, after)]
    matching(a, b, clock)
    parsed = [window(s, True) for s in tracks]
    names = {t[0] for t in parsed}
    require(parsed and len(names) == len(parsed), "Supply one or more uniquely named tracks")
    require(set(carry) <= names, "Unknown --carry name")
    locked = []
    errors = []
    for spec in locks:
        _, cols, first, last = window(spec)
        require(first in a[1] and last in a[1], f"Lock outside range: {spec}")
        for col in cols:
            require(col in a[0] and col in b[0], f"Missing lock column {col}")
            worst = 0.0
            for n in range(first, last + 1):
                label = f"{clock}{n} {col}"
                x, y = (number(z[1][n][0][col], label) for z in (a, b))
                if abs(x - y) > tol:
                    require(audit, f"Lock failed: {label}, {x:g} vs {y:g}")
                    errors.append(dict(column=col, frame=n, before=x, after=y))
                worst = max(worst, abs(x - y))
            locked.append(dict(column=col, first=first, last=last, max_abs_difference=worst))
    result = {"clock": clock, "fps": fps, "tolerance": tol, "before_sha256": a[2], "after_sha256": b[2],
              "locks": locked, "lock_failures": errors, "locks_ok": not errors, "tracks": {}, "context": "positions only; visibility and readability require separate review"}
    if "F" in a[0] and "P" in a[0]:
        r = next(iter(a[1].values()))[0]
        result["F_minus_P"] = int(r["F"]) - int(r["P"])
    for label in parsed:
        name, cols, start, end = label
        require(set(cols) <= set(a[0]) & set(b[0]), f"{name}: unknown coordinate {cols}")
        left, right = [sample(label, data[1], clock, fps, carry) for data in (a, b)]
        v, u = [record["peak"]["speed_per_s"] for record in (left, right)]
        result["tracks"][name] = dict(columns=cols, first=start, last=end, before=left, after=right,
                                      peak_change_pct=100 * (u / v - 1) if v else None)
    return result


def selftest():
    with TemporaryDirectory() as tmp:
        a, b = [Path(tmp) / f"{q}.csv" for q in "ab"]
        src = "F,P,time_s,shot,x,y,gate\n7,0,0,a,0,0,0\n8,1,.04,b,3,-4,1\n9,2,.08,b,5,-4,1\n"
        dst = src.replace("3,-4", "0,-2")
        a.write_text(src, encoding="utf8")
        b.write_text(dst, encoding="utf8")
        opt = dict(tracks=["pin=x,y@8:9", "y=y@9:9"], carry=["pin"], fps=25, locks=["gate@7:9"])
        report = compare(a, b, **opt)
        motions = report["tracks"]
        pin = motions["pin"]
        assert pin["before"]["peak"]["speed_per_s"] == 125
        assert pin["after"]["peak"]["P"] == 2 and report["F_minus_P"] == 7
        assert report["tracks"]["y"]["before"]["peak"]["distance"] == 0
        assert report["tracks"]["y"]["peak_change_pct"] is None
        report = compare(a, b, ["mark=y@1:2"], carry=["mark"], clock="P")
        assert report["tracks"]["mark"]["before"]["peak"]["delta"] == [-4.0]
        b.write_text(dst.replace("5,-4,1", "5,-4,0"), encoding="utf8")
        mixed = compare(a, b, **opt, audit=True)
        assert not mixed["locks_ok"] and mixed["tracks"] == motions
        assert mixed["lock_failures"] == [dict(column="gate", frame=9, before=1., after=0.)]
        fail = [
            (dst.replace("5,-4,1", "5,-4,0"), {}), (dst.replace("9,2", "8,1"), {}),
            (dst.replace("9,2", "10,3"), {}), (dst.replace("9,2", "9,3"), {}),
            (dst.replace("5,-4", ",-4"), {}), (dst.replace("5,-4", "nan,-4"), {}),
            (dst.replace(".08", ".0801"), {}), (dst.replace("x,y", "x,x"), {}),
            (dst, {"tracks": ["pin=x@7:9"]}), (dst, {"tracks": ["pin=z@8:9"]}),
            (dst, {"carry": []}), (dst, {"fps": 30}), (dst, {"tol": -1}),
        ]
        for text, changes in fail:
            b.write_text(text, encoding="utf8")
            try:
                compare(a, b, **(opt | changes))
            except ValueError:
                continue
            raise AssertionError((text, changes))
        # With genuine variable PTS the longest step need not have the highest speed.
        a.write_text(src.replace(".08", ".05"), encoding="utf8")
        vfr = compare(a, a, ["pin=x,y@8:9"], carry=["pin"])
        assert vfr["tracks"]["pin"]["before"]["peak"]["F"] == 9
    print("compare_entry: 4 comparisons and 13 expected rejections passed")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("before", type=Path, nargs="?")
    ap.add_argument("after", type=Path, nargs="?")
    ap.add_argument("--track", action="append", default=[], metavar="NAME=X[,Y]@FIRST:LAST")
    ap.add_argument("--lock", action="append", default=[], metavar="COL[,COL]@FIRST:LAST",
                    help="Assert equal numeric control columns over an inclusive range of rows")
    ap.add_argument("--carry", action="append", default=[], metavar="NAME", help="Verified continuous across shot labels")
    ap.add_argument("--clock", choices=("F", "P"), default="F")
    ap.add_argument("--fps", type=float, help="Known constant rate. Otherwise use actual time_s intervals.")
    ap.add_argument("--tol", type=float, default=0., help="Absolute tolerance for numeric locks")
    ap.add_argument("--audit", action="store_true",
                    help="Keep all numeric lock differences and motion data. Still exit 2 on any mismatch.")
    ap.add_argument("--out", type=Path, help="Write full JSON and show a short summary")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    if args.selftest:
        return selftest()
    if not args.before or not args.after:
        ap.error("Need before.csv and after.csv")
    try:
        result = compare(args.before, args.after, args.track, args.lock, args.carry, args.clock, args.fps, args.tol, args.audit)
        text = json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
        if args.out is None:
            print(text, end="")
            if not result["locks_ok"]:
                raise SystemExit(2)
            return
        require(args.out.resolve() not in {args.before.resolve(), args.after.resolve()}, "Refusing to overwrite input")
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(text, encoding="utf-8")
        if result["locks_ok"]:
            print(f"{len(result['locks'])} numeric locks passed. Output: {args.out.name}")
        else:
            print(f"FAILED: {len(result['lock_failures'])} differences. Output: {args.out.name}")
            for mismatch in result["lock_failures"][:10]:
                print(f"  {args.clock}{mismatch['frame']} {mismatch['column']} "
                      f"{mismatch['before']:g} -> {mismatch['after']:g}")
        for name, track in result["tracks"].items():
            pair = []
            for side in ("before", "after"):
                peak = track[side]["peak"]
                clock = " ".join(f"{k}{peak[k]}" for k in ("F", "P") if k in peak)
                pair.append(f"{clock} {peak['distance']:.3f}/frame ({peak['speed_per_s']:.2f}/s)")
            pct = track["peak_change_pct"]
            print(name, " -> ".join(pair), f"{pct:+.2f}%" if pct is not None else "baseline zero")
        if not result["locks_ok"]:
            raise SystemExit(2)
    except (OSError, csv.Error, ValueError, OverflowError, ZeroDivisionError) as exc:
        ap.error(str(exc))


if __name__ == "__main__":
    main()
