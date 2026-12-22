#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""compose-graphic-motion · 声画偏差：每个画面事件帧附近的起音偏多少毫秒；成片音轨相对出片前音轨整体偏多少样本。

起音：4 ms 窗、2 ms 步长的 RMS 包络；在事件时刻 −20 ms 到 +50 ms 里，找第一处超过前 6 ms 中位数 2.5 倍的点。
请先用已知事件核对音频起点。若所有点都同向偏移，先排查音轨剪头、采样率与编码延迟。

依赖：Python 3、NumPy、ffmpeg（从视频取音轨时）。WAV 读取只用标准库。

用法：
  python3 av_offsets.py --audio mix.wav --frames 48,96,133 --fps 30
  python3 av_offsets.py --audio film.mp4 --events events.json --fps 30          # events.json: [[帧号, 名称], ...]
  python3 av_offsets.py --audio film.mp4 --ref mix.wav                          # 成片音轨相对出片前 WAV 的整体偏移
  python3 av_offsets.py --selftest
"""
import argparse
import json
import math
import subprocess
import sys
import wave

import numpy as np

SR = 48000


def load_audio(path, ffmpeg='ffmpeg', sr=SR, seconds=None, timeout=600):
    """返回单声道 float32（−1..1）。WAV 直接读；其他格式用 ffmpeg 解码成 sr Hz。"""
    if path.lower().endswith('.wav'):
        w = wave.open(path)
        n, ch, sw, rate = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
        if sw != 2:
            raise SystemExit('只支持 16 位 WAV；其他格式请先用 ffmpeg 转')
        x = np.frombuffer(w.readframes(n), np.int16).reshape(-1, ch).mean(axis=1).astype(np.float32) / 32768.0
        if rate != sr:
            t = np.arange(int(len(x) * sr / rate)) / float(sr)
            x = np.interp(t, np.arange(len(x)) / float(rate), x).astype(np.float32)
        return x if seconds is None else x[:int(seconds * sr)]
    cmd = [ffmpeg, '-v', 'error', '-i', path]
    if seconds:
        cmd += ['-t', str(seconds)]
    cmd += ['-vn', '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, stdout=subprocess.PIPE, timeout=timeout).stdout
    return np.frombuffer(raw, np.float32).copy()


def envelope(x, sr=SR, win_ms=4.0, hop_ms=2.0):
    hop, win = int(sr * hop_ms / 1000), int(sr * win_ms / 1000)
    n = max(0, (len(x) - win) // hop)
    sq = np.concatenate([[0.0], np.cumsum(x.astype(np.float64) ** 2)])
    idx = np.arange(n) * hop
    return np.sqrt((sq[idx + win] - sq[idx]) / win + 1e-12), hop_ms / 1000.0


def onset_offsets(x, frames, fps, sr=SR, ratio=2.5, pre_ms=20.0, post_ms=50.0):
    env, hop = envelope(x, sr)
    out = []
    for f in frames:
        t = f / float(fps)
        i0, i1 = int((t - pre_ms / 1000) / hop), int((t + post_ms / 1000) / hop)
        lo = max(1, i0)
        seg = env[lo:max(lo, i1)]
        prev = env[max(0, lo - 3):lo]
        base = float(np.median(prev)) if len(prev) else 1e-6
        j = np.where(seg > base * ratio)[0]
        out.append(None if not len(j) else round(((lo + j[0]) * hop - t) * 1000.0, 1))
    return out


def lag_samples(x, ref, max_seconds=8.0, sr=SR):
    """x 相对 ref 的整体偏移（样本，正 = x 晚）。用前 max_seconds 秒做互相关。"""
    n0 = int(max_seconds * sr)
    a, b = x[:n0].astype(np.float64), ref[:n0].astype(np.float64)
    n = 1 << int(math.ceil(math.log2(len(a) + len(b))))
    c = np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(b, n)), n)
    k = int(np.argmax(np.abs(c)))
    return k - n if k > n // 2 else k


def selftest():
    ok = True

    def check(name, cond, detail=''):
        nonlocal ok
        print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + detail) if detail else ''))
        ok = ok and cond

    fps, sr = 30.0, SR
    x = np.zeros(int(4 * sr), np.float32)
    rng = np.random.default_rng(3)
    x += rng.normal(0, 0.001, len(x)).astype(np.float32)          # 底噪
    truth = {30: 0.0, 60: 12.0, 90: -8.0}                          # 帧号 → 起音相对帧起点（ms）
    for f, ms in truth.items():
        i = int(round((f / fps + ms / 1000.0) * sr))
        n = int(0.05 * sr)
        x[i:i + n] += (np.exp(-np.arange(n) / (0.01 * sr)) * np.sin(2 * np.pi * 1000 * np.arange(n) / sr)).astype(np.float32)
    got = onset_offsets(x, [30, 60, 90, 105], fps, sr)
    check('三个起音偏差在 ±3 ms 内', all(got[i] is not None and abs(got[i] - truth[f]) <= 3.0
                                   for i, f in enumerate([30, 60, 90])), str(got))
    check('没有声音的事件报 None', got[3] is None, str(got[3]))
    delayed = np.concatenate([np.zeros(1024, np.float32), x])[:len(x)]
    lag = lag_samples(delayed, x, 3.0, sr)
    check('互相关找出 1024 样本的整体延迟', lag == 1024, str(lag))
    print('自检通过' if ok else '自检有失败项')
    return 0 if ok else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='声画偏差')
    ap.add_argument('--audio', default='', help='WAV 或带音轨的视频')
    ap.add_argument('--frames', default='')
    ap.add_argument('--events', default='', help='JSON：[[帧号, 名称], ...]')
    ap.add_argument('--fps', type=float, default=30.0)
    ap.add_argument('--ref', default='', help='出片前的 WAV：报 --audio 相对它的整体偏移')
    ap.add_argument('--ffmpeg', default='ffmpeg')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if not a.audio:
        ap.error('需要 --audio（或用 --selftest）')
    x = load_audio(a.audio, a.ffmpeg)
    names = {}
    frames = []
    if a.events:
        for f, name in json.load(open(a.events, encoding='utf-8')):
            frames.append(int(f))
            names[int(f)] = name
    if a.frames:
        frames += [int(v) for v in a.frames.split(',') if v.strip()]
    if frames:
        offs = onset_offsets(x, frames, a.fps)
        found = [o for o in offs if o is not None]
        for f, o in zip(frames, offs):
            print('F%-5d %-14s %s' % (f, names.get(f, ''), '无起音' if o is None else '%+.1f ms' % o))
        if found:
            print('找到 %d/%d 个；偏差 %.1f ~ %.1f ms，中位 %.1f ms（一帧 = %.1f ms）' % (
                len(found), len(offs), min(found), max(found), float(np.median(found)), 1000.0 / a.fps))
    if a.ref:
        r = load_audio(a.ref, a.ffmpeg)
        lag = lag_samples(x, r)
        print('相对 %s 的整体偏移：%d 样本（%.1f ms；正 = 晚）' % (a.ref, lag, lag * 1000.0 / SR))
    return 0


if __name__ == '__main__':
    sys.exit(main())
