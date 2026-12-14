#!/usr/bin/env python3
"""bgm_synth.py : procedural temp track for when the user supplies no BGM.

    uv run --project tools python tools/bgm_synth.py <out.wav> [--bpm 120] [--bars 16] [--key 45] [--seed 7]
            [--drop-bar 8] [--vacuum-beats 2] [--mood dark|bright]

Structure (bars): intro -> build (riser) -> VACUUM (silence, last beats before the drop) -> DROP -> landing.
It is a placeholder with a real beat grid, vacuum and drop, so the cut can be built and reviewed.
Replace it with licensed music for delivery and rerun beat_analyzer.py.
"""
from __future__ import annotations

import argparse

import numpy as np
import soundfile as sf

import sys

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")

SR = 44100


def env(n, a=0.002, d=0.2, curve=4.0):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * curve / max(d, 1e-3))


def lp(x, cutoff):
    a = np.exp(-2 * np.pi * np.clip(cutoff, 20, SR / 2.2) / SR)
    y = np.empty_like(x)
    z = 0.0
    if np.isscalar(a):
        for i in range(len(x)):
            z = (1 - a) * x[i] + a * z
            y[i] = z
    else:
        for i in range(len(x)):
            z = (1 - a[i]) * x[i] + a[i] * z
            y[i] = z
    return y


def hp(x, cutoff):
    return x - lp(x, cutoff)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def saw(f, n, det=0.0, phase=0.0):
    t = np.arange(n) / SR
    return 2 * ((f * (1 + det) * t + phase) % 1) - 1


def kick(n=int(SR * 0.42)):
    t = np.arange(n) / SR
    f = 46 + 130 * np.exp(-t * 34)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = np.exp(-t * 900) * 0.5
    return np.tanh((x + click) * 1.8)


def snare(rng, n=int(SR * 0.26)):
    t = np.arange(n) / SR
    noise = hp(rng.standard_normal(n), 1800) * np.exp(-t * 20)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)
    return np.tanh(noise * 0.9 + tone * 0.7)


def hat(rng, n=int(SR * 0.07), decay=70):
    t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7000) * np.exp(-t * decay)


def place(buf, x, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= buf.shape[0]:
        return
    j = min(buf.shape[0], i + len(x))
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:j, 0] += x[: j - i] * gain * l
    buf[i:j, 1] += x[: j - i] * gain * r


