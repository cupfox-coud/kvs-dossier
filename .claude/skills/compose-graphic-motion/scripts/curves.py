#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""compose-graphic-motion · 曲线族：把「首帧走多少、之后每帧剩余乘多少」换成逐帧数值。

按首步比例和剩余距离的衰减倍率生成进度。请结合总距离、播放帧率和可读时间选参数。
只用标准库，可在任何装了 Python 3 的机器上跑。

用法：
  python3 curves.py rush --frames 12                         # 预设：逐帧进度（0–1）
  python3 curves.py glide --frames 24 --from 0 --to 300      # 换算成位置（像素）
  python3 curves.py geo --f1 0.45 --q 0.78 --frames 24       # 自定两参数几何：首帧走 f1，之后每帧剩余乘 q
  python3 curves.py launch --n 10 --r 1.32 --frames 10 --from 0 --to 1920   # 冲出：相邻步长比 r，第 n 帧到终点
  python3 curves.py residual --deg 14 --frames 6             # 落位回正的残余转角（度）
  python3 curves.py creep --rate 0.99885 --frames 90         # 停住时整层慢缩的倍率
  python3 curves.py settle --f1 0.45 --q 0.78 --dist 150     # 多少帧后余量 < 0.5 px
  python3 curves.py --list                                   # 列出预设
  python3 curves.py --selftest                               # 自检

