#!/usr/bin/env python3
"""beat_analyzer.py : any BGM -> beats.json (BPM, beats, bars, drum hits, true vacuums, drops, sections, energy per second).

    uv run --project tools python tools/beat_analyzer.py <audio> -o <film>/beats.json [--fps 30]
        [--bpm 120]          force the tempo (otherwise detected)
        [--start 0 --dur 40] analyse a slice (seconds); frames are counted from the slice start
        [--storyboard <film>/storyboard.skeleton.json]   also write a bar-aligned act skeleton
        [--plot <film>/audit/beats.png]                  energy curve with every mark drawn on it

Every time value is also given as a composition frame `f` at --fps, so code never converts.
Music energy (see music_energy.py): `energy_by_sec` (loudness 0..1), `drive_by_sec` (loudness or drum density,
whichever is higher), `section_by_sec` and `segments` with the labels intro / verse / build / true_vacuum / drop /
bridge / outro. `vacuums` lists TRUE vacuums only: loudness under half of the level before it and the drums gone.
A build with the bass cut and a roll is not a vacuum. The picture's density follows `drive`.
The film reads this file through <BeatProvider>/useBeat(); all cuts must sit on these frames.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

from music_energy import music_curve

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")

LATENCY = 0.022  # seconds; measured against bgm_synth.py tracks whose grid is known exactly


def analyse(path: str, fps: int, bpm: float | None, start: float, dur: float | None) -> dict:
    import librosa

    y, sr = librosa.load(path, sr=22050, mono=True, offset=start, duration=dur)
    if y.size < sr:
        sys.exit("audio shorter than 1 s")
    duration = float(len(y) / sr)
    hop = 256
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    times = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop)

    def flux(lo: float, hi: float) -> np.ndarray:
        band = S[(freqs >= lo) & (freqs < hi)]
        m = np.log1p(40 * band)
        d = np.maximum(0, np.diff(m, axis=1, prepend=m[:, :1])).sum(axis=0)
        return d / (d.max() + 1e-9)

    low, mid, high = flux(20, 160), flux(160, 3000), flux(3000, 11000)
    oenv = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)

    # ---- tempo + beat grid ----
    if bpm:
        tempo = float(bpm)
        _, beat_frames = librosa.beat.beat_track(onset_envelope=oenv, sr=sr, hop_length=hop, bpm=tempo, tightness=400)
    else:
        tempo_arr, beat_frames = librosa.beat.beat_track(onset_envelope=oenv, sr=sr, hop_length=hop, tightness=200)
        tempo = float(np.atleast_1d(tempo_arr)[0])
        # fold into the 80-170 range: concept PVs are cut on that grid
        while tempo < 80:
            tempo *= 2
        while tempo > 170:
            tempo /= 2
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop)
    # Regularise: fit a constant-tempo grid to the tracked beats (stable cutting grid; a tracker's
    # jitter of +-1 frame reads as sloppy editing). Phase = median residual.
    period = 60.0 / tempo
    if len(beat_times) >= 8:
        diffs = np.diff(beat_times)
        good = diffs[(diffs > period * 0.8) & (diffs < period * 1.2)]
        if len(good) >= 4 and not bpm:
            period = float(np.median(good))
            # refine by least squares over beat index
            idx = np.round((beat_times - beat_times[0]) / period)
            A = np.vstack([idx, np.ones_like(idx)]).T
            period, _ = np.linalg.lstsq(A, beat_times, rcond=None)[0]
            period = float(period)
            tempo = 60.0 / period
        phase = float(np.median((beat_times - beat_times[0]) - np.round((beat_times - beat_times[0]) / period) * period) + beat_times[0])
        phase = phase % period
    else:
        phase = float(beat_times[0] % period) if len(beat_times) else 0.0
    # spectral-flux peaks trail the true attack by about one analysis hop plus smoothing
    phase = (phase - LATENCY) % period
    grid = np.arange(phase, duration, period)

    def at(env: np.ndarray, t: float, win: float = 0.04) -> float:
        m = (times >= t - win) & (times <= t + win)
        return float(env[m].max()) if m.any() else 0.0

    # ---- downbeat: the beat-of-bar whose positions carry the most low-band energy ----
    kick_at = np.array([at(low, t) for t in grid])
    all_at = np.array([at(oenv / (oenv.max() + 1e-9), t) for t in grid])
    scores = [kick_at[o::4].mean() * 0.7 + all_at[o::4].mean() * 0.3 if len(kick_at[o::4]) else 0 for o in range(4)]
    down = int(np.argmax(scores))

    beats, bars = [], []
    for i, t in enumerate(grid):
        pos = (i - down) % 4
        bar = (i - down) // 4
        beats.append({"t": round(float(t), 4), "f": int(round(t * fps)), "bar": int(bar), "beat": int(pos), "strength": round(float(max(kick_at[i], all_at[i])), 3)})
        if pos == 0:
            bars.append({"t": round(float(t), 4), "f": int(round(t * fps)), "index": int(bar)})

    # ---- drum hits per band ----
    onsets = []
    for name, env, delta in (("low", low, 0.12), ("mid", mid, 0.14), ("high", high, 0.16)):
        pk = librosa.util.peak_pick(env, pre_max=4, post_max=4, pre_avg=12, post_avg=12, delta=delta, wait=6)
        for p in pk:
            onsets.append({"t": round(float(times[p]), 4), "f": int(round(times[p] * fps)), "strength": round(float(env[p]), 3), "band": name})
    onsets.sort(key=lambda o: o["t"])

    # ---- loudness curve ----
    e_hop = 0.1
    rms = librosa.feature.rms(y=y, frame_length=4096, hop_length=hop)[0]
    rms_t = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)
    et = np.arange(0, duration, e_hop)
    energy = np.interp(et, rms_t, rms)
    k = max(1, int(0.3 / e_hop))
    energy = np.convolve(energy, np.ones(k) / k, mode="same")
    energy = energy / (np.percentile(energy, 98) + 1e-9)
    energy = np.clip(energy, 0, 1)

    def mean_e(t0: float, t1: float) -> float:
        m = (et >= t0) & (et < t1)
        return float(energy[m].mean()) if m.any() else 0.0

    # ---- vacuums: stretches where loudness falls well under the running level (>= half a beat) ----
    med = float(np.median(energy[energy > 0.05])) if (energy > 0.05).any() else 0.5
    quiet = energy < max(0.12, med * 0.42)
    vacuums = []
    i = 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]:
                j += 1
            t0, t1 = float(et[i]), float(et[min(j, len(et) - 1)])
            # a vacuum is a hole in something loud: the bar before it must be clearly above the quiet level
            loud_before = mean_e(max(0, t0 - period * 4), t0 - period * 0.25) > max(0.3, med * 0.75)
            if t1 - t0 >= period * 0.5 and t0 > period * 2 and t1 < duration - period and loud_before:
                vacuums.append({"t0": round(t0, 3), "t1": round(t1, 3), "f0": int(round(t0 * fps)), "f1": int(round(t1 * fps))})
            i = j
        else:
            i += 1

    # ---- drops: a bar line where the next bar is much louder than the bar before it ----
    bar_len = period * 4
    cands = []
    for b in bars:
        t = b["t"]
        if t < bar_len or t > duration - bar_len * 0.5:
            continue
        before = mean_e(t - bar_len, t)
        tail = mean_e(t - period, t)  # the beat right before: a vacuum makes this small
        after = mean_e(t, t + bar_len)
        lowk = float(np.mean([at(low, t + n * period) for n in range(4)]))
        jump = after / (min(before, tail * 1.5 + 0.02) + 0.05)
        if jump > 1.45 and after > 0.45:
            cands.append({"t": t, "f": b["f"], "strength": round(float(min(3.0, jump) / 3.0 + lowk * 0.3), 3)})
    drops = []
    for c in sorted(cands, key=lambda c: -c["strength"]):
        if all(abs(c["t"] - d["t"]) > bar_len * 3.5 for d in drops):
            drops.append(c)
    drops.sort(key=lambda d: d["t"])
    drops = [{"t": round(d["t"], 4), "f": d["f"], "strength": d["strength"]} for d in drops]

    # ---- sections: split at vacuums and drops, then merge to 3-6 blocks snapped to bars ----
    cuts = {0.0, duration}
    for v in vacuums:
        if v["t1"] - v["t0"] >= period * 1.5:
            cuts.add(v["t0"])
    for d in drops:
        cuts.add(d["t"])
    bar_t = [b["t"] for b in bars]
    if len(cuts) < 5 and len(bar_t) > 8:  # no clear structure: fall back to energy-novelty on bars
        be = np.array([mean_e(t, t + bar_len) for t in bar_t])
        nov = np.abs(np.diff(be, prepend=be[0]))
        for i in np.argsort(-nov)[:4]:
            if nov[i] > 0.12:
                cuts.add(float(bar_t[i]))
    edges = sorted(cuts)
    merged = [edges[0]]
    for e in edges[1:]:
        if e - merged[-1] >= period * 1.5 or e == duration:
            merged.append(e)
    if len(merged) > 2 and merged[-1] - merged[-2] < period * 1.5:
        merged.pop(-2)
    sections = []
    top = max((d["strength"] for d in drops), default=0)
    for i in range(len(merged) - 1):
        t0, t1 = merged[i], merged[i + 1]
        e = mean_e(t0, t1)
        is_vac = any(abs(v["t0"] - t0) < 0.2 for v in vacuums) and e < med * 0.6
        hit = next((d for d in drops if abs(d["t"] - t0) < 0.2), None)
        last = i == len(merged) - 2
        if is_vac:
            label = "vacuum"
        elif hit and hit["strength"] >= top - 1e-6:
            label = "drop"
        elif hit:
            label = "lift"
        elif i == 0:
            label = "intro"
        elif last and e < med:
            label = "landing"
        else:
            label = "build"
        sections.append({"name": f"{i + 1:02d}-{label}", "t0": round(t0, 3), "t1": round(t1, 3), "f0": int(round(t0 * fps)), "f1": int(round(t1 * fps)), "energy": round(e, 3)})
    # a long drop section that ends much quieter than it starts gets its tail split off as the landing
    if sections and "drop" in sections[-1]["name"]:
        sct = sections[-1]
        tail = [b["t"] for b in bars if sct["t0"] + bar_len * 2 <= b["t"] < sct["t1"] - bar_len * 0.9
                and mean_e(b["t"], min(sct["t1"], b["t"] + bar_len * 2)) < mean_e(b["t"] - bar_len * 2, b["t"]) * 0.8]
        if tail:
            t = tail[0]
            sections[-1] = {**sct, "t1": round(t, 3), "f1": int(round(t * fps)), "energy": round(mean_e(sct["t0"], t), 3)}
            sections.append({"name": f"{len(sections) + 1:02d}-landing", "t0": round(t, 3), "t1": sct["t1"], "f0": int(round(t * fps)), "f1": sct["f1"], "energy": round(mean_e(t, sct["t1"]), 3)})

    sheet = {
        "version": 2,
        "source": Path(path).name,
        "offset": start,
        "duration": round(duration, 4),
        "fps": fps,
        "frames": int(round(duration * fps)),
        "bpm": round(tempo, 3),
        "framesPerBeat": round(period * fps, 4),
        "beats": beats,
        "bars": bars,
        "onsets": onsets,
        "energy": {"hop": e_hop, "values": [round(float(v), 3) for v in energy]},
        "vacuums": vacuums,
        "drops": drops,
        "sections": sections,
    }
    curve = music_curve(sheet)
    drive = np.asarray(curve["drive"])
    # a vacuum is a hole in loudness AND in the drums: a quiet build that still drives is not one
    sheet["vacuums"] = [v for v in vacuums if float(drive[int(v["t0"] / e_hop):max(int(v["t0"] / e_hop) + 1, int(v["t1"] / e_hop))].mean()) < 0.45]
    for k in ("energy_by_sec", "drive_by_sec", "section_by_sec", "segments"):
        sheet[k] = curve[k]
    return sheet


def storyboard_skeleton(sheet: dict) -> dict:
    """Bar-aligned act skeleton. The director fills subject, roles and arsenal parts; frames are fixed."""
    arc = {"intro": "ACT I  hook: code-native sculpture / symbol field, low density, one accent hit",
           "build": "build: hero shots and the most alive clip slices, cut rate rising with the drive curve",
           "vacuum": "TRUE VACUUM (the only one in the film, <= 1.5 s): one held image, letterbox closing. No new elements",
           "drop": "ACT III drop: impact frames, 5-9 multi-style flash cuts, lens transitions, densest motion",
           "lift": "lift: first full-energy passage; sandwich hero shots and clip slices, densest motion so far",
           "landing": "ACT V  landing: high-density dossier card / title lockup, held 3 s+ with micro-drift"}
    acts = []
    for s in sheet["sections"]:
        kind = s["name"].split("-", 1)[1]
        bars = [b for b in sheet["bars"] if s["f0"] <= b["f"] < s["f1"]]
        acts.append({
            "id": s["name"], "f0": s["f0"], "f1": s["f1"], "seconds": round((s["f1"] - s["f0"]) / sheet["fps"], 2),
            "energy": s["energy"], "bars": [b["index"] for b in bars], "intent": arc.get(kind, arc["build"]),
            "shots": [{"id": f"{s['name']}-s1", "f0": s["f0"], "f1": s["f1"], "role": "TODO CODE_NATIVE | SANDWICH | TK66_CLIP | FLASH | CARD",
                       "assets": [], "arsenal": [], "cut_on": "bar", "notes": "TODO"}],
        })
    return {"version": 1, "fps": sheet["fps"], "frames": sheet["frames"], "bpm": sheet["bpm"],
            "track": "TODO character | dossier",
            "ending": "TODO action_title | afterglow | cutoff | dossier_card (knowledge/01 section 7; dossier_card also needs ending_reason)",
            "ratio_gate": {"character": {"organic_motion": [0.45, 0.65], "code_highlights": [0.35, 0.55]}, "dossier": {"code": [0.5, 0.7], "tk66": [0.25, 0.45]},
                           "max_seconds": "11 + 4 x clips + 4 x cutouts (+2 per independent scene plate)"},
            "music": {"energy_by_sec": sheet.get("energy_by_sec"), "drive_by_sec": sheet.get("drive_by_sec"), "section_by_sec": sheet.get("section_by_sec")},
            "acts": acts}


def plot(sheet: dict, out: str) -> None:
    from PIL import Image, ImageDraw

    W, H = 1800, 420
    im = Image.new("RGB", (W, H), "#15171c")
    d = ImageDraw.Draw(im)
    dur = sheet["duration"]
    x = lambda t: int(t / dur * (W - 40)) + 20
    for s in sheet["sections"]:
        d.rectangle([x(s["t0"]), 20, x(s["t1"]) - 2, 44], fill="#2b3040")
        d.text((x(s["t0"]) + 4, 24), s["name"], fill="#cfd3dc")
    for v in sheet["vacuums"]:
        d.rectangle([x(v["t0"]), 50, x(v["t1"]), H - 30], fill="#1d2a3a")
    e = sheet["energy"]["values"]
    pts = [(x(i * sheet["energy"]["hop"]), H - 40 - int(v * (H - 110))) for i, v in enumerate(e)]
    d.line(pts, fill="#7fd1ff", width=2)
    dv = music_curve(sheet)
    d.line([(x(i * dv["hop"]), H - 40 - int(v * (H - 110))) for i, v in enumerate(dv["drive"])], fill="#ffb347", width=1)  # drive
    for s in dv["segments"]:
        d.text((x(s["t0"]) + 2, 62), s["label"], fill="#ffb347")
    for b in sheet["beats"]:
        d.line([x(b["t"]), H - 30, x(b["t"]), H - (10 if b["beat"] == 0 else 22)], fill="#ffffff" if b["beat"] == 0 else "#6b7280", width=2 if b["beat"] == 0 else 1)
    for o in sheet["onsets"]:
        yy = {"low": H - 60, "mid": H - 75, "high": H - 90}[o["band"]]
        d.ellipse([x(o["t"]) - 2, yy - 2, x(o["t"]) + 2, yy + 2], fill={"low": "#ff5a5a", "mid": "#ffd166", "high": "#9be564"}[o["band"]])
    for dr in sheet["drops"]:
        d.line([x(dr["t"]), 50, x(dr["t"]), H - 30], fill="#ff2d55", width=4)
        d.text((x(dr["t"]) + 6, 54), f"DROP f{dr['f']}", fill="#ff2d55")
    d.text((20, 2), f"{sheet['source']}  {sheet['bpm']} BPM  {dur:.2f}s  {len(sheet['beats'])} beats  {len(sheet['bars'])} bars", fill="#ffffff")
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    im.save(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("audio")
    ap.add_argument("-o", "--out", required=True)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--bpm", type=float)
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--dur", type=float)
    ap.add_argument("--storyboard")
    ap.add_argument("--plot")
    a = ap.parse_args()
    sheet = analyse(a.audio, a.fps, a.bpm, a.start, a.dur)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(sheet, ensure_ascii=False, indent=1), encoding="utf-8")
    if a.storyboard:
        Path(a.storyboard).write_text(json.dumps(storyboard_skeleton(sheet), ensure_ascii=False, indent=1), encoding="utf-8")
    if a.plot:
        plot(sheet, a.plot)
    print(json.dumps({"out": a.out, "bpm": sheet["bpm"], "beats": len(sheet["beats"]), "bars": len(sheet["bars"]),
                      "onsets": len(sheet["onsets"]), "vacuums": sheet["vacuums"], "drops": sheet["drops"],
                      "sections": [(s["name"], s["f0"], s["f1"], s["energy"]) for s in sheet["sections"]]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
