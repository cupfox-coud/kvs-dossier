#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""compose-graphic-motion · 冻住、硬跳与闪：从成片读逐帧变化。

三件事：
1. 冻住：把每帧平均到 block×block 的块再和上一帧比（把逐帧刷新的颗粒平均掉），块平均差 < freeze-thr 连续 ≥ 3 帧记一段。
   不比原始像素：颗粒每帧都变，原始帧差永远不为 0，会把「定格」漏掉。
2. 大面积跳变：20×20 源像素块（缩图上按比例）平均亮度变化 ≥ 0.1（0–1 刻度）的块占 ≥ 25% 记一次；报任意 1 秒内最多几次。
3. 闪：同向的大面积翻转（变亮或变暗）；两次反向翻转算一次闪；任意 1 秒内 ≥ 3 次标为风险（光敏常用的上限）。
   这是简化估算，不能代替专业的光敏检测工具。

依赖：Python 3、NumPy、ffmpeg 与 ffprobe。

用法：
  python3 motion_check.py film.mp4
  python3 motion_check.py film.mp4 --csv diff.csv --freeze-thr 0.25 --block 12
  python3 motion_check.py --selftest
"""
import argparse
import json
import subprocess
import sys

import numpy as np


def decode_gray(path, ffmpeg='ffmpeg', ffprobe='ffprobe', width=480, timeout=1800):
    out = subprocess.run([ffprobe, '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'stream=width,height,r_frame_rate', '-of', 'json', path],
                         capture_output=True, text=True, timeout=120)
    s = json.loads(out.stdout)['streams'][0]
    W, H = int(s['width']), int(s['height'])
    num, den = s['r_frame_rate'].split('/')
    fps = float(num) / float(den)
    h = int(round(width * H / W / 2.0)) * 2
    raw = subprocess.run([ffmpeg, '-v', 'error', '-i', path, '-vf', 'scale=%d:%d:flags=area' % (width, h),
                          '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE, timeout=timeout).stdout
    n = len(raw) // (width * h)
    g = np.frombuffer(raw[:n * width * h], np.uint8).reshape(n, h, width).astype(np.float32)
    return g, fps, W


def analyze(g, fps, src_width, block=12, freeze_thr=0.25, jump_area=0.25, jump_delta=0.1, min_freeze=3):
    n = g.shape[0]
    mad = np.abs(np.diff(g, axis=0)).mean(axis=(1, 2)) if n > 1 else np.zeros(0)
    hb, wb = g.shape[1] // block * block, g.shape[2] // block * block
    gl = g[:, :hb, :wb].reshape(n, hb // block, block, wb // block, block).mean(axis=(2, 4))
    madl = np.abs(np.diff(gl, axis=0)).mean(axis=(1, 2)) if n > 1 else np.zeros(0)
    frozen, cur = [], 0
    for i, m in enumerate(list(madl) + [1e9]):
        if m < freeze_thr:
            cur += 1
        else:
            if cur >= min_freeze:
                frozen.append((i + 1 - cur, i, cur))      # 帧号：第 i+1 帧与上一帧比
            cur = 0
    # 20×20 源像素块
    blk = max(1, int(round(20.0 * g.shape[2] / src_width)))
    hh, ww = g.shape[1] // blk * blk, g.shape[2] // blk * blk
    gb = g[:, :hh, :ww].reshape(n, hh // blk, blk, ww // blk, blk).mean(axis=(2, 4)) / 255.0
    d = np.diff(gb, axis=0) if n > 1 else np.zeros((0,) + gb.shape[1:])
    big = (np.abs(d) >= jump_delta).mean(axis=(1, 2)) if len(d) else np.zeros(0)
    up = (d >= jump_delta).mean(axis=(1, 2)) if len(d) else np.zeros(0)
    dn = (d <= -jump_delta).mean(axis=(1, 2)) if len(d) else np.zeros(0)
    events = [i + 1 for i, b in enumerate(big) if b >= jump_area]
    trans = [(i + 1, 'up' if up[i] >= jump_area else 'down') for i in range(len(up))
             if up[i] >= jump_area or dn[i] >= jump_area]
    win = int(round(fps))
    max_ev, worst_ev, max_fl, worst_fl = 0, None, 0, None
    for s0 in range(n):
        c = sum(1 for e in events if s0 <= e < s0 + win)
        if c > max_ev:
            max_ev, worst_ev = c, s0
        tw = [dd for (e, dd) in trans if s0 <= e < s0 + win]
        flips = sum(1 for k in range(1, len(tw)) if tw[k] != tw[k - 1])
        fl = (flips + 1) // 2 if tw else 0
        if fl > max_fl:
            max_fl, worst_fl = fl, s0
    return dict(frames=int(n), fps=fps, mad_median=float(np.median(mad)) if len(mad) else 0.0,
                frozen_runs=frozen, jump_frames=events, max_jumps_per_second=max_ev, worst_jump_window=worst_ev,
                transitions=trans, max_flashes_per_second=max_fl, worst_flash_window=worst_fl,
                lowpass_diff=[round(float(v), 3) for v in madl])


def report(r):
    L = ['帧数 %d，%.3f fps；原始逐帧差中位 %.2f（0–255，含颗粒）' % (r['frames'], r['fps'], r['mad_median'])]
    L.append('冻住（块平均差低于阈值、连续 ≥ 3 帧）：' + ('；'.join('F%d–F%d（%d 帧）' % t for t in r['frozen_runs']) or '无'))
    L.append('大面积跳变帧：%s；任意 1 秒内最多 %d 次（从 F%s 起）' % (
        r['jump_frames'] or '无', r['max_jumps_per_second'], r['worst_jump_window']))
    risk = '——到了每秒 3 次，算风险' if r['max_flashes_per_second'] >= 3 else '，低于每秒 3 次'
    L.append('同向翻转：%s；任意 1 秒内最多 %d 次闪（从 F%s 起）%s' % (
        r['transitions'] or '无', r['max_flashes_per_second'], r['worst_flash_window'], risk))
    return '\n'.join(L)


def selftest():
    ok = True

    def check(name, cond, detail=''):
        nonlocal ok
        print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + detail) if detail else ''))
        ok = ok and cond

    rng = np.random.default_rng(1)
    n, h, w = 60, 270, 480
    base = np.tile(np.linspace(40, 200, w, dtype=np.float32)[None, :], (h, 1))
    frames = []
    for i in range(n):
        f = base.copy()
        if not (20 <= i < 30):                 # F20–F29 画面定格，其余帧整幅右移 3 px
            f = np.roll(base, 3 * i, axis=1)
        else:
            f = np.roll(base, 3 * 20, axis=1)
        # 逐帧刷新的颗粒：1080p 上 σ≈6 的颗粒缩到 480 宽后约剩 σ≈1.5（4×4 平均）
        f = f + rng.normal(0, 1.5, (h, w)).astype(np.float32)
        frames.append(f)
    frames[40] = np.full((h, w), 250, np.float32)             # F40 一帧白
    g = np.clip(np.stack(frames), 0, 255)
    r = analyze(g, 30.0, 1920)
    fr = [t for t in r['frozen_runs'] if t[0] <= 21 and t[1] >= 28]
    check('颗粒下仍能找出定格段（约 F21–F29）', len(fr) == 1, str(r['frozen_runs']))
    check('原始逐帧差不为 0（颗粒）', r['mad_median'] > 1.0, '%.2f' % r['mad_median'])
    check('F40 白帧与 F41 回落都算大面积跳变', 40 in r['jump_frames'] and 41 in r['jump_frames'], str(r['jump_frames']))
    check('一次白闪 = 1 次闪', r['max_flashes_per_second'] == 1, str(r['max_flashes_per_second']))
    print('自检通过' if ok else '自检有失败项')
    return 0 if ok else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='冻住、大面积跳变与闪')
    ap.add_argument('video', nargs='?')
    ap.add_argument('--width', type=int, default=480)
    ap.add_argument('--block', type=int, default=12)
    ap.add_argument('--freeze-thr', type=float, default=0.25)
    ap.add_argument('--csv', default='')
    ap.add_argument('--json', default='')
    ap.add_argument('--ffmpeg', default='ffmpeg')
    ap.add_argument('--ffprobe', default='ffprobe')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if not a.video:
        ap.error('需要视频路径（或用 --selftest）')
    g, fps, W = decode_gray(a.video, a.ffmpeg, a.ffprobe, a.width)
    if g.shape[0] < 2:
        print('解出的帧不足 2 帧', file=sys.stderr)
        return 2
    r = analyze(g, fps, W, block=a.block, freeze_thr=a.freeze_thr)
    print(report(r))
    if a.csv:
        with open(a.csv, 'w', encoding='utf-8') as f:
            f.write('frame,lowpass_diff\n')
            for i, v in enumerate(r['lowpass_diff']):
                f.write('%d,%.4f\n' % (i + 1, v))
    if a.json:
        json.dump(r, open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return 0


if __name__ == '__main__':
    sys.exit(main())
