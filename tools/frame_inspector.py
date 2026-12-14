#!/usr/bin/env python3
"""frame_inspector.py : pull the frames a reviewer must see and lay them out as contact sheets.

    uv run --project tools python tools/frame_inspector.py <film dir> [--video out/Film.mp4] [--comp Film]
        [--cols 4] [--cell 640] [--extra 120,455] [--strip 4]

Which frames:
  - every act (storyboard.json acts[].f0/f1): first settled frame, 25%, 50%, 75%, last frame
  - every shot: first frame, one third, two thirds
  - "settled" picks that fall on a beat (a cut or an impact frame, not the shot) move half a beat later
  - transition peaks: the frame before, on and after every act boundary
  - every drop frame (and +1, +3) and every vacuum midpoint from beats.json
  - anything passed with --extra
Source: --video (a rendered MP4, fast) or, without it, the frames are rendered straight from the
composition with `node engine/kvs.mjs frames` (exact, no encode needed).

Output in <film>/audit/:
  contact_01.jpg ...   labelled sheets (frame no., time, act, why this frame was picked)
  strip_01.jpg ...     the whole film, every 4th frame in order (--strip N, 0 = off; needs --video): motion, cuts, holds
  frames/f00123.jpg    the full-resolution frames
  audit.json           per-frame measurements + whole-film checks (see `checks`)
The sheets go to the visual-qa-critic sub-agent. The measurements are evidence, not a verdict:
a film can pass every number and still look cheap. The critic decides on the picture.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent


def load(p: Path):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def pick_frames(story, beats, total: int, extra: list[int]) -> dict[int, list[str]]:
    why: dict[int, list[str]] = {}
    # Acts and shots are cut on bars, so their halves and quarters are beats too: taken as they are, those samples
    # show nothing but cuts and impact frames, and a whole title can go unseen. Step off the beat to see the shot.
    grid = sorted({int(b["f"] if isinstance(b, dict) else b) for b in (beats or {}).get("beats", [])})
    half = round((grid[-1] - grid[0]) / (len(grid) - 1) / 2) if len(grid) > 2 else 0

    def settled(f: int) -> int:
        return f + half if any(-1 <= f - b <= 2 for b in grid) else f

    def add(f: int, label: str):
        f = int(max(0, min(total - 1, f)))
        why.setdefault(f, []).append(label)

    if story:
        for act in story.get("acts", []):
            f0, f1 = act["f0"], act["f1"]
            n = max(1, f1 - f0)
            for tag, k in (("in", 0.04), ("25%", 0.25), ("mid", 0.5), ("75%", 0.75)):
                add(f0 + round(n * k) + 3 if tag == "in" else settled(f0 + round(n * k)), f"{act['id']} {tag}")
            add(f1 - 2, f"{act['id']} out")
            add(f0 - 1, f"cut-1 > {act['id']}")
            add(f0, f"CUT > {act['id']}")
            add(f0 + 1, f"cut+1 > {act['id']}")
            for sh in act.get("shots", []):
                d = sh["f1"] - sh["f0"]
                add(sh["f0"] + 1, f"shot {sh['id']} in")
                for tag, k in (("1/3", 1 / 3), ("2/3", 2 / 3)):
                    add(min(settled(sh["f0"] + round(d * k)), sh["f1"] - 2), f"shot {sh['id']} {tag}")
    elif not extra:
        for i in range(24):
            add(round(total * (i + 0.5) / 24), "even")
    if beats:
        for d in beats.get("drops", []):
            for o, t in ((-1, "pre"), (0, "DROP"), (1, "+1"), (3, "+3")):
                add(d["f"] + o, f"{t} drop")
        for v in beats.get("vacuums", []):
            add((v["f0"] + v["f1"]) // 2, "vacuum")
    for f in extra:
        add(f, "extra")
    return dict(sorted(why.items()))


def grab(film: Path, frames: list[int], video: Path | None, comp: str, fps: float) -> Path:
    out = film / "audit" / "frames"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("f*.jpg"):
        old.unlink()
    if video:
        # One decode pass, handed over as RGB. Letting ffmpeg write the JPEGs itself keeps the bt709 numbers of the film
        # in a file that every viewer reads as bt601, and the whole palette drifts (teal turns green).
        q = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(video)], capture_output=True, text=True)
        w, h = (int(x) for x in q.stdout.strip().split(",")[:2])
        pick = "+".join(f"eq(n\\,{f})" for f in frames)
        p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(video), "-vf", f"select={pick},format=rgb24", "-fps_mode", "passthrough", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
        for f in frames:  # ascending, the order ffmpeg delivers them in
            buf = p.stdout.read(w * h * 3)
            if len(buf) < w * h * 3:
                sys.exit(f"ffmpeg could not read frame {f}")
            Image.frombytes("RGB", (w, h), buf).save(out / f"f{f:05d}.jpg", quality=93, subsampling=0)
        p.stdout.close()
        p.wait()
    else:
        r = subprocess.run(["node", "kvs.mjs", "frames", str(film), comp, ",".join(map(str, frames)), str(out)], cwd=ROOT / "engine")
        if r.returncode:
            sys.exit("render of audit frames failed")
    return out


def measure(im: Image.Image, palette: dict | None) -> dict:
    a = np.asarray(im.convert("RGB").resize((480, 270), Image.BILINEAR)).astype(np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
    gy, gx = np.gradient(lum)
    edges = np.hypot(gx, gy)
    rg, yb = a[..., 0] - a[..., 1], 0.5 * (a[..., 0] + a[..., 1]) - a[..., 2]
    out = {
        "luma_mean": round(float(lum.mean() / 255), 3),
        "luma_p05": round(float(np.percentile(lum, 5) / 255), 3),
        "luma_p95": round(float(np.percentile(lum, 95) / 255), 3),
        "contrast": round(float((np.percentile(lum, 95) - np.percentile(lum, 5)) / 255), 3),
        "detail": round(float((edges > 12).mean()), 3),  # share of pixels on an edge: micro-detail density
        "flat": round(float((edges < 1.5).mean()), 3),  # share of dead-flat pixels: PPT smell when high
        "colorfulness": round(float(np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2)), 1),
    }
    # whitespace: share of 30x30 blocks with almost nothing in them
    b = edges[:270, :480].reshape(9, 30, 16, 30).mean(axis=(1, 3))
    out["empty_blocks"] = round(float((b < 1.0).mean()), 3)
    if palette:
        cols = np.array([[int(h.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)] for h in palette.values()], np.float32)
        d = np.linalg.norm(a[:, :, None, :] - cols[None, None], axis=3)
        near = d.min(axis=2) < 70
        idx = d.argmin(axis=2)
        out["on_palette"] = round(float(near.mean()), 3)
        for i, k in enumerate(palette):
            out[f"share_{k}"] = round(float(((idx == i) & near).mean()), 3)
    return out


def font(size: int):
    for name in ("consola.ttf", "arial.ttf", "DejaVuSansMono.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def sheets(film: Path, src: Path, why: dict[int, list[str]], fps: float, cols: int, cell: int, palette: dict | None) -> tuple[list[str], list[dict]]:
    frames = list(why)
    ch = round(cell * 9 / 16)
    lab = 46
    per = cols * 4
    fnt, small = font(20), font(15)
    out_files, rows = [], []
    for s in range(0, len(frames), per):
        chunk = frames[s:s + per]
        r = (len(chunk) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cell, r * (ch + lab)), "#0d0e11")
        d = ImageDraw.Draw(sheet)
        for i, f in enumerate(chunk):
            im = Image.open(src / f"f{f:05d}.jpg").convert("RGB")
            m = measure(im, palette)
            x, y = (i % cols) * cell, (i // cols) * (ch + lab)
            sheet.paste(im.resize((cell, ch), Image.LANCZOS), (x, y))
            label = " | ".join(why[f])
            d.rectangle([x, y + ch, x + cell - 1, y + ch + lab - 1], fill="#1a1c22")
            d.text((x + 6, y + ch + 3), f"f{f}  {f / fps:05.2f}s", fill="#ffd166", font=fnt)
            d.text((x + 170, y + ch + 6), label[:52], fill="#e6e6e6", font=small)
            d.text((x + 6, y + ch + 26), f"detail {m['detail']:.2f}  flat {m['flat']:.2f}  empty {m['empty_blocks']:.2f}  contrast {m['contrast']:.2f}" + (f"  pal {m['on_palette']:.2f}" if palette else ""), fill="#8b93a7", font=small)
            rows.append({"frame": f, "t": round(f / fps, 3), "why": why[f], **m})
        name = f"contact_{len(out_files) + 1:02d}.jpg"
        sheet.save(film / "audit" / name, quality=90)
        out_files.append(name)
    return out_files, rows


def strips(film: Path, video: Path | None, step: int, cols: int = 6, rows: int = 5, w: int = 320) -> list[str]:
    """The whole film at every `step`-th frame, in order, one jpg per cols x rows cells."""
    for old in (film / "audit").glob("strip_*.jpg"):
        old.unlink()
    if not video or step <= 0:
        return []
    h = round(w * 9 / 16)
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vf", f"select=not(mod(n\\,{step})),scale={w}:{h}:flags=lanczos,format=rgb24",
                        "-fps_mode", "passthrough", "-f", "rawvideo", "-"], capture_output=True)
    n = len(r.stdout) // (w * h * 3)
    if r.returncode or not n:
        sys.exit(f"ffmpeg could not make the strips: {r.stderr[-300:].decode('utf-8', 'replace')}")
    a = np.frombuffer(r.stdout, np.uint8)[: n * w * h * 3].reshape(n, h, w, 3)
    fnt, out, lab = font(15), [], 18  # the number goes under the picture: on it, it would hide a corner of the layout
    for s in range(0, n, cols * rows):
        part = a[s:s + cols * rows]
        sheet = Image.new("RGB", (cols * w, -(-len(part) // cols) * (h + lab)), "#0d0e11")
        d = ImageDraw.Draw(sheet)
        for i, im in enumerate(part):
            x, y = (i % cols) * w, (i // cols) * (h + lab)
            sheet.paste(Image.fromarray(im), (x, y))
            d.text((x + 4, y + h + 1), f"f{(s + i) * step}", fill="#ffd166", font=fnt)
        out.append(f"strip_{len(out) + 1:02d}.jpg")
        sheet.save(film / "audit" / out[-1], quality=88)
    return out


def film_checks(video: Path | None, story, fps: float, total: int) -> dict:
    """Whole-film numbers that need every frame: looks per second and the longest unchanged look."""
    if not video:
        return {"note": "no --video given: cut-rate checks skipped"}
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vf", "scale=96:54,format=gray", "-f", "rawvideo", "-"], capture_output=True)
    if r.returncode:
        return {"note": "ffmpeg decode failed"}
    a = np.frombuffer(r.stdout, np.uint8)
    n = a.size // (96 * 54)
    a = a[: n * 96 * 54].reshape(n, 54, 96).astype(np.float32)
    diff = np.abs(np.diff(a, axis=0)).mean(axis=(1, 2))
    cuts = [int(i + 1) for i in np.where(diff > 22)[0]]
    merged = [c for i, c in enumerate(cuts) if i == 0 or c - cuts[i - 1] > 2]
    edges = [0, *merged, n]
    longest = max((b - a_, a_) for a_, b in zip(edges, edges[1:]))
    still = float((diff < 0.35).mean())
    out = {"frames": n, "hard_cuts": len(merged), "cuts_per_second": round(len(merged) / (n / fps), 2),
           "longest_look_seconds": round(longest[0] / fps, 2), "longest_look_from_frame": int(longest[1]),
           "still_frame_share": round(still, 3), "mean_motion": round(float(diff.mean()), 2), "cut_frames": merged}
    if story:
        out["per_act"] = [{"id": act["id"], "cuts": sum(1 for c in merged if act["f0"] <= c < act["f1"]),
                           "motion": round(float(diff[max(0, act["f0"]):max(1, act["f1"] - 1)].mean()), 2)} for act in story.get("acts", [])]
    return out


def ratio_gate(story, fps: float) -> dict | None:
    """Bidirectional ratio gate computed from storyboard.json shot roles."""
    if not story:
        return None
    tot = {"CODE": 0, "TK66": 0, "OTHER": 0}
    naked = []
    for act in story.get("acts", []):
        for sh in act.get("shots", []):
            n = sh["f1"] - sh["f0"]
            role = str(sh.get("role", "")).upper()
            share = sh.get("tk66_share")
            if share is None:
                share = 1.0 if role.startswith("TK66") else 0.0
            tot["TK66"] += n * share
            tot["CODE"] += n * (1 - share)
            if share > 0 and len(sh.get("enhancements", [])) < 2:
                naked.append({"shot": sh["id"], "seconds": round(n / fps, 2), "enhancements": sh.get("enhancements", [])})
    frames = max(1, sum(tot.values()))
    code, tk = tot["CODE"] / frames, tot["TK66"] / frames
    figurative = story.get("figurative", True)
    res = {"code_share": round(code, 3), "tk66_share": round(tk, 3), "tk66_shots_under_2_enhancements": naked,
           "code_ok": 0.5 <= code <= 0.75, "tk66_ok": (0.25 <= tk <= 0.45) if figurative else True}
    res["verdict"] = "PASS" if res["code_ok"] and res["tk66_ok"] and not naked else "FAIL"
    return res


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film")
    ap.add_argument("--video")
    ap.add_argument("--comp", default="Film")
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--cell", type=int, default=640)
    ap.add_argument("--extra", default="")
    ap.add_argument("--strip", type=int, default=4, help="also lay out every Nth frame of the whole film as strip_*.jpg (0 = off)")
    ap.add_argument("--max", type=int, default=96, help="cap on frames (drops the least important first)")
    a = ap.parse_args()
    film = Path(a.film).resolve()
    story, beats, bible = load(film / "storyboard.json"), load(film / "beats.json"), load(film / "director-bible.json")
    fps = float((story or beats or {}).get("fps", 30))
    video = Path(a.video).resolve() if a.video else None
    if video:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(video)], capture_output=True, text=True)
        total = int((r.stdout.strip().split(',')[0]) or 0)
    else:
        total = int((story or beats or {}).get("frames", 0))
    if total <= 0:
        sys.exit("cannot determine the film length (need storyboard.json/beats.json frames, or --video)")
    why = pick_frames(story, beats, total, [int(x) for x in a.extra.split(",") if x.strip()])
    if len(why) > a.max:  # keep cuts, drops, mids first
        rank = lambda labels: min((0 if "CUT" in l or "DROP" in l else 1 if "mid" in l or "shot" in l else 2) for l in labels)
        keep = sorted(sorted(why, key=lambda f: (rank(why[f]), f))[: a.max])
        why = {f: why[f] for f in keep}
    src = grab(film, list(why), video, a.comp, fps)
    palette = (bible or {}).get("palette")
    for old in (film / "audit").glob("contact_*.jpg"):
        old.unlink()
    files, rows = sheets(film, src, why, fps, a.cols, a.cell, palette)
    strip_files = strips(film, video, a.strip)
    checks = film_checks(video, story, fps, total)
    gate = ratio_gate(story, fps)
    flags = []
    vacuum = {f for v in (beats or {}).get("vacuums", []) for f in range(v["f0"], v["f1"])}  # empty on purpose
    for r in rows:
        if r["frame"] in vacuum:
            continue
        if r["flat"] > 0.8 and r["detail"] < 0.03 and not any("vacuum" in w or "DROP" in w or "CUT" in w for w in r["why"]):
            flags.append({"frame": r["frame"], "flag": "near-empty frame (flat > 0.80, detail < 0.03): PPT risk"})
        if r["contrast"] < 0.25:
            flags.append({"frame": r["frame"], "flag": "low contrast (< 0.25): muddy"})
    if isinstance(checks.get("longest_look_seconds"), float) and checks["longest_look_seconds"] > 4.0:
        flags.append({"frame": checks["longest_look_from_frame"], "flag": f"one look held {checks['longest_look_seconds']}s (> 4 s) - allowed only for the end card"})
    audit = {"film": str(film), "fps": fps, "frames_total": total, "sheets": files, "strips": strip_files, "frames": rows, "checks": checks, "ratio_gate": gate, "auto_flags": flags}
    (film / "audit" / "audit.json").write_text(json.dumps(audit, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({"sheets": [str(film / "audit" / f) for f in files + strip_files], "frames": len(rows), "auto_flags": len(flags),
                      "ratio_gate": gate and gate["verdict"], "checks": {k: v for k, v in checks.items() if k not in ("cut_frames", "per_act")}}, ensure_ascii=False))


if __name__ == "__main__":
    main()