def reverb(x, rng, secs=1.8, mix=0.22):
    n = int(SR * secs)
    ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 4.2)[:, None]
    ir[:, 0], ir[:, 1] = lp(ir[:, 0], 5000), lp(ir[:, 1], 5000)
    out = np.zeros_like(x)
    N = 1 << int(np.ceil(np.log2(len(x) + n)))
    for c in range(2):
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c], N) * np.fft.rfft(ir[:, c], N), N)[: len(x)]
    out /= np.abs(out).max() + 1e-9
    return x * (1 - mix * 0.3) + out * mix * np.abs(x).max()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("out")
    ap.add_argument("--bpm", type=float, default=120)
    ap.add_argument("--bars", type=int, default=16)
    ap.add_argument("--key", type=int, default=45, help="MIDI root (45 = A2)")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--drop-bar", type=int, default=8, help="0-based bar index where the drop lands")
    ap.add_argument("--vacuum-beats", type=float, default=2)
    ap.add_argument("--mood", choices=("dark", "bright"), default="dark")
    a = ap.parse_args()
    rng = np.random.default_rng(a.seed)
    beat = 60 / a.bpm
    bar = beat * 4
    total = a.bars * bar + 1.5
    N = int(total * SR)
    drums, music, fx = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2))
    drop = a.drop_bar * bar
    vac0 = drop - a.vacuum_beats * beat
    land = (a.bars - 2) * bar  # last two bars: landing
    scale = [0, 3, 5, 7, 10] if a.mood == "dark" else [0, 2, 4, 7, 9]
    prog_ = [0, -4, -2, -5] if a.mood == "dark" else [0, 5, -3, 7]
    K, S = kick(), snare(rng)

    for b in range(a.bars):
        t0 = b * bar
        root = a.key + prog_[b % 4]
        phase = "intro" if b < a.drop_bar // 2 else "build" if b < a.drop_bar else "drop" if t0 < land else "land"
        # ---- drums ----
        for s in range(16):
            t = t0 + s * beat / 4
            if vac0 <= t < drop:
                continue
            if phase in ("build", "drop") and s % 4 == 0:
                place(drums, K, t, 1.0 if phase == "drop" else 0.8)
            if phase == "drop" and s in (4, 12):
                place(drums, S, t, 0.75)
            if phase == "build" and b == a.drop_bar - 1 and s % (2 if s < 8 else 1) == 0:  # snare roll into the vacuum
                place(drums, S, t, 0.25 + 0.4 * s / 16)
            if phase == "drop" and s % 2 == 0:
                place(drums, hat(rng), t, 0.22 if s % 4 else 0.12, pan=0.3 if s % 4 else -0.3)
            if phase == "drop" and s % 4 == 2:
                place(drums, hat(rng, int(SR * 0.2), 18), t, 0.2, pan=-0.2)
            if phase in ("intro", "build") and s % 4 == 2:
                place(drums, hat(rng), t, 0.08 + (0.1 if phase == "build" else 0))
            if phase == "land" and s == 0:
                place(drums, K, t, 0.7)
        # ---- bass ----
        if phase in ("build", "drop"):
            pat = [0, 0, 12, 0, 0, 7, 0, 12] if phase == "drop" else [0, None, None, 0, None, None, 0, None]
            for s, off in enumerate(pat):
                t = t0 + s * beat / 2
                if off is None or vac0 <= t < drop:
                    continue
                n = int(beat / 2 * SR * 0.92)
                f = hz(root - 12 + off)
                x = saw(f, n) * 0.6 + np.sin(2 * np.pi * f / 2 * np.arange(n) / SR) * 0.7
                x = lp(x, 180 + 1400 * env(n, 0.002, 0.12, 5)) * env(n, 0.004, 0.5, 2.2)
                duck = 1 - 0.75 * np.exp(-np.arange(n) / SR * 14) if s % 2 == 0 else 1
                place(music, x * duck, t, 0.55)
        # ---- pad ----
        n = int(bar * SR)
        chord = [root, root + scale[1], root + 7, root + 12 + scale[3]]
        pad = sum(saw(hz(m + 12), n, det, rng.random()) for m in chord for det in (-0.004, 0.003)) / 8
        sweep = {"intro": 500 + 500 * b, "build": 900 + 900 * (b - a.drop_bar // 2 + np.arange(n) / n), "drop": 3200, "land": 1500}[phase]
        pad = lp(pad, sweep if np.isscalar(sweep) else sweep.astype(float))
        e = np.minimum(1, np.arange(n) / (SR * 0.25)) * np.minimum(1, (n - np.arange(n)) / (SR * 0.25))
        if phase == "drop":
            e = e * (1 - 0.6 * np.exp(-((np.arange(n) / SR) % beat) * 9))  # side-chain pump
        m = np.ones(n)
        ts = t0 + np.arange(n) / SR
        m[(ts >= vac0) & (ts < drop)] = 0
        place(music, pad * e * m, t0, 0.42 if phase != "drop" else 0.5, pan=-0.15)
        place(music, np.roll(pad, 300) * e * m, t0, 0.3, pan=0.25)
        # ---- arp / pluck ----
        if phase in ("drop", "build", "land"):
            for s in range(16):
                t = t0 + s * beat / 4
                if vac0 <= t < drop or (phase == "build" and s % 2) or (phase == "land" and s % 4):
                    continue
                note = root + 24 + scale[(s * 3 + b) % 5] + (12 if s % 8 == 5 else 0)
                n2 = int(SR * 0.22)
                x = (saw(hz(note), n2) * 0.5 + np.sign(np.sin(2 * np.pi * hz(note) * np.arange(n2) / SR)) * 0.25)
                x = lp(x, 900 + 5000 * env(n2, 0.001, 0.06, 5)) * env(n2, 0.002, 0.16, 4)
                place(music, x, t, 0.2 if phase == "drop" else 0.12, pan=0.5 * np.sin(s))
        # ---- signature ping (one clear bell per bar, long tail): gives intro and landing an identity ----
        if phase in ("intro", "land") or (phase == "build" and b % 2 == 0):
            n3 = int(SR * 1.6)
            tt = np.arange(n3) / SR
            f = hz(a.key + 36 + scale[(b * 2) % 5])
            x = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.01 * tt)) * np.exp(-tt * 3.2)
            place(fx, x, t0, 0.3, pan=0.4 if b % 2 else -0.4)
            place(fx, x * 0.5, t0 + beat * 1.5, 0.25, pan=-0.4 if b % 2 else 0.4)

    # riser into the vacuum, reverse swell inside it, impact on the drop
    r0 = max(0, vac0 - 2 * bar)
    n = int((vac0 - r0) * SR)
    k = np.arange(n) / n
    riser = hp(rng.standard_normal(n), 400) * k ** 2.2
    riser = lp(riser, 600 + 9000 * k ** 2) * 0.5 + np.sin(2 * np.pi * np.cumsum(200 + 1400 * k ** 3) / SR) * k ** 3 * 0.25
    place(fx, riser, r0, 0.5)
    nv = int((drop - vac0) * SR)
    if nv > 0:
        kv = np.arange(nv) / nv
        swell = lp(rng.standard_normal(nv), 300 + 2500 * kv ** 4) * kv ** 5
        place(fx, swell, vac0, 0.35)
    ni = int(SR * 2.4)
    ti = np.arange(ni) / SR
    impact = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-ti * 5)) / SR) * np.exp(-ti * 1.9) + lp(rng.standard_normal(ni), 2500) * np.exp(-ti * 3.5) * 0.6
    place(fx, np.tanh(impact * 1.6), drop, 0.9)
    crash = hp(rng.standard_normal(ni), 5000) * np.exp(-ti * 2.2)
    place(fx, crash, drop, 0.28, pan=0.2)
    place(fx, np.tanh(impact * 1.3), land, 0.6)

    wet = reverb(music + fx, rng)
    mix = drums * 0.95 + wet
    # hard vacuum: keep only the quiet swell
    ts = np.arange(N) / SR
    v = (ts >= vac0) & (ts < drop)
    mix[v] *= 0.18
    mix[v] += fx[v] * 0.6
    # fade out the tail
    end = a.bars * bar
    mix *= np.clip((total - ts) / (total - end + 0.6), 0, 1)[:, None] ** 1.5
    mix = np.tanh(mix * 1.15)
    mix /= np.abs(mix).max() / 0.80  # about -2 dBFS: AAC overshoots, and 0.95 came out above full scale in the MP4
    sf.write(a.out, mix.astype(np.float32), SR, subtype="PCM_16")
    print(f'{{"out": "{a.out}", "seconds": {total:.3f}, "bpm": {a.bpm}, "drop_at": {drop:.3f}, "vacuum": [{vac0:.3f}, {drop:.3f}]}}')


if __name__ == "__main__":
    main()
