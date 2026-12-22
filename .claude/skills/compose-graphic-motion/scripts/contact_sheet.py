#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""compose-graphic-motion · 帧号拼图：按帧号（或每隔 N 帧）从成片取帧，标上帧号和时码，拼成一张图。

用途：看关键帧、把两版同一帧并排、做等距首看。帧号从 0 起，按解码顺序（ffmpeg select 的 n）。

依赖：Python 3、Pillow、ffmpeg 与 ffprobe。

用法：
  python3 contact_sheet.py film.mp4 --frames 30,60,100 --out kf.jpg
  python3 contact_sheet.py film.mp4 --step 6 --out sheet.jpg --w 320 --cols 8
  python3 contact_sheet.py a.mp4 b.mp4 --frames 100,200 --out ab.jpg      # 两版同帧：每个帧号一行，左 a 右 b
  python3 contact_sheet.py --selftest
"""
import argparse
import glob
import json
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont

FONT_CANDIDATES = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/Library/Fonts/Arial Bold.ttf',
                   os.path.join(os.getenv("WINDIR", "C:" + os.sep + "Windows"), "Fonts", "arialbd.ttf"), '/System/Library/Fonts/Supplemental/Arial Bold.ttf']


def font(size):
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                pass
    return ImageFont.load_default()


def probe(path, ffprobe):
    out = subprocess.run([ffprobe, '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
                          'stream=width,height,r_frame_rate,nb_read_packets', '-of', 'json', path],
                         capture_output=True, text=True, timeout=300)
    s = json.loads(out.stdout)['streams'][0]
    num, den = s['r_frame_rate'].split('/')
    return int(s['width']), int(s['height']), float(num) / float(den), int(s.get('nb_read_packets') or 0)


def extract(path, frames, width, ffmpeg='ffmpeg', timeout=900):
    """返回 {帧号: PIL.Image}，按帧号精确取（select=eq(n,…)）。"""
    frames = sorted(set(int(f) for f in frames))
    expr = '+'.join('eq(n\\,%d)' % f for f in frames)
    with tempfile.TemporaryDirectory() as td:
        out = os.path.join(td, 'f_%05d.png')
        vf = "select='%s',scale=%d:-2" % (expr, width)
        for sync in (['-fps_mode', 'passthrough'], ['-vsync', '0']):      # 新旧 ffmpeg 写法
            r = subprocess.run([ffmpeg, '-v', 'error', '-i', path, '-vf', vf] + sync + [out],
                               capture_output=True, text=True, timeout=timeout)
            if r.returncode == 0:
                break
        files = sorted(glob.glob(os.path.join(td, 'f_*.png')))
        ims = [Image.open(p).convert('RGB') for p in files]
        for im in ims:
            im.load()
    if len(ims) != len(frames):
        print('注意：要了 %d 帧，取到 %d 帧（帧号超出片长？）' % (len(frames), len(ims)), file=sys.stderr)
    return dict(zip(frames, ims))


def sheet(columns, labels, fps_list, out, cols, cell_w):
    """columns: [ {帧号: 图} ...]（每个视频一个 dict）；labels: 每个视频的短名；fps_list: 每个视频的帧率。"""
    keys = sorted(set().union(*[set(c) for c in columns]))
    nv = len(columns)
    any_im = next(iter(columns[0].values()))
    cell_h = int(round(any_im.height * cell_w / float(any_im.width)))
    bar = 24
    if nv > 1:
        cols = nv
        cells = [(k, v) for k in keys for v in range(nv)]
    else:
        cells = [(k, 0) for k in keys]
    rows = (len(cells) + cols - 1) // cols
    sh = Image.new('RGB', (cols * cell_w, rows * (cell_h + bar)), (24, 24, 24))
    d = ImageDraw.Draw(sh)
    fnt = font(14)
    for i, (k, v) in enumerate(cells):
        x0, y0 = (i % cols) * cell_w, (i // cols) * (cell_h + bar)
        im = columns[v].get(k)
        if im is not None:
            sh.paste(im.resize((cell_w, cell_h), Image.LANCZOS), (x0, y0 + bar))
        txt = 'F%d  %.3f s' % (k, k / fps_list[v]) + (('  ' + labels[v]) if nv > 1 else '')
        d.text((x0 + 4, y0 + 4), txt, font=fnt, fill=(255, 220, 80))
    sh.save(out, quality=90)
    return sh.size


def selftest(ffmpeg='ffmpeg', ffprobe='ffprobe'):
    ok = True

    def check(name, cond, detail=''):
        nonlocal ok
        print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + detail) if detail else ''))
        ok = ok and cond

    with tempfile.TemporaryDirectory() as td:
        src = os.path.join(td, 'ramp.mkv')
        # 每帧亮度 = 4×帧号（Y 值），无损编码，用来检查取到的是不是那一帧
        r = subprocess.run([ffmpeg, '-v', 'error', '-f', 'lavfi', '-i',
                            "nullsrc=s=64x36:r=30,geq=lum='4*N':cb=128:cr=128", '-frames:v', '40',
                            '-c:v', 'ffv1', '-pix_fmt', 'yuv420p', src], capture_output=True, text=True, timeout=120)
        check('合成测试视频', r.returncode == 0 and os.path.exists(src), r.stderr.strip()[:200])
        if not ok:
            return 1
        W, H, fps, n = probe(src, ffprobe)
        check('探测尺寸与帧率', (W, H) == (64, 36) and abs(fps - 30) < 1e-6 and n == 40, '%dx%d %.2f fps %d 帧' % (W, H, fps, n))
        got = extract(src, [0, 15, 30], 64, ffmpeg)
        means = {k: sum(im.convert('L').getdata()) / float(64 * 36) for k, im in got.items()}
        # Y=4N（TV 范围）换成 RGB 约为 (4N−16)×255/219
        exp = {k: max(0.0, (4 * k - 16) * 255 / 219.0) for k in (0, 15, 30)}
        check('按帧号精确取帧', set(got) == {0, 15, 30} and all(abs(means[k] - exp[k]) < 4 for k in exp),
              '、'.join('F%d 平均 %.1f（应约 %.1f）' % (k, means[k], exp[k]) for k in sorted(means)))
        outp = os.path.join(td, 's.jpg')
        size = sheet([got], ['ramp'], [30.0], outp, cols=3, cell_w=64)
        check('拼图尺寸', size == (192, 36 + 24) and os.path.exists(outp), str(size))
    print('自检通过' if ok else '自检有失败项')
    return 0 if ok else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='按帧号取帧拼图')
    ap.add_argument('videos', nargs='*')
    ap.add_argument('--frames', default='')
    ap.add_argument('--step', type=int, default=0)
    ap.add_argument('--out', default='sheet.jpg')
    ap.add_argument('--w', type=int, default=480)
    ap.add_argument('--cols', type=int, default=4)
    ap.add_argument('--ffmpeg', default='ffmpeg')
    ap.add_argument('--ffprobe', default='ffprobe')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest(a.ffmpeg, a.ffprobe)
    if not a.videos:
        ap.error('需要至少一个视频（或用 --selftest）')
    cols_data, labels, fps_list = [], [], []
    for v in a.videos:
        W, H, fps, n = probe(v, a.ffprobe)
        if a.frames:
            fs = [int(x) for x in a.frames.split(',') if x.strip()]
        elif a.step:
            fs = list(range(0, n, a.step))
        else:
            ap.error('给 --frames 或 --step')
        cols_data.append(extract(v, fs, a.w, a.ffmpeg))
        labels.append(os.path.splitext(os.path.basename(v))[0][:24])
        fps_list.append(fps)
    size = sheet(cols_data, labels, fps_list, a.out, a.cols, a.w)
    print('写出 %s（%d×%d）' % (a.out, size[0], size[1]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
