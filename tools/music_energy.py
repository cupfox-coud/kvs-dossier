"""music_energy.py : what the music is doing at every second, derived from a beats.json sheet.

Used by beat_analyzer.py (writes the result into beats.json) and by frame_inspector.py (prints it under
every audit frame and raises the picture-against-music alarms). numpy only; no audio is read here, so an
older beats.json without these fields can still be judged.

Two curves, both 0..1:
  energy  loudness (RMS, normalised to the track's 98th percentile)
  drive   how hard the music pushes = max(loudness, 0.85 * drum-hit density). A build with the bass cut
          and a snare roll is quiet by loudness and still drives; holding an empty screen on it cuts
          against the music. Only a hole in BOTH curves is a true vacuum.
Labels: intro | verse | build | true_vacuum | drop | bridge | outro.
"""
from __future__ import annotations

import numpy as np

HIGH = 0.65  # drive at or above this = high-energy music: no empty screen, no frozen picture
LABELS = ("intro", "verse", "build", "true_vacuum", "drop", "bridge", "outro")


def music_curve(sheet: dict) -> dict:
    hop = float(sheet["energy"]["hop"])
    e = np.asarray(sheet["energy"]["values"], np.float32)
    n = len(e)
    fps = float(sheet.get("fps", 30))
    dur = float(sheet.get("duration", n * hop))
    period = 60.0 / float(sheet.get("bpm", 120))
    bar = period * 4
    t = np.arange(n) * hop

    def smooth(x: np.ndarray, seconds: float) -> np.ndarray:
        k = max(1, int(round(seconds / hop)))
        return np.convolve(np.pad(x, (k // 2, k - 1 - k // 2), mode="edge"), np.ones(k) / k, mode="valid")

    # drum-hit density: summed onset strength in a 1 s window, against the busy passages of this track
    hits = np.zeros(n, np.float32)
    for o in sheet.get("onsets", []):
        i = int(o["t"] / hop)
        if 0 <= i < n:
            hits[i] += float(o["strength"])
    dens = smooth(hits, 1.0) * (1.0 / hop)  # strength per second
    busy = float(np.percentile(dens[dens > 0], 85)) if (dens > 0).any() else 1.0
    act = np.clip(dens / (busy + 1e-9), 0, 1)
    drive = np.maximum(e, 0.85 * act)
    es = smooth(e, 1.0)
    loud = float(np.percentile(e, 90)) or 1.0

    def local(i: int) -> float:  # level of the four bars before this moment
        a, b = int(max(0, (t[i] - bar * 4) / hop)), int(max(0, (t[i] - bar * 0.25) / hop))
        return float(e[a:b].mean()) if b > a else float(e[i])

    lab = np.array(["verse"] * n, dtype=object)
    loc = np.array([local(i) for i in range(n)], np.float32)
    lab[(es < 0.7 * loc) & (loc > 0.25)] = "bridge"
    # intro: the opening while it stays under half of the loud level (at most the first 40 % of the track)
    i = 0
    while i < n and es[i] < 0.5 * loud and t[i] < dur * 0.4:
        i += 1
    if t[min(i, n - 1)] >= 1.5:
        lab[:i] = "intro"
    # outro: the tail that never comes back up
    j = n
    while j > 0 and es[j - 1] < 0.6 * loud:
        j -= 1
    drops = sorted(float(d["t"]) for d in sheet.get("drops", []))
    out_from = j if dur - t[min(j, n - 1)] >= 1.5 and (not drops or t[min(j, n - 1)] > drops[-1] + bar) else n
    lab[out_from:] = "outro"
    # build: the two bars that lead into a drop; drop: from the drop until the level falls away
    for d in drops:
        a, b = int(max(0, (d - bar * 2) / hop)), int(d / hop)
        lab[a:b] = "build"
    for k, d in enumerate(drops):
        a = int(d / hop)
        level = float(e[a:a + max(1, int(bar / hop))].mean())
        end = int((drops[k + 1] if k + 1 < len(drops) else dur) / hop)
        b = a
        while b < min(end, n) and (es[b] >= 0.7 * level or t[b] - d < period):
            b += 1
        keep = lab[a:b] != "outro"
        lab[a:b][keep] = "drop"
    # true vacuum: loudness under half of the level before it AND the drums gone
    vac = (e < 0.5 * loc) & (drive < 0.45) & (loc > 0.3)
    lab[vac] = "true_vacuum"
    lab[out_from:] = "outro"  # the fade at the end is the outro, not a hole

    secs = int(np.ceil(dur))
    by_sec, d_sec, l_sec = [], [], []
    for s in range(secs):
        a, b = int(s / hop), min(n, int((s + 1) / hop))
        if b <= a:
            a, b = max(0, n - 1), n
        by_sec.append(round(float(e[a:b].mean()), 3))
        d_sec.append(round(float(drive[a:b].mean()), 3))
        vals, cnt = np.unique(lab[a:b], return_counts=True)
        l_sec.append(str(vals[int(np.argmax(cnt))]))
    segments = []
    a = 0
    for i in range(1, n + 1):
        if i == n or lab[i] != lab[a]:
            segments.append({"label": str(lab[a]), "t0": round(float(t[a]), 2), "t1": round(float(min(dur, i * hop)), 2),
                             "f0": int(round(t[a] * fps)), "f1": int(round(min(dur, i * hop) * fps)),
                             "energy": round(float(e[a:i].mean()), 3), "drive": round(float(drive[a:i].mean()), 3)})
            a = i
    # runs shorter than half a beat are noise: give them to the run before
    merged: list[dict] = []
    for s in segments:
        if merged and (s["t1"] - s["t0"] < period * 0.5 or merged[-1]["label"] == s["label"]):
            merged[-1]["t1"], merged[-1]["f1"] = s["t1"], s["f1"]
        else:
            merged.append(dict(s))
    return {
        "hop": hop,
        "drive": [round(float(v), 3) for v in drive],
        "labels": [str(v) for v in lab],
        "energy_by_sec": by_sec,
        "drive_by_sec": d_sec,
        "section_by_sec": l_sec,
        "segments": merged,
        "true_vacuums": [s for s in merged if s["label"] == "true_vacuum"],
        "high": HIGH,
    }


class Music:
    """Look-up by frame for the tools."""

    def __init__(self, sheet: dict | None):
        self.ok = bool(sheet and sheet.get("energy", {}).get("values"))
        if not self.ok:
            return
        self.fps = float(sheet.get("fps", 30))
        self.curve = music_curve(sheet)
        self.e = np.asarray(sheet["energy"]["values"], np.float32)
        self.d = np.asarray(self.curve["drive"], np.float32)
        self.hop = self.curve["hop"]

    def at(self, frame: int) -> dict:
        i = int(min(len(self.e) - 1, max(0, frame / self.fps / self.hop)))
        return {"energy": round(float(self.e[i]), 2), "drive": round(float(self.d[i]), 2), "section": self.curve["labels"][i]}

    def span(self, f0: int, f1: int) -> dict:
        a = int(min(len(self.e) - 1, max(0, f0 / self.fps / self.hop)))
        b = int(min(len(self.e), max(a + 1, f1 / self.fps / self.hop)))
        labs = self.curve["labels"][a:b]
        return {"energy": round(float(self.e[a:b].mean()), 2), "drive": round(float(self.d[a:b].mean()), 2),
                "section": max(set(labs), key=labs.count)}
