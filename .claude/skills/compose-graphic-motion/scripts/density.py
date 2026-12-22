#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""compose-graphic-motion · 逐帧密度曲线（边缘率 E 与 8×6 格）。

量法：整帧 LANCZOS 缩到宽 600，任一颜色通道与左邻或上邻像素差 > 32 记边缘；
E = 边缘像素占全幅的比例；画面分 8 列 × 6 行，格内边缘 < 1% 记「空格」。
「满幅密」= 空格 0 且 E ≥ 20%；「松拍」= E < 14% 连续 ≥ 8 帧。阈值都能改。

颗粒、网点和细纹理都会增加边缘率。关闭纹理后再量一次，检查真正的轮廓是否清楚。
这个脚本只告诉你「哪里密、密了多久」，层数、材质、部件要另外在暂停画面上数。

依赖：Python 3、NumPy、Pillow、ffmpeg 与 ffprobe（在 PATH 上，或用 --ffmpeg / --ffprobe 指定）。

用法：
  python3 density.py film.mp4                                   # 全片汇总
  python3 density.py film.mp4 --csv e.csv --segments 0:48,48:144,144:240
  python3 density.py film.mp4 --cells 100,300                   # 另列这几帧的 8×6 格密度
  python3 density.py --selftest                                 # 不需要视频的自检
