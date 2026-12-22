"""量几张图的颜色：彩色占比、平均饱和度、色相段、暗处和亮处带不带颜色。
用法：python3 -I color_area.py 名字=路径 名字=路径 ...
做法：每张缩到长边 800（LANCZOS），转 HSV（0—1）。
  彩色像素：S > 0.25 且 V > 0.20。
  平均饱和度：全图所有像素 S 的平均。
  色相段：彩色像素按 30° 一段（0—30、30—60…），占彩色 5% 以上的算一段，列出段和占比。
  暗处带色：V 在 0.08—0.35 的像素里，色度（max−min，0—1）> 0.06 的占多少（底有没有颜色；不用 S，暗处 S 被小分母放大）。
  亮处带色：V > 0.80 的像素里，色度 > 0.12 的占多少（光、高光、铬的亮面有没有颜色）。
  彩色块数：彩色像素的二值图缩到 1/8 后数连通块（4 邻接，至少 2 格），看颜色是一块还是撒开。
只读，不改原图。
"""
import sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None

def hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.maximum(d, 1e-6), 0)
    gc = np.where(m, (mx - g) / np.maximum(d, 1e-6), 0)
    bc = np.where(m, (mx - b) / np.maximum(d, 1e-6), 0)
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2 + rc - bc, 4 + gc - rc))
    h = (h / 6) % 1.0
    return h * 360, s, mx

def blobs(mask):
    H, W = mask.shape
    seen = np.zeros_like(mask, bool); n = 0
    for y in range(H):
        for x in range(W):
            if mask[y, x] and not seen[y, x]:
                st = [(y, x)]; seen[y, x] = True; c = 0
                while st:
                    cy, cx = st.pop(); c += 1
                    for ny, nx in ((cy+1,cx),(cy-1,cx),(cy,cx+1),(cy,cx-1)):
                        if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True; st.append((ny, nx))
                if c >= 2: n += 1
    return n

print("| 图 | 彩色% | 平均饱和 | 色相段（占彩色%） | 段数 | 暗处带色% | 亮处带色% | 彩色块数 |")
print("|---|---|---|---|---|---|---|---|")
for arg in sys.argv[1:]:
    name, p = arg.split("=", 1)
    im = Image.open(p).convert("RGB")
    k = 800 / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    h, s, v = hsv(a)
    col = (s > 0.25) & (v > 0.20)
    pc = col.mean() * 100
    segs = []
    if col.sum():
        hist = np.histogram(h[col], bins=12, range=(0, 360))[0] / col.sum() * 100
        segs = [(i * 30, x) for i, x in enumerate(hist) if x >= 5]
    dark = (v > 0.08) & (v < 0.35); bright = v > 0.80
    chroma = a.max(-1) - a.min(-1)
    dk = ((chroma > 0.06) & dark).sum() / max(dark.sum(), 1) * 100
    br = ((chroma > 0.12) & bright).sum() / max(bright.sum(), 1) * 100
    small = Image.fromarray(col.astype(np.uint8) * 255).resize((im.width // 8, im.height // 8), Image.BOX)
    nb = blobs(np.asarray(small) > 127)
    seg = "、".join(f"{a0}—{a0+30}°:{x:.0f}" for a0, x in segs) or "—"
    print(f"| {name} | {pc:.1f} | {s.mean():.3f} | {seg} | {len(segs)} | {dk:.1f} | {br:.1f} | {nb} |")
