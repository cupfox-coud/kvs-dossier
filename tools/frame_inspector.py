#!/usr/bin/env python3
"""frame_inspector.py : pull the frames a reviewer must see, lay them out as contact sheets, and check the
picture against the music.

    uv run --project tools python tools/frame_inspector.py <film dir> [--video out/Film.mp4] [--comp Film]
        [--cols 4] [--cell 640] [--extra 120,455] [--strip 4] [--out audit] [--beats <beats.json>]

Which frames:
  - every act (storyboard.json acts[].f0/f1): first settled frame, 25%, 50%, 75%, last frame
  - every shot: first frame, one third, two thirds
  - "settled" picks that fall on a beat (a cut or an impact frame, not the shot) move half a beat later
  - transition peaks: the frame before, on and after every act boundary
  - every drop frame (and +1, +3) and every vacuum midpoint from beats.json
  - both sides of every repeated picture and the middle of every empty-screen hold the machine found
  - anything passed with --extra
Source: --video (a rendered MP4, fast) or, without it, the frames are rendered straight from the
composition with `node engine/kvs.mjs frames` (exact, no encode needed).

Output in <film>/<--out>/:
  contact_01.jpg ...   labelled sheets: frame no., time, why picked, picture measurements, and THE MUSIC at that
                       frame (loudness E, drive, section; red when the music is in a high-energy passage)
  strip_01.jpg ...     the whole film, every 4th frame in order (--strip N, 0 = off; needs --video), each cell with
                       its drive and section: motion, cuts and holds against the music
  frames/f00123.jpg    the full-resolution frames
  audit.json           per-frame measurements + whole-film checks:
                         checks.repeats        pictures that come back more than 10 s later (padding by replay)
                         checks.empty_screens  near-empty holds, with the music under each
                         checks.low_motion     stretches where the picture barely moves
                         music                 energy / drive / section per second, true vacuums
                         story                 reused 3D parts, FATHOM shot-chain match, long cutout shots
                         ratio_gate            two-track ratio gate + length budget from the asset count
                         auto_flags            every alarm, RED ones first
The sheets go to the visual-qa-critic sub-agent. The measurements are evidence, not a verdict:
a film can pass every number and still look cheap. The critic decides on the picture.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import re

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from music_energy import HIGH, Music

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
AUD = "audit"  # output folder inside the film folder (--out)


def load(p: Path):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def pick_frames(story, beats, total: int, extra: list[int], marks: list[tuple[int, str]] = ()) -> dict[int, list[str]]:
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
    for f, label in marks:
        add(f, label)
    return dict(sorted(why.items()))


def grab(film: Path, frames: list[int], video: Path | None, comp: str, fps: float) -> Path:
    out = film / AUD / "frames"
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


def sheets(film: Path, src: Path, why: dict[int, list[str]], fps: float, cols: int, cell: int, palette: dict | None, music: Music) -> tuple[list[str], list[dict]]:
    frames = list(why)
    ch = round(cell * 9 / 16)
    lab = 68 if music.ok else 46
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
            if music.ok:
                mu = music.at(f)
                hot = mu["drive"] >= HIGH
                col = "#ff5a5a" if hot else "#7fd1ff"
                d.text((x + 6, y + ch + 46), f"MUSIC  E {mu['energy']:.2f}  drive {mu['drive']:.2f}  {mu['section']}" + ("  HIGH" if hot else ""), fill=col, font=small)
                d.rectangle([x + 330, y + ch + 51, x + 330 + int(mu["drive"] * (cell - 350)), y + ch + 60], fill=col)
                m = {**m, "music_energy": mu["energy"], "music_drive": mu["drive"], "music_section": mu["section"]}
            rows.append({"frame": f, "t": round(f / fps, 3), "why": why[f], **m})
        name = f"contact_{len(out_files) + 1:02d}.jpg"
        sheet.save(film / AUD / name, quality=90)
        out_files.append(name)
    return out_files, rows


def strips(film: Path, video: Path | None, step: int, music: Music, cols: int = 6, rows: int = 5, w: int = 320) -> list[str]:
    """The whole film at every `step`-th frame, in order, one jpg per cols x rows cells."""
    for old in (film / AUD).glob("strip_*.jpg"):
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
            fr = (s + i) * step
            d.text((x + 4, y + h + 1), f"f{fr}", fill="#ffd166", font=fnt)
            if music.ok:
                mu = music.at(fr)
                d.text((x + 70, y + h + 1), f"d{mu['drive']:.2f} {mu['section']}", fill="#ff5a5a" if mu["drive"] >= HIGH else "#7fd1ff", font=fnt)
        out.append(f"strip_{len(out) + 1:02d}.jpg")
        sheet.save(film / AUD / out[-1], quality=88)
    return out


def runs(mask: np.ndarray, least: int) -> list[tuple[int, int]]:
    out, i, n = [], 0, len(mask)
    while i < n:
        if mask[i]:
            j = i
            while j < n and mask[j]:
                j += 1
            if j - i >= least:
                out.append((i, j))
            i = j
        else:
            i += 1
    return out


def find_repeats(a: np.ndarray, fps: float, gap_s: float = 10.0) -> list[dict]:
    """Pictures that come back more than `gap_s` later: same structure (grey + edge correlation), any colour."""
    n = len(a)
    step = max(1, int(round(fps / 5)))
    idx = np.arange(0, n, step)
    m = len(idx)
    if m < 8:
        return []
    sm = a[idx].reshape(m, 27, 2, 48, 2).mean(axis=(2, 4))
    gy, gx = np.gradient(sm, axis=(1, 2))

    def unit(x: np.ndarray) -> np.ndarray:
        x = x.reshape(m, -1)
        x = x - x.mean(axis=1, keepdims=True)
        return x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-6)

    g, e = unit(sm), unit(np.hypot(gx, gy))
    sim = 0.5 * (g @ g.T) + 0.5 * (e @ e.T)
    busy = sm.reshape(m, -1).std(axis=1) > 14  # near-empty frames correlate by accident
    far = (idx[:, None] - idx[None, :]) > gap_s * fps  # row = later frame, column = earlier frame
    sim = np.where(far & busy[:, None] & busy[None, :], sim, -1)
    best = sim.argmax(axis=1)
    score = sim.max(axis=1)
    out = []
    for i0, i1 in runs(score > 0.7, 3):  # >= 0.6 s of matching picture
        src = idx[best[i0:i1]]
        out.append({"f0": int(idx[i0]), "f1": int(min(n, idx[i1 - 1] + step)), "seconds": round((i1 - i0) * step / fps, 2),
                    "like_f0": int(src.min()), "like_f1": int(src.max()), "similarity": round(float(score[i0:i1].mean()), 2),
                    "first_shown_seconds_earlier": round(float((idx[i0] - src.min()) / fps), 1)})
    return out


def find_twitch(a: np.ndarray, diff: np.ndarray, fps: float, beat_frames: list[int]) -> dict:
    """In-place twitch (four or more in a row = a run, flagged RED; fewer are listed for the reviewer): a picture that stands nearly still, jolts for a few frames and is back where it was,
    again and again. That is a shake / zoom pump / "breath" on the beat, not an action and not a cut."""
    n = len(diff)
    hits = []
    for p in range(8, n - 4):
        d = diff[p]
        if d < 1.2 or d < diff[p - 1] or d < diff[p + 1]:
            continue
        after = diff[p + 6:p + 11] if p + 11 <= n else diff[p + 2:n]
        calm = np.concatenate([diff[p - 7:p - 1], after])
        if np.median(calm) > 1.3 or calm.max() >= 22:  # the picture around it must be nearly still
            continue
        if d < 2.2 * np.median(calm) + 0.7:
            continue
        # after the jolt (a shake, a pump, a 1-2 frame flash) it is the same picture again: not a cut, not an action
        back = float(np.abs(a[p - 2] - a[min(len(a) - 1, p + 9)]).mean())
        if back > 6.0:
            continue
        hits.append(int(p + 1))
    merged = [h for i, h in enumerate(hits) if i == 0 or h - hits[i - 1] > 3]
    on = [h for h in merged if any(abs(h - b) <= 2 for b in beat_frames)] if beat_frames else []
    runs_ = []  # three or more in a row, evenly spaced: the periodic twitch
    i = 0
    while i < len(merged):
        j = i
        while j + 1 < len(merged) and merged[j + 1] - merged[j] <= fps * 1.2:
            j += 1
        if j - i + 1 >= 4:
            runs_.append({"f0": merged[i], "f1": merged[j], "jolts": j - i + 1, "seconds": round((merged[j] - merged[i]) / fps, 2)})
        i = j + 1
    return {"jolt_frames": merged, "count": len(merged), "on_a_beat": len(on), "runs": runs_}


def film_checks(video: Path | None, story, fps: float, total: int, music: Music, beat_frames: list[int] = ()) -> dict:
    """Whole-film numbers that need every frame: cuts, holds, empty screens, replayed pictures, all against the music."""
    if not video:
        return {"note": "no --video given: cut-rate, empty-screen and repeat checks skipped"}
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
           "last_look_seconds": round((n - edges[-2]) / fps, 2),
           "still_frame_share": round(still, 3), "mean_motion": round(float(diff.mean()), 2), "cut_frames": merged}
    if story:
        out["per_act"] = [{"id": act["id"], "cuts": sum(1 for c in merged if act["f0"] <= c < act["f1"]),
                           "motion": round(float(diff[max(0, act["f0"]):max(1, act["f1"] - 1)].mean()), 2)} for act in story.get("acts", [])]
    mu = (lambda f0, f1: music.span(f0, f1)) if music.ok else (lambda f0, f1: {})
    # empty screens: almost the whole frame is one flat tone, held half a second or more
    gy, gx = np.gradient(a, axis=(1, 2))
    g = np.hypot(gx, gy)
    flat = (g < 3.0).mean(axis=(1, 2))
    out["empty_screens"] = [{"f0": int(i), "f1": int(j), "seconds": round((j - i) / fps, 2), "flat": round(float(flat[i:j].mean()), 2), **mu(i, j)}
                            for i, j in runs(flat > 0.74, int(fps * 0.5))]  # 0.74: an empty field between letterbox bars still counts
                           
    # low motion: the picture barely changes (a still with a slow push) for 2.5 s or more
    k = 5
    dm = np.convolve(np.pad(diff, (k // 2, k - 1 - k // 2), mode="edge"), np.ones(k) / k, mode="valid")
    out["low_motion"] = [{"f0": int(i), "f1": int(j), "seconds": round((j - i) / fps, 2), "motion": round(float(diff[i:j].mean()), 2), **mu(i, j)}
                         for i, j in runs(dm < 0.9, int(fps * 2.5))]
    out["repeats"] = find_repeats(a, fps)
    out["beat_twitch"] = find_twitch(a, diff, fps, list(beat_frames))
    # still looks: between two hard cuts the picture hardly changes for over a second (a paper doll, a slide, a card)
    out["still_looks"] = [{"f0": int(x), "f1": int(y), "seconds": round((y - x) / fps, 2), "motion": round(float(np.median(diff[x + 1:y - 1])), 2), **mu(x, y)}
                          for x, y in zip(edges, edges[1:]) if (y - x) / fps > 1.0 and y - x > 4 and float(np.median(diff[x + 1:y - 1])) < 0.9]
    out["last_look_share"] = round((n - edges[-2]) / max(1, n), 3)
    if music.ok:  # does the picture move with the music? correlation of motion per second with drive per second
        secs = min(n // int(fps), len(music.curve["drive_by_sec"]))
        if secs >= 8:
            mot = np.array([diff[int(s * fps):int((s + 1) * fps) - 1].mean() for s in range(secs)])
            drv = np.array(music.curve["drive_by_sec"][:secs])
            out["motion_vs_drive_correlation"] = round(float(np.corrcoef(mot, drv)[0, 1]), 2)
            out["motion_by_sec"] = [round(float(v), 2) for v in mot]
    return out


LEGACY_TRIO = ("stardial", "voxelword", "polygontunnel")
PARTS_3D = (*LEGACY_TRIO, "symbolvoxelcloud", "parametricsculpture", "vanearray", "isocubeflip", "voronoishatter",
            "lightcoreastrolabe", "glassglyphrain", "mirrorlighttunnel")
FATHOM_CHAIN = (("dial", r"stardial"), ("voxel word", r"voxelword"), ("tunnel", r"polygontunnel|tunnel"), ("sandwich stand", r"sandwich"),
                ("vacuum", r"vacuum|\bvac\d*\b"), ("flash run", r"flash"), ("slant panels", r"slant"), ("dossier card", r"dossier|radar|\bcard\b"))


def story_checks(story, fps: float, film: Path) -> dict | None:
    """What the storyboard itself admits: replayed 3D parts, the FATHOM shot chain, long cutout shots."""
    if not story:
        return None
    shots = [(sh, json.dumps(sh, ensure_ascii=False).lower()) for act in story.get("acts", []) for sh in act.get("shots", [])]
    reused = []
    for part in PARTS_3D:
        hits = [sh for sh, txt in shots if part in txt]
        for x, y in zip(hits, hits[1:]):
            if y["f0"] - x["f1"] >= 10 * fps:
                reused.append({"part": part, "first": x["id"], "again": y["id"], "seconds_apart": round((y["f0"] - x["f1"]) / fps, 1)})
    said = [sh["id"] for sh, txt in shots if re.search(r"\bagain\b|same [a-z0-9 ]*body|\breplay|再次|回锅|重播", txt)]
    trio = [p_ for p_ in LEGACY_TRIO if any(p_ in txt for _, txt in shots)]
    first = []
    for i, (name, pat) in enumerate(FATHOM_CHAIN):
        at = next((k for k, (_, txt) in enumerate(shots) if re.search(pat, txt)), None)
        if at is not None:
            first.append((at, i, name))
    first.sort()
    best: list[list[str]] = []  # longest run in FATHOM's own order
    for _, i, name in first:
        cand = max((b for b in best if b[-1][0] < i), key=len, default=[])
        best.append([*cand, (i, name)])
    chain = [nm for _, nm in max(best, key=len, default=[])]
    is_demo = film.name == "fathom" and film.parent.name == "demos"
    long_stills = [{"shot": sh["id"], "seconds": round((sh["f1"] - sh["f0"]) / fps, 2)} for sh, txt in shots
                   if not sh.get("tk66_share") and not sh.get("organic_share") and not re.search(r"flash|card|dossier", txt)
                   and any(str(x).lower().endswith(".png") for x in sh.get("assets", []))
                   and not any(str(x).lower().endswith((".mp4", ".webm", ".mov")) for x in sh.get("assets", [])) and (sh["f1"] - sh["f0"]) / fps > 0.8]
    ending = None
    if shots:
        last, ltxt = shots[-1]
        end_f = max(sh["f1"] for sh, _ in shots)
        card = bool(re.search(r"dossier|radar|case sheet|data sheet|spec sheet|\bcard\b|档案|面板|图鉴", ltxt))
        ending = {"shot": last["id"], "declared": story.get("ending"), "reason": story.get("ending_reason"), "is_card": card,
                  "seconds": round((last["f1"] - last["f0"]) / fps, 2), "share_of_film": round((last["f1"] - last["f0"]) / max(1, end_f), 3),
                  "film_seconds": round(end_f / fps, 2)}
    return {"reused_3d_parts": reused, "shots_that_say_again": said, "legacy_trio_used": [] if is_demo else trio,
            "fathom_chain_in_order": [] if is_demo else chain, "fathom_chain_length": 0 if is_demo else len(chain),
            "still_cutout_over_0_8s": long_stills, "ending": ending}


def ratio_gate(story, fps: float, total: int) -> dict | None:
    """Two-track ratio gate + length budget, from storyboard.json.

    track "character" (story / anime PV): organic motion 45-65 %, code highlights 35-55 %.
    track "dossier" (abstract, product, technical): code 50-70 %, and 25-45 % organic motion if figurative.
    Length budget: seconds <= 11 + 4 x clips + 4 x cutouts + 2 x scene plates.
    A shot's organic share is `organic_share` if given (a 2.5D camera move through a painted scene counts), else `tk66_share`.
    """
    if not story:
        return None
    org = frames = 0.0
    clips, cutouts, plates = set(), set(), set()
    for act in story.get("acts", []):
        for sh in act.get("shots", []):
            n = sh["f1"] - sh["f0"]
            role = str(sh.get("role", "")).upper()
            share = sh.get("organic_share", sh.get("tk66_share"))
            if share is None:
                share = 1.0 if role.startswith("TK66") else 0.0
            org += n * share
            frames += n
            for x in sh.get("assets", []):
                x = str(x).lower()
                (clips if x.endswith((".mp4", ".webm", ".mov")) else cutouts if x.endswith(".png") else plates if x.endswith((".jpg", ".jpeg", ".webp")) else set()).add(x)
    frames = max(1.0, frames)
    organic, code = org / frames, 1 - org / frames
    figurative = story.get("figurative", True)
    track = str(story.get("track") or ("character" if figurative else "dossier")).lower()
    if track.startswith("char"):
        want = {"organic": [0.45, 0.65], "code": [0.35, 0.55]}
    else:
        want = {"organic": [0.25, 0.45] if figurative else [0.0, 0.5], "code": [0.5, 0.7] if figurative else [0.5, 1.0]}
    tol = 0.02
    organic_ok = want["organic"][0] - tol <= organic <= want["organic"][1] + tol
    code_ok = want["code"][0] - tol <= code <= want["code"][1] + tol
    seconds = total / fps
    cap = 11 + 4 * len(clips) + 4 * len(cutouts) + 2 * len(plates)
    res = {"track": "character" if track.startswith("char") else "dossier", "organic_share": round(organic, 3), "code_share": round(code, 3),
           "tk66_share": round(organic, 3), "want": want, "organic_ok": organic_ok, "code_ok": code_ok,
           "assets": {"clips": len(clips), "cutouts": len(cutouts), "plates": len(plates)},
           "seconds": round(seconds, 2), "max_seconds_for_these_assets": cap, "length_ok": seconds <= cap + 1}
    res["verdict"] = "PASS" if organic_ok and code_ok and res["length_ok"] else "FAIL"
    return res


def main() -> None:
    global AUD
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film")
    ap.add_argument("--video")
    ap.add_argument("--comp", default="Film")
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--cell", type=int, default=640)
    ap.add_argument("--extra", default="")
    ap.add_argument("--strip", type=int, default=4, help="also lay out every Nth frame of the whole film as strip_*.jpg (0 = off)")
    ap.add_argument("--max", type=int, default=96, help="cap on frames (drops the least important first)")
    ap.add_argument("--out", default="audit", help="output folder inside the film folder (use a new name to keep an earlier audit)")
    ap.add_argument("--beats", help="beats.json to judge the music by (default: <film>/beats.json)")
    a = ap.parse_args()
    AUD = a.out
    film = Path(a.film).resolve()
    (film / AUD).mkdir(parents=True, exist_ok=True)
    story, bible = load(film / "storyboard.json"), load(film / "director-bible.json")
    beats = load(Path(a.beats).resolve() if a.beats else film / "beats.json")
    music = Music(beats)
    fps = float((story or beats or {}).get("fps", 30))
    video = Path(a.video).resolve() if a.video else None
    if video:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(video)], capture_output=True, text=True)
        total = int((r.stdout.strip().split(',')[0]) or 0)
    else:
        total = int((story or beats or {}).get("frames", 0))
    if total <= 0:
        sys.exit("cannot determine the film length (need storyboard.json/beats.json frames, or --video)")
    checks = film_checks(video, story, fps, total, music, [int(b['f']) for b in (beats or {}).get('beats', []) if 'f' in b])
    marks: list[tuple[int, str]] = []
    for i, rp in enumerate(checks.get("repeats", []), 1):
        marks += [((rp["f0"] + rp["f1"]) // 2, f"REPEAT {i}: again"), ((rp["like_f0"] + rp["like_f1"]) // 2, f"REPEAT {i}: first time")]
    for i, es in enumerate(checks.get("empty_screens", []), 1):
        marks.append(((es["f0"] + es["f1"]) // 2, f"EMPTY SCREEN {i} ({es['seconds']}s)"))
    why = pick_frames(story, beats, total, [int(x) for x in a.extra.split(",") if x.strip()], marks)
    if len(why) > a.max:  # keep machine findings, cuts, drops, mids first
        rank = lambda labels: min((0 if "CUT" in l or "DROP" in l or "REPEAT" in l or "EMPTY" in l else 1 if "mid" in l or "shot" in l else 2) for l in labels)
        keep = sorted(sorted(why, key=lambda f: (rank(why[f]), f))[: a.max])
        why = {f: why[f] for f in keep}
    src = grab(film, list(why), video, a.comp, fps)
    palette = (bible or {}).get("palette")
    for old in (film / AUD).glob("contact_*.jpg"):
        old.unlink()
    files, rows = sheets(film, src, why, fps, a.cols, a.cell, palette, music)
    strip_files = strips(film, video, a.strip, music)
    gate = ratio_gate(story, fps, total)
    sc = story_checks(story, fps, film)

    red, flags = [], []
    R = lambda frame, text: red.append({"frame": int(frame), "flag": "RED " + text})
    true_vac = {f for v in (music.curve["true_vacuums"] if music.ok else (beats or {}).get("vacuums", [])) for f in range(v["f0"], v["f1"])}
    for r in rows:
        hot = r.get("music_drive", 0) >= HIGH
        if hot and r["flat"] > 0.85 and r["detail"] < 0.06 and not any("DROP" in w or "CUT" in w for w in r["why"]):
            R(r["frame"], f"near-empty frame while the music drives (drive {r['music_drive']}, {r['music_section']}): picture cut against the music")
        if r["frame"] in true_vac:
            continue
        if r["flat"] > 0.8 and r["detail"] < 0.03 and not any("DROP" in w or "CUT" in w for w in r["why"]):
            flags.append({"frame": r["frame"], "flag": "near-empty frame (flat > 0.80, detail < 0.03) outside a true vacuum: PPT risk"})
        if r["contrast"] < 0.25:
            flags.append({"frame": r["frame"], "flag": "low contrast (< 0.25): muddy"})
    holds = checks.get("empty_screens", [])
    body = [h for h in holds if h["f1"] < total - int(fps * 0.5)]  # an empty tail is a fade-out, not a vacuum
    for h in body:
        where = f"f{h['f0']}-{h['f1']} ({h['seconds']} s)"
        if h.get("drive", 0) >= HIGH:
            R(h["f0"], f"empty screen {where} on high-energy music (drive {h['drive']}, {h['section']}): a vacuum is allowed only where the music itself stops")
        elif music.ok and h.get("section") != "true_vacuum" and h.get("drive", 0) >= 0.45:
            R(h["f0"], f"empty screen {where} but the music is not in a true vacuum (drive {h['drive']}, {h['section']})")
        if h["seconds"] > 1.5:
            R(h["f0"], f"empty screen {where} longer than 1.5 s")
    if len(body) >= 2:
        R(body[1]["f0"], f"{len(body)} empty-screen holds ({', '.join('f%d' % h['f0'] for h in body)}): a film has at most one vacuum")
    for lm in checks.get("low_motion", []):
        ending = lm["f1"] >= total - 2
        if ending and lm["seconds"] > 3.5:
            R(lm["f0"], f"end hold {lm['seconds']} s (> 3.5 s)")
        elif not ending and lm.get("drive", 0) >= HIGH:
            R(lm["f0"], f"picture nearly frozen f{lm['f0']}-{lm['f1']} ({lm['seconds']} s) on high-energy music (drive {lm['drive']})")
        elif not ending:
            flags.append({"frame": lm["f0"], "flag": f"picture nearly still for {lm['seconds']} s (f{lm['f0']}-{lm['f1']}): a still held > 2.5 s needs real motion"})
    tw = checks.get("beat_twitch") or {}
    for run in tw.get("runs", []):
        R(run["f0"], f"F13 candidate: a nearly still picture jolts in place {run['jolts']} times in a row (f{run['f0']}-{run['f1']}, {run['seconds']} s): periodic beat twitch")
    if tw.get("count", 0) >= 2 and not tw.get("runs"):
        flags.append({"frame": tw["jolt_frames"][0], "flag": f"{tw['count']} in-place jolts on held pictures (frames {tw['jolt_frames'][:12]}; {tw.get('on_a_beat', 0)} on a beat): more than one or two is a twitch (F13)"})
    for sl in checks.get("still_looks", []):
        if sl["f1"] >= total - 2:
            continue
        (R if sl.get("drive", 0) >= HIGH else (lambda f, t: flags.append({"frame": int(f), "flag": t})))(sl["f0"], f"F14 candidate: one look f{sl['f0']}-{sl['f1']} barely moves for {sl['seconds']} s (motion {sl['motion']}, drive {sl.get('drive', '?')}): a still held over 1 s reads as a slide")
    if checks.get("last_look_share", 0) > 0.15 and total / fps < 30 and isinstance(checks.get("last_look_seconds"), float) and checks["last_look_seconds"] > 2.0:
        flags.append({"frame": total - int(checks["last_look_seconds"] * fps), "flag": f"the last look takes {round(checks['last_look_share'] * 100)}% of a {round(total / fps, 1)} s film: if it is a data card, check F15"})
    for rp in checks.get("repeats", []):
        R(rp["f0"], f"picture replayed: f{rp['f0']}-{rp['f1']} ({rp['seconds']} s) looks like f{rp['like_f0']}-{rp['like_f1']} shown {rp['first_shown_seconds_earlier']} s earlier (similarity {rp['similarity']})")
    c = checks.get("motion_vs_drive_correlation")
    if c is not None and c < 0.15:
        flags.append({"frame": 0, "flag": f"motion does not follow the music (correlation of motion and drive per second = {c})"})
    if isinstance(checks.get("longest_look_seconds"), float) and checks["longest_look_seconds"] > 4.0:
        flags.append({"frame": checks["longest_look_from_frame"], "flag": f"one look held {checks['longest_look_seconds']}s (> 4 s)"})
    if sc:
        for x in sc["reused_3d_parts"]:
            R(0, f"storyboard replays a 3D part: {x['part']} in shot {x['first']} and again in {x['again']} ({x['seconds_apart']} s apart)")
        if sc["fathom_chain_length"] >= 6:
            R(0, f"shot chain copies the FATHOM demo in order: {' > '.join(sc['fathom_chain_in_order'])}")
        if len(sc["legacy_trio_used"]) > 1:
            R(0, f"uses {len(sc['legacy_trio_used'])} of the flat legacy 3D trio ({', '.join(sc['legacy_trio_used'])}): at most one per film")
        for x in sc["still_cutout_over_0_8s"]:
            R(0, f"F14 candidate: shot {x['shot']} shows a still cutout with no footage for {x['seconds']} s (> 0.8 s): a paper doll unless the figure really moves")
        e = sc.get("ending")
        if e and e["is_card"]:
            if not e["reason"]:
                R(0, f"F15 candidate: the film ends on a data card (shot {e['shot']}, {e['seconds']} s) and the storyboard gives no `ending_reason`: a card is optional and needs one")
            if e["share_of_film"] > 0.15:
                R(0, f"F15 candidate: the end card takes {round(e['share_of_film'] * 100)}% of a {e['film_seconds']} s film (> 15%)")
    if gate and gate["verdict"] == "FAIL":
        if not gate["length_ok"]:
            R(0, f"too long for its assets: {gate['seconds']} s with {gate['assets']} allows {gate['max_seconds_for_these_assets']} s")
        if not (gate["organic_ok"] and gate["code_ok"]):
            R(0, f"ratio gate ({gate['track']} track): organic {gate['organic_share']}, code {gate['code_share']}, wanted {gate['want']}")
    flags = red + flags
    audit = {"film": str(film), "fps": fps, "frames_total": total, "sheets": files, "strips": strip_files, "frames": rows, "checks": checks,
             "music": ({k: music.curve[k] for k in ("energy_by_sec", "drive_by_sec", "section_by_sec", "segments", "true_vacuums", "high")} if music.ok else None),
             "story": sc, "ratio_gate": gate, "auto_flags": flags}
    (film / AUD / "audit.json").write_text(json.dumps(audit, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({"sheets": [str(film / AUD / f) for f in files + strip_files], "frames": len(rows), "auto_flags": len(flags), "red_flags": [f["flag"] for f in red],
                      "ratio_gate": gate and gate["verdict"], "checks": {k: v for k, v in checks.items() if k not in ("cut_frames", "per_act", "motion_by_sec")}}, ensure_ascii=False))


if __name__ == "__main__":
    main()