"""
import argparse
import json
import subprocess
import sys

import numpy as np


def edge_map(rgb, thr=32):
    """rgb: h×w×3 uint8 → h×w bool 边缘图（与左邻或上邻任一通道差 > thr）。"""
    a = rgb.astype(np.int16)
    e = np.zeros(a.shape[:2], bool)
    e[:, 1:] |= (np.abs(a[:, 1:] - a[:, :-1]) > thr).any(axis=2)
    e[1:, :] |= (np.abs(a[1:, :] - a[:-1, :]) > thr).any(axis=2)
    return e


def cell_grid(e, cols=8, rows=6):
    h, w = e.shape
    ch, cw = h // rows, w // cols
    return e[:ch * rows, :cw * cols].reshape(rows, ch, cols, cw).mean(axis=(1, 3))


def runs(mask):
    """布尔序列里连续为真的段：[(起, 止, 长度)]。"""
    out, cur = [], 0
    for i, m in enumerate(list(mask) + [False]):
        if m:
            cur += 1
        else:
            if cur:
                out.append((i - cur, i - 1, cur))
            cur = 0
    return out


def summarize(E, quiet, dense=0.20, loose=0.14, loose_min=8, segments=None):
    E = np.asarray(E, float)
    quiet = np.asarray(quiet)
    full = (quiet == 0) & (E >= dense)
    lo = [r for r in runs(E < loose) if r[2] >= loose_min]
    hi = runs(E >= dense)
    longest = max(hi, key=lambda r: r[2]) if hi else None
    res = dict(frames=int(len(E)), E_median=float(np.median(E)), E_p90=float(np.percentile(E, 90)),
               E_max=float(E.max()), E_max_frame=int(E.argmax()), share_dense=float((E >= dense).mean()),
               share_full=float(full.mean()), loose_runs=lo, longest_dense=longest)
    if segments:
        seg = {}
        for name, a, b in segments:
            sub, fs = E[a:b], full[a:b]
            if len(sub):
                seg[name] = dict(range=(a, b - 1), E_median=float(np.median(sub)), share_dense=float((sub >= dense).mean()),
                                 share_full=float(fs.mean()))
        res['segments'] = seg
    return res


def probe(path, ffprobe):
    out = subprocess.run([ffprobe, '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                          '-of', 'json', path], capture_output=True, text=True, timeout=120)
    s = json.loads(out.stdout)['streams'][0]
    return int(s['width']), int(s['height'])


def decode_small(path, ffmpeg, ffprobe, width=600, timeout=1800):
    """整片解码成 width 宽的 RGB 帧（ffmpeg 的 lanczos 缩放），逐帧产出。"""
    W, H = probe(path, ffprobe)
    h = int(round(width * H / W / 2.0)) * 2
    cmd = [ffmpeg, '-v', 'error', '-i', path, '-vf', 'scale=%d:%d:flags=lanczos' % (width, h),
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    fsz = width * h * 3
    try:
        while True:
            buf = p.stdout.read(fsz)
            if len(buf) < fsz:
                break
            yield np.frombuffer(buf, np.uint8).reshape(h, width, 3)
    finally:
        p.stdout.close()
        p.wait(timeout=timeout)


def parse_segments(s):
    if not s:
        return None
    out = []
    for i, part in enumerate(s.split(',')):
        name = 'S%d' % (i + 1)
        if '=' in part:
            name, part = part.split('=', 1)
        a, b = part.split(':')
        out.append((name, int(a), int(b)))
    return out


def selftest():
    ok = True

    def check(name, cond, detail=''):
        nonlocal ok
        print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + detail) if detail else ''))
        ok = ok and cond

    h, w = 338, 600
    flat = np.full((h, w, 3), 200, np.uint8)
    e = edge_map(flat)
    check('平涂一帧 E=0、48 个空格', e.mean() == 0 and int((cell_grid(e) < 0.01).sum()) == 48)
    yy, xx = np.mgrid[0:h, 0:w]
    checker = (((yy // 2) + (xx // 2)) % 2 * 255).astype(np.uint8)
    checker = np.repeat(checker[..., None], 3, 2)
    ec = edge_map(checker)
    check('2 px 棋盘一帧 E 约 0.75、无空格', 0.70 < ec.mean() < 0.80 and int((cell_grid(ec) < 0.01).sum()) == 0,
          'E=%.3f' % ec.mean())
    half = flat.copy()
    half[:, :w // 2] = checker[:, :w // 2]
    eh = edge_map(half)
    q = int((cell_grid(eh) < 0.01).sum())
    # 分界线落在第 5 列（x=300）里：那一列只有 1/75 的边缘（1.3%），不算空；右侧 3 列全空
    check('左半棋盘、右半平涂：右侧 3 列全空', q == 18, '空格 %d' % q)
    lowc = flat.copy()
    lowc[:, ::2] = 220
    check('相邻差 20（< 阈值 32）不算边缘', edge_map(lowc).mean() == 0)
    E = [0.05] * 10 + [0.25] * 5 + [0.10] * 3 + [0.30] * 7
    quiet = [3] * 10 + [0] * 5 + [2] * 3 + [0] * 7
    s = summarize(E, quiet, segments=[('A', 0, 10), ('B', 10, 25)])
    check('松拍段 = F0–F9（10 帧）', s['loose_runs'] == [(0, 9, 10)], str(s['loose_runs']))
    check('最长满密段 = F18–F24（7 帧）', s['longest_dense'] == (18, 24, 7), str(s['longest_dense']))
    check('满幅密占比 12/25', abs(s['share_full'] - 12 / 25.0) < 1e-9)
    check('分段统计', abs(s['segments']['B']['share_dense'] - 12 / 15.0) < 1e-9)
    print('自检通过' if ok else '自检有失败项')
    return 0 if ok else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='逐帧边缘率与 8×6 格（C2 §0 口径）')
    ap.add_argument('video', nargs='?')
    ap.add_argument('--csv', default='')
    ap.add_argument('--json', default='')
    ap.add_argument('--segments', default='', help='如 0:48,48:144 或 开场=0:48,标题=48:144（帧，左闭右开）')
    ap.add_argument('--cells', default='', help='另列这些帧的 8×6 格密度，如 100,300')
    ap.add_argument('--dense', type=float, default=0.20)
    ap.add_argument('--loose', type=float, default=0.14)
    ap.add_argument('--loose-min', type=int, default=8)
    ap.add_argument('--thr', type=int, default=32)
    ap.add_argument('--width', type=int, default=600)
    ap.add_argument('--ffmpeg', default='ffmpeg')
    ap.add_argument('--ffprobe', default='ffprobe')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if not a.video:
        ap.error('需要视频路径（或用 --selftest）')
    want = set(int(v) for v in a.cells.split(',') if v.strip())
    E, quiet, grids = [], [], {}
    for k, fr in enumerate(decode_small(a.video, a.ffmpeg, a.ffprobe, a.width)):
        e = edge_map(fr, a.thr)
        g = cell_grid(e)
        E.append(float(e.mean()))
        quiet.append(int((g < 0.01).sum()))
        if k in want:
            grids[k] = g
    if not E:
        print('没有解出帧：检查路径和 ffmpeg', file=sys.stderr)
        return 2
    s = summarize(E, quiet, a.dense, a.loose, a.loose_min, parse_segments(a.segments))
    print('帧数 %d；E 中位 %.1f%%、90 分位 %.1f%%、最大 %.1f%%（F%d）' % (
        s['frames'], s['E_median'] * 100, s['E_p90'] * 100, s['E_max'] * 100, s['E_max_frame']))
    print('E ≥ %.0f%% 的帧 %.1f%%；满幅密（空格 0 且 E ≥ %.0f%%）%.1f%%' % (
        a.dense * 100, s['share_dense'] * 100, a.dense * 100, s['share_full'] * 100))
    print('松拍（E < %.0f%% 连续 ≥ %d 帧）：%s' % (a.loose * 100, a.loose_min,
                                             '；'.join('F%d–F%d（%d 帧）' % r for r in s['loose_runs']) or '无'))
    if s['longest_dense']:
        print('最长连续 E ≥ %.0f%%：F%d–F%d（%d 帧）' % ((a.dense * 100,) + tuple(s['longest_dense'])))
    for name, d in (s.get('segments') or {}).items():
        print('  %s F%d–F%d：E 中位 %.1f%%，E ≥ %.0f%% 占 %.1f%%，满幅密 %.1f%%' % (
            name, d['range'][0], d['range'][1], d['E_median'] * 100, a.dense * 100, d['share_dense'] * 100,
            d['share_full'] * 100))
    for k in sorted(grids):
        g = grids[k]
        flat = np.sort(g.ravel())[::-1]
        top12 = flat[:12].sum() / max(flat.sum(), 1e-9)
        print('F%d 8×6 格（%%，行自上而下）：最密 12 格占全幅边缘 %.1f%%，最密一格 %.1f%%，空格 %d' % (
            k, top12 * 100, g.max() * 100, int((g < 0.01).sum())))
        for r in range(g.shape[0]):
            print('   ' + ' '.join('%5.1f' % (v * 100) for v in g[r]))
    if a.csv:
        with open(a.csv, 'w', encoding='utf-8') as f:
            f.write('frame,E,quiet_cells\n')
            for k, (e_, q_) in enumerate(zip(E, quiet)):
                f.write('%d,%.5f,%d\n' % (k, e_, q_))
    if a.json:
        json.dump(s, open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=float)
    return 0


if __name__ == '__main__':
    sys.exit(main())