输出 CSV：frame,progress,value,step（step 是这一帧相对上一帧的变化量）。
"""
import argparse
import math
import sys

# (首步比例 f1, 每步余量倍率 q, 操作提示)
PRESETS = {
    'glide': (0.45, 0.78, '迅速接近后缓慢落位'),
    'rush': (0.70, 0.75, '首步占大部分路程，适合由遮罩中显形'),
    'tail': (0.70, 0.935, '先确立主体尺度，留出较长的收尾时间'),
    'snap': (0.62, 0.30, '缩短回正时间，检查尾端是否跳变'),
    'grow': (0.30, 0.89, '条带沿固定边延展'),
    'jump': (0.52, 0.95, '位置突变后仍保留移速'),
}


def geo(x, f1, q):
    """两参数几何：x=0 在起点，x=1 走完 f1，之后每帧剩余乘 q。0<x<1 用 x^0.85 插值（子帧单调）。"""
    if x <= 0:
        return 0.0
    if x < 1:
        return f1 * (x ** 0.85)
    return 1.0 - (1.0 - f1) * (q ** (x - 1.0))


def launch(x, n, r=1.32):
    """冲出：n 帧内从 0 加速到 1，相邻帧步长比 r；x>n 时按最后一步外推（用于最快处切走）。"""
    if x <= 0:
        return 0.0
    if abs(r - 1.0) < 1e-9:
        return x / float(n)
    if x <= n:
        return (r ** x - 1.0) / (r ** n - 1.0)
    last = (r ** n - r ** (n - 1)) / (r ** n - 1.0)
    return 1.0 + (x - n) * last * r


def residual(x, deg=14.0, f1=0.62, q=0.30):
    """落位时的残余转角：deg → 约 0.38·deg → 约 0.11·deg → … → 0。x<0 返回 deg。"""
    if x < 0:
        return deg
    return deg * (1.0 - geo(x, f1, q))


def creep(x, rate=0.99885):
    """停住时整层每帧乘 rate 的慢缩（或 1/rate 的慢推）。"""
    return rate ** x


def settle_frames(f1, q, dist, eps=0.5, limit=10000):
    """余量 (1−p)·dist 第一次 < eps 的帧号。"""
    n = 1
    while (1.0 - geo(n, f1, q)) * abs(dist) >= eps and n < limit:
        n += 1
    return n


def rows(fn, frames, v0, v1):
    out = []
    prev = None
    for f in range(frames + 1):
        p = fn(f)
        v = v0 + (v1 - v0) * p
        out.append((f, p, v, 0.0 if prev is None else v - prev))
        prev = v
    return out


def print_csv(rs):
    print('frame,progress,value,step')
    for f, p, v, s in rs:
        print('%d,%.6f,%.3f,%.3f' % (f, p, v, s))


def selftest():
    ok = True

    def check(name, cond, detail=''):
        nonlocal ok
        print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + detail) if detail else ''))
        ok = ok and cond

    for k, (f1, q, _) in PRESETS.items():
        seq = [geo(i, f1, q) for i in range(0, 200)]
        check('%s 首帧=f1' % k, abs(seq[1] - f1) < 1e-9)
        check('%s 单调不减且不过冲' % k, all(b >= a - 1e-12 for a, b in zip(seq, seq[1:])) and max(seq) <= 1.0 + 1e-12)
        steps = [b - a for a, b in zip(seq[1:], seq[2:])]
        check('%s 首帧之后每帧剩余乘 q' % k, all(abs(s2 / s1 - q) < 1e-6 for s1, s2 in zip(steps, steps[1:]) if s1 > 1e-7))
    n = settle_frames(0.45, 0.78, 150)
    check('glide 150 px 在 16–23 帧内余量 <0.5 px', 16 <= n <= 23, '实际 %d 帧' % n)
    lv = [launch(i, 10, 1.32) for i in range(0, 11)]
    check('launch 第 n 帧到 1', abs(lv[10] - 1.0) < 1e-9)
    st = [b - a for a, b in zip(lv, lv[1:])]
    check('launch 相邻步长比恒为 r', all(abs(b / a - 1.32) < 1e-6 for a, b in zip(st, st[1:])))
    check('launch 最大一步在最后', st[-1] == max(st))
    rd = [residual(i, 14.0) for i in range(0, 6)]
    check('residual 14° → 约 5.3° → 约 1.6° → <0.5°', abs(rd[1] - 5.32) < 0.01 and abs(rd[2] - 1.596) < 0.01 and rd[3] < 0.5,
          '、'.join('%.2f' % v for v in rd))
    check('creep 90 帧约 ×0.90', abs(creep(90) - 0.99885 ** 90) < 1e-12 and 0.89 < creep(90) < 0.91)
    print('自检通过' if ok else '自检有失败项')
    return 0 if ok else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='逐帧曲线数值（geo / launch / residual / creep / settle）')
    ap.add_argument('kind', nargs='?', help='预设名，或 geo / launch / residual / creep / settle')
    ap.add_argument('--frames', type=int, default=24)
    ap.add_argument('--from', dest='v0', type=float, default=0.0)
    ap.add_argument('--to', dest='v1', type=float, default=1.0)
    ap.add_argument('--f1', type=float)
    ap.add_argument('--q', type=float)
    ap.add_argument('--n', type=int, default=10)
    ap.add_argument('--r', type=float, default=1.32)
    ap.add_argument('--deg', type=float, default=14.0)
    ap.add_argument('--rate', type=float, default=0.99885)
    ap.add_argument('--dist', type=float, default=150.0)
    ap.add_argument('--eps', type=float, default=0.5)
    ap.add_argument('--list', action='store_true')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if a.list or not a.kind:
        for k, (f1, q, note) in PRESETS.items():
            print('%-7s f1=%.2f q=%.3f  %s' % (k, f1, q, note))
        return 0
    if a.kind in PRESETS:
        f1, q, _ = PRESETS[a.kind]
        f1 = a.f1 if a.f1 is not None else f1
        q = a.q if a.q is not None else q
        print_csv(rows(lambda x: geo(x, f1, q), a.frames, a.v0, a.v1))
    elif a.kind == 'geo':
        if a.f1 is None or a.q is None:
            ap.error('geo 需要 --f1 和 --q')
        print_csv(rows(lambda x: geo(x, a.f1, a.q), a.frames, a.v0, a.v1))
    elif a.kind == 'launch':
        print_csv(rows(lambda x: launch(x, a.n, a.r), a.frames, a.v0, a.v1))
    elif a.kind == 'residual':
        print('frame,degrees')
        for f in range(a.frames + 1):
            print('%d,%.4f' % (f, residual(f, a.deg)))
    elif a.kind == 'creep':
        print('frame,scale')
        for f in range(a.frames + 1):
            print('%d,%.6f' % (f, creep(f, a.rate)))
    elif a.kind == 'settle':
        f1 = a.f1 if a.f1 is not None else PRESETS['glide'][0]
        q = a.q if a.q is not None else PRESETS['glide'][1]
        print(settle_frames(f1, q, a.dist, a.eps))
    else:
        ap.error('不认识的类型：%s（用 --list 看预设）' % a.kind)
    return 0


if __name__ == '__main__':
    sys.exit(main())
