# ribbon_render.py —— 只用 numpy 的小渲染器：把「管子」（沿一条空间曲线走的圆截面）和「薄带」（沿曲线走的扁截面，可以拧）
# 渲成深度和法线，再按反射方向出颜色。不算真的反射：按反射方向朝「光轴」的仰角，分档出平色，或者出连续的明暗；外沿一圈掠射的白。
# 办法：沿曲线密密地盖一串球（管）或一串立着的扁椭球（带），深度缓冲取最近的；法线按截面算，所以面是顺的。
# 正交投影；屏幕坐标 x 向右、y 向下、z 朝看的人。不开三维软件，1000×1000 的一件几秒到几十秒、几十到几百兆内存。
#
# 用法（当模块用；函数和色档的名字是中文的）：
#   import runpy; G = runpy.run_path("scripts/ribbon_render.py")
#   B = G["缓冲"](宽 * ss, 高 * ss)                                   # ss = 超采样倍数（2 或 3）
#   G["入"](B, 模, G["旋"](rx, ry, rz), 倍 * ss, 心x * ss, 心y * ss, z偏 * ss, 号)   # 把一个模型放进去；模 = 下面 模_* 的返回
#   图 = G["缩"](G["着色"](B, 档=G["连铬"], 掠=0.16), ss)             # RGBA（uint8），再自己合到画面上
#   一步到位的写法：G["渲"](模, 宽, 高, 倍, 转=(rx, ry, rz), ss=2, 档=…)
# 档有两种：一张表 [(仰角下限, 颜色), …] 出几档平色（只印墨就写 [(0.03, 白), (-2.0, 墨)]；一个平色的剪影写 [(-2.0, 颜色)]）；
#           一个字典 {"天顶":…, "地":…, "脚":…, "灯":(仰角, 半宽)} 出连续的明暗（地平线那一刀是硬的）。
# 着色的别的参数：掠 = 外沿多宽算掠射（出掠色，默认白）；描 = 管子叠着管子的地方在后面那根上画的线；外描 = 整个形外面再包一圈线（落在形外）。
# 模型：模_拧（拧成 8 字的粗管）、模_绕、模_编、模_交、模_张（圆管一类）；模_扭圈、模_带圈、模_拧带、模_螺带、模_片（薄带一类）；模_断环。
#       自己的曲线：带 = [("带", 点(N,3), 带向(点, 起向, 扭), 半宽或 (N,) 的数组, 半厚, 是否闭合)]；管 = [(点(N,3), 半径, 是否闭合)]。
# 直接运行本文件会渲三样、各两种印法，存成 ribbon_demo.jpg，当自检。
import numpy as np
from PIL import Image

墨 = (24, 18, 18); 白 = (250, 248, 244); 纸 = (236, 235, 232); 银 = (198, 200, 206); 银深 = (169, 172, 180)
钴 = (32, 48, 228); 深蓝 = (18, 28, 156); 玫 = (255, 41, 73)


def 旋(rx=0.0, ry=0.0, rz=0.0):
    """绕 x、y、z 轴依次转（度），返回 3×3 矩阵。"""
    a, b, c = np.radians([rx, ry, rz])
    Rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def 投(P, M, 倍, cx, cy):
    """模型坐标（y 向上）→ 屏幕像素（y 向下）。P:(N,3)；M: 旋转矩阵；倍: 一个模型单位是几个像素。"""
    Q = np.asarray(P, np.float64) @ M.T
    return np.stack([cx + Q[:, 0] * 倍, cy - Q[:, 1] * 倍, Q[:, 2] * 倍], 1)


def _重采样(P, 步, 闭=False):
    if 闭:
        P = np.vstack([P, P[:1]])
    d = np.linalg.norm(np.diff(P, axis=0), axis=1)
    s = np.concatenate([[0.0], np.cumsum(d)])
    n = max(2, int(s[-1] / 步) + 1)
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1)


class 缓冲:
    def __init__(self, w, h):
        self.w, self.h = int(w), int(h)
        self.z = np.full((self.h, self.w), -1e9, np.float32)
        self.nx = np.zeros((self.h, self.w), np.float32)
        self.ny = np.zeros((self.h, self.w), np.float32)
        self.nz = np.zeros((self.h, self.w), np.float32)
        self.号 = np.zeros((self.h, self.w), np.int16)

    def 管(self, P, r, 号=1, 闭=False, 步比=0.05):
        """P:(N,3) 屏幕像素；r: 半径（像素，一个数）。闭=True 时首尾接上。"""
        r = float(r)
        Q = _重采样(np.asarray(P, np.float64), max(0.5, r * 步比), 闭)
        T = np.gradient(Q, axis=0)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        w, h = self.w, self.h
        r2 = r * r
        for (cx, cy, cz), (tx, ty, tz) in zip(Q, T):
            x0 = max(0, int(np.floor(cx - r))); x1 = min(w, int(np.ceil(cx + r)) + 1)
            y0 = max(0, int(np.floor(cy - r))); y1 = min(h, int(np.ceil(cy + r)) + 1)
            if x0 >= x1 or y0 >= y1:
                continue
            dx = (np.arange(x0, x1, dtype=np.float32) + 0.5 - cx)[None, :]
            dy = (np.arange(y0, y1, dtype=np.float32) + 0.5 - cy)[:, None]
            d2 = dx * dx + dy * dy
            dz = np.sqrt(np.maximum(r2 - d2, 0.0))
            z = (cz + dz).astype(np.float32)
            zs = self.z[y0:y1, x0:x1]
            m = (d2 < r2) & (z > zs)
            if not m.any():
                continue
            # 去掉切向的那一份 → 管子的法线
            k = dx * tx + dy * ty + dz * tz
            vx = dx - k * tx; vy = dy - k * ty; vz = dz - k * tz
            n = np.sqrt(vx * vx + vy * vy + vz * vz) + 1e-9
            zs[m] = z[m]
            self.nx[y0:y1, x0:x1][m] = (vx / n)[m]
            self.ny[y0:y1, x0:x1][m] = (vy / n)[m]
            self.nz[y0:y1, x0:x1][m] = (vz / n)[m]
            self.号[y0:y1, x0:x1][m] = 号

    def 带(self, P, Wd, 半宽, 半厚, 号=1, 闭=False, 卷边=True):
        """薄带：P:(N,3) 屏幕像素；Wd:(N,3) 带的宽度方向（屏幕坐标的单位向量，和走向垂直）；
        半宽：一个数或 (N,) 的数组（像素，两头收尖就给数组）；半厚：像素。"""
        P = np.asarray(P, np.float64); Wd = np.asarray(Wd, np.float64)
        a_in = np.broadcast_to(np.asarray(半宽, np.float64), (len(P),)).copy()
        if 闭:
            P = np.vstack([P, P[:1]]); Wd = np.vstack([Wd, Wd[:1]]); a_in = np.append(a_in, a_in[0])
        d = np.linalg.norm(np.diff(P, axis=0), axis=1)
        s = np.concatenate([[0.0], np.cumsum(d)])
        b = float(半厚); c = max(2.0, b * 1.6); 步 = max(0.6, c / 3.0)
        n = max(2, int(s[-1] / 步) + 1)

        def 采(n):
            t = np.linspace(0, s[-1], n)
            Q = np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1)
            Wq = np.stack([np.interp(t, s, Wd[:, k]) for k in range(3)], 1)
            aq = np.interp(t, s, a_in)
            T = np.gradient(Q, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
            Wq -= T * (Wq * T).sum(1, keepdims=True); Wq /= np.maximum(np.linalg.norm(Wq, axis=1, keepdims=True), 1e-9)
            return Q, Wq, aq, T
        Q, Wq, aq, T = 采(n)
        # 带子拧得快的地方，相邻两章在带边上会错开：按错开的量加密（不然带边上漏点）
        错 = (np.linalg.norm(np.diff(Wq, axis=0), axis=1) * np.maximum(aq[1:], aq[:-1])).max() if n > 2 else 0.0
        if 错 > 0.35:
            n = int(n * min(14.0, 错 / 0.35)) + 1
            Q, Wq, aq, T = 采(n)
        U = np.cross(T, Wq)
        w, h = self.w, self.h
        for i in range(n):
            a = aq[i]
            if a < 0.4:
                continue
            a = max(a, b)
            cx, cy, cz = Q[i]; tv = T[i]; wv = Wq[i]; uv = U[i]
            ex = np.sqrt(c * c * tv[0] ** 2 + a * a * wv[0] ** 2 + b * b * uv[0] ** 2)
            ey = np.sqrt(c * c * tv[1] ** 2 + a * a * wv[1] ** 2 + b * b * uv[1] ** 2)
            x0 = max(0, int(np.floor(cx - ex))); x1 = min(w, int(np.ceil(cx + ex)) + 1)
            y0 = max(0, int(np.floor(cy - ey))); y1 = min(h, int(np.ceil(cy + ey)) + 1)
            if x0 >= x1 or y0 >= y1:
                continue
            A = np.outer(tv, tv) / (c * c) + np.outer(wv, wv) / (a * a) + np.outer(uv, uv) / (b * b)
            dx = (np.arange(x0, x1, dtype=np.float32) + 0.5 - cx)[None, :]
            dy = (np.arange(y0, y1, dtype=np.float32) + 0.5 - cy)[:, None]
            Bq = A[0, 2] * dx + A[1, 2] * dy
            Cq = A[0, 0] * dx * dx + 2 * A[0, 1] * dx * dy + A[1, 1] * dy * dy - 1.0
            disc = Bq * Bq - A[2, 2] * Cq
            ok = disc > 0
            if not ok.any():
                continue
            dz = (-Bq + np.sqrt(np.maximum(disc, 0))) / A[2, 2]
            z = (cz + dz).astype(np.float32)
            zs = self.z[y0:y1, x0:x1]
            m = ok & (z > zs)
            if not m.any():
                continue
            # 法线不取椭球自己的（那样沿着带子一章一章会有起伏），取「带的截面那个椭圆」在这一点的法线：只看横向位置
            wl = dx * wv[0] + dy * wv[1] + dz * wv[2]
            ul = dx * uv[0] + dy * uv[1] + dz * uv[2]
            kw = wl / (a * a)
            ku = np.sqrt(np.clip(1.0 - (wl / a) ** 2, 0.0, 1.0)) / b * np.where(ul < 0, -1.0, 1.0)
            gx = kw * wv[0] + ku * uv[0]; gy = kw * wv[1] + ku * uv[1]; gz = kw * wv[2] + ku * uv[2]
            nn = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9
            zs[m] = z[m]
            self.nx[y0:y1, x0:x1][m] = (gx / nn)[m]
            self.ny[y0:y1, x0:x1][m] = (gy / nn)[m]
            self.nz[y0:y1, x0:x1][m] = (gz / nn)[m]
            self.号[y0:y1, x0:x1][m] = 号
        if 卷边:
            for sg in (1.0, -1.0):
                E = Q + Wq * (np.maximum(aq, b) - b * 0.6)[:, None] * sg
                keep = aq >= 0.4
                if keep.sum() > 2:
                    self.管(E[keep], b * 1.05, 号=号 + 1000, 闭=False, 步比=0.3)

    def 有(self):
        return self.z > -1e8


def _最大(a, r):
    """方窗最大值（半径 r 像素），分两个方向做。"""
    out = a.copy()
    for s in range(1, r + 1):
        out[:, s:] = np.maximum(out[:, s:], a[:, :-s]); out[:, :-s] = np.maximum(out[:, :-s], a[:, s:])
    b = out.copy()
    for s in range(1, r + 1):
        out[s:, :] = np.maximum(out[s:, :], b[:-s, :]); out[:-s, :] = np.maximum(out[:-s, :], b[s:, :])
    return out


def _方均(a, r):
    """方窗求和（半径 r），用积分图。"""
    h, w = a.shape
    c = np.zeros((h + 1, w + 1), np.float64); c[1:, 1:] = np.cumsum(np.cumsum(a, 0, dtype=np.float64), 1)
    y0 = np.clip(np.arange(h) - r, 0, h); y1 = np.clip(np.arange(h) + r + 1, 0, h)
    x0 = np.clip(np.arange(w) - r, 0, w); x1 = np.clip(np.arange(w) + r + 1, 0, w)
    return (c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]).astype(np.float32)


def 匀法线(B, r=2):
    """把每一件（同一个号）自己面上的法线抹匀一点（方窗半径 r，缓冲自己的像素）：去掉一章一章盖出来的小台阶。
    带子的卷边（号 ≥ 1000）不抹，亮边才留得住。直接改 B。"""
    if r <= 0:
        return B
    有 = B.有()
    nx, ny, nz = B.nx.copy(), B.ny.copy(), B.nz.copy()
    for k in np.unique(B.号[有]):
        if k >= 1000:
            continue
        m = 有 & (B.号 == k)
        ys, xs = np.where(m)
        y0, y1, x0, x1 = max(0, ys.min() - r), min(B.h, ys.max() + r + 1), max(0, xs.min() - r), min(B.w, xs.max() + r + 1)
        mm = m[y0:y1, x0:x1]; mf = mm.astype(np.float32)
        den = np.maximum(_方均(mf, r), 1e-6)
        ax = _方均(B.nx[y0:y1, x0:x1] * mf, r) / den
        ay = _方均(B.ny[y0:y1, x0:x1] * mf, r) / den
        az = _方均(B.nz[y0:y1, x0:x1] * mf, r) / den
        nn = np.sqrt(ax * ax + ay * ay + az * az) + 1e-9
        nx[y0:y1, x0:x1][mm] = (ax / nn)[mm]; ny[y0:y1, x0:x1][mm] = (ay / nn)[mm]; nz[y0:y1, x0:x1][mm] = (az / nn)[mm]
    B.nx, B.ny, B.nz = nx, ny, nz
    return B


# 档：从上往下，每一档是（仰角下限, 颜色）；仰角是反射方向和「光轴」的点积，1 是正对光轴、-1 是背对。
灰铬 = [(0.74, 银深), (0.36, 银), (0.04, 白), (-0.62, 墨), (-2.0, 银深)]
蓝铬 = [(0.74, 钴), (0.36, 银), (0.04, 白), (-0.62, 墨), (-2.0, 深蓝)]            # 蓝天底下的铬（天顶钴蓝、脚下深蓝）
夜铬 = [(0.74, 银深), (0.36, 银), (0.04, 白), (-0.62, 深蓝), (-2.0, 钴)]          # 放在墨底上用：暗的那一面是深蓝，不和底混在一起


def 着色(B, 档=灰铬, 光轴=(-0.42, 0.80, 0.42), 掠=0.24, 掠色=白, 描=0, 描色=墨, 描差=None, 外描=0, 匀=0):
    """按反射方向出平色。描 = 管子叠着管子的地方（深度一跳）在后面那根上画的墨线粗（像素，0 不画）；
    外描 = 整个形最外面再包一圈墨线的粗（像素，0 不画，落在形外面）。返回 RGBA uint8。"""
    if 匀 > 0 and not getattr(B, '_匀过', False):
        匀法线(B, int(匀)); B._匀过 = True
    有 = B.有()
    nx, ny, nz = B.nx, B.ny, B.nz
    rx = 2 * nz * nx; ry = -(2 * nz * ny); rz = 2 * nz * nz - 1          # 反射方向；ry 取「向上为正」
    u = np.asarray(光轴, np.float32); u = u / np.linalg.norm(u)
    e = rx * u[0] + ry * u[1] + rz * u[2]
    out = np.zeros((B.h, B.w, 4), np.uint8)
    rgb = np.zeros((B.h, B.w, 3), np.uint8)
    if isinstance(档, dict):
        # 连续的铬：天从地平线的白往天顶暗下去，地从地平线的墨往脚下亮起来，中间一刀是硬的；另有一道窄的灯
        天顶, 地, 脚 = [np.asarray(c, np.float32) for c in (档.get("天顶", (120, 124, 134)), 档.get("地", 墨), 档.get("脚", (120, 124, 134)))]
        白_ = np.asarray(档.get("白", 白), np.float32)
        线 = 档.get("线", 0.03)
        up = np.clip((e - 线) / (1 - 线), 0, 1) ** 档.get("天幂", 0.75)
        dn = np.clip((-e - 线) / (1 - 线), 0, 1) ** 档.get("地幂", 1.6)
        c_up = 白_[None, None, :] * (1 - up[..., None]) + 天顶[None, None, :] * up[..., None]
        c_dn = 地[None, None, :] * (1 - dn[..., None]) + 脚[None, None, :] * dn[..., None]
        col = np.where((e > 0)[..., None], c_up, c_dn)
        灯 = 档.get("灯")                                    # (仰角, 半宽)：一道窄的白灯
        if 灯:
            g = np.clip(1 - np.abs(e - 灯[0]) / 灯[1], 0, 1)[..., None]
            col = col * (1 - g) + 白_[None, None, :] * g
        rgb[有] = np.clip(col, 0, 255).astype(np.uint8)[有]
    else:
        done = np.zeros((B.h, B.w), bool)
        for 限, 色 in 档:
            m = 有 & ~done & (e > 限)
            rgb[m] = 色; done |= m
    rgb[有 & (nz < 掠)] = 掠色
    if 描 > 0:
        # 只在「前面另有一根管子」的地方画：深度的跳要比这块面自己的坡度解释得了的更大（管子自己的外沿不算）
        zf = np.where(有, B.z, -1e9).astype(np.float32)
        zm = _最大(zf, int(描))
        坡 = np.sqrt(np.maximum(1 - nz * nz, 0)) / np.maximum(nz, 0.12)
        差 = (描差 if 描差 is not None else 描 * 1.2) + 描 * 1.5 * 坡
        rgb[有 & (zm - zf > 差) & (zm > -1e8)] = 描色
    out[..., :3] = rgb
    out[..., 3] = 有 * 255
    if 外描 > 0:
        外 = _最大(有.astype(np.float32), int(外描)) > 0.5
        圈 = 外 & ~有
        out[圈, :3] = 描色; out[圈, 3] = 255
    return out


def 缩(rgba, ss):
    """把超采样的 RGBA 缩回去（先乘透明度再缩，边上不带黑）。"""
    a = rgba[..., 3:4].astype(np.float32) / 255
    p = rgba[..., :3].astype(np.float32) * a
    h, w = rgba.shape[:2]
    h2, w2 = h // ss, w // ss
    p = p[:h2 * ss, :w2 * ss].reshape(h2, ss, w2, ss, 3).mean((1, 3))
    a = a[:h2 * ss, :w2 * ss].reshape(h2, ss, w2, ss, 1).mean((1, 3))
    rgb = np.where(a > 1e-4, p / np.maximum(a, 1e-4), 0)
    return np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)


# ---------------- 五个模型：都是从「一根绳」的五个动作来的 ----------------
def 模_绕(n=6000, R=1.0, r=0.40, q=11):
    """绕：一根绳绕着一个环一圈圈缠过去（环面上的螺线）。返回 [(点, 管半径, 闭)]。"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    x = (R + r * np.cos(q * t)) * np.cos(t); y = (R + r * np.cos(q * t)) * np.sin(t); z = r * np.sin(q * t)
    return [(np.stack([x, y, z], 1), 0.085, True)]


def 模_拧(n=3000, a=1.25, b=0.62, c=0.34):
    """拧：一个绳圈拧半圈成 8 字，交叉处一根在上一根在下。"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    x = a * np.sin(t); y = b * np.sin(2 * t); z = c * np.cos(t)
    return [(np.stack([x, y, z], 1), 0.20, True)]


def 模_编(n=2400, 长=6.0, a=0.52, b=0.24, 圈=4.0):
    """编：三股绳编成辫（竖着的长条）。"""
    out = []
    t = np.linspace(0, 2 * np.pi * 圈, n)
    for i in range(3):
        ph = 2 * np.pi * i / 3
        x = a * np.sin(t + ph); z = b * np.sin(2 * (t + ph)); y = (t / t[-1] - 0.5) * 长
        out.append((np.stack([x, y, z], 1), 0.23, False))
    return out


def 模_交(n=900, 根=3, 距=1.0, 幅=0.26, 长=5.0):
    """交：横竖各几根绳一上一下地交（平纹），是「交叉点」的放大。"""
    out = []
    s = np.linspace(-长 / 2, 长 / 2, n)
    for i in range(根):
        o = (i - (根 - 1) / 2) * 距
        sg = 1 if i % 2 == 0 else -1
        z = sg * 幅 * np.cos(np.pi * s / 距 + (np.pi if 根 % 2 == 0 else 0) * 0)
        out.append((np.stack([s, np.full(n, o), z], 1), 0.25, False))
        out.append((np.stack([np.full(n, o), s, -z], 1), 0.25, False))
    return out


def 模_张(根=30, R=1.0, 高=2.2, 拧=115.0, n=40):
    """张：两个环之间张着一圈直的绳，一头拧过去一个角度，直线围成一个收腰的面（单叶双曲面）。"""
    out = []
    th = np.linspace(0, 2 * np.pi, 400, endpoint=False)
    for y in (-高 / 2, 高 / 2):
        out.append((np.stack([R * np.cos(th), np.full(400, y), R * np.sin(th)], 1), 0.075, True))
    for i in range(根):
        a0 = 2 * np.pi * i / 根; a1 = a0 + np.radians(拧)
        p0 = np.array([R * np.cos(a0), -高 / 2, R * np.sin(a0)]); p1 = np.array([R * np.cos(a1), 高 / 2, R * np.sin(a1)])
        k = np.linspace(0, 1, n)[:, None]
        out.append((p0 * (1 - k) + p1 * k, 0.018, False))
    return out


# 连续的铬（照仓库 skill 的试色调到这张的颜色里）：中性灰；「靠蓝」的那一套脚下映一点蓝
连铬 = {"天顶": (118, 122, 132), "地": 墨, "脚": (133, 138, 148), "灯": (0.62, 0.05)}
连铬蓝 = {"天顶": (118, 122, 132), "地": 墨, "脚": 钴, "灯": (0.62, 0.05)}
连铬夜 = {"天顶": (133, 138, 148), "地": 深蓝, "脚": 钴, "灯": (0.62, 0.05)}


def 带向(P, 起向=(0, 0, 1), 扭=0.0, 闭=False):
    """沿曲线 P（模型坐标）求带的宽度方向：从 起向 出发顺着曲线平移过去（不自己打转），再按 扭 转。
    扭：一个数（全程总共转多少度，均匀地转）或 (N,) 的数组（每一点转到多少度）。"""
    P = np.asarray(P, np.float64); n = len(P)
    T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12)
    w = np.asarray(起向, np.float64); w = w - T[0] * (w @ T[0]); w /= np.linalg.norm(w)
    W = np.zeros_like(P); W[0] = w
    for i in range(1, n):
        w = w - T[i] * (w @ T[i]); w /= max(np.linalg.norm(w), 1e-12); W[i] = w
    if 闭:                                                   # 首尾对不上的那一点角度摊到全程
        u0 = np.cross(T[0], W[0])
        差 = np.arctan2(W[-1] @ u0, W[-1] @ W[0])
        扭 = np.asarray(扭, np.float64) if np.ndim(扭) else np.linspace(0, float(扭), n)
        扭 = 扭 - np.degrees(差) * np.linspace(0, 1, n)
    ang = np.radians(np.asarray(扭, np.float64) if np.ndim(扭) else np.linspace(0, float(扭), n))
    U = np.cross(T, W)
    return W * np.cos(ang)[:, None] + U * np.sin(ang)[:, None]


def 模_带圈(a=1.0, b=0.62, c=0.30, 扭=180.0, 宽=0.16, 厚=0.014, n=900, 相=0.0):
    """一个绳圈做成的薄带：椭圆的圈带一点马鞍形的起伏（一条连续曲线），带面顺着走的时候转 扭 度。返回 [("带", 点, 宽向, 半宽, 半厚, 闭)]。"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False) + 相
    P = np.stack([a * np.cos(t), b * np.sin(t), c * np.sin(2 * t)], 1)
    return [("带", P, 带向(P, (0, 0, 1), 扭, True), 宽, 厚, True)]


def 模_片(半径=1.0, 起=0.0, 止=70.0, 升=0.25, 宽=0.20, 厚=0.012, 扭=40.0, n=260, 尖=0.8):
    """一片弯的薄片：一段圆弧（起、止是度数），两头收尖，稍微带一点螺旋的升和带面的扭。"""
    k = np.linspace(0, 1, n); t = np.radians(起 + (止 - 起) * k)
    P = np.stack([半径 * np.cos(t), 半径 * np.sin(t), 升 * (k - 0.5)], 1)
    w = 宽 * np.sin(np.pi * k) ** 尖
    return [("带", P, 带向(P, (0, 0, 1), 扭), w, 厚, False)]


def 模_螺带(圈=4.0, 半径=0.55, 长=4.0, 宽=0.20, 厚=0.014, n=1400, 扭=0.0):
    """一条薄带绕着一根轴一圈圈缠上去（轴是 y）：绕在手指上的绳。"""
    t = np.linspace(0, 2 * np.pi * 圈, n)
    P = np.stack([半径 * np.cos(t), (t / t[-1] - 0.5) * 长, 半径 * np.sin(t)], 1)
    Wd = np.stack([np.zeros(n), np.ones(n), np.zeros(n)], 1)       # 带面贴着圆柱：宽度方向沿着轴
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    Wd = Wd - T * (Wd * T).sum(1, keepdims=True); Wd /= np.linalg.norm(Wd, axis=1, keepdims=True)
    return [("带", P, Wd, 宽, 厚, False)]


def 模_断环(半径=1.0, 段=((10, 150), (165, 300)), 粗=0.012, n=200):
    """一个断开的细环（留着开口）：几段圆弧的细管。"""
    out = []
    for a0, a1 in 段:
        t = np.radians(np.linspace(a0, a1, n))
        out.append((np.stack([半径 * np.cos(t), 半径 * np.sin(t), np.zeros(n)], 1), 粗, False))
    return out


def 模_扭圈(a=1.0, b=0.66, c=0.34, a3=0.22, b2=0.20, c3=0.20, 相=(0.0, 0.7, 1.9), 扭=540.0, 宽=0.17, 鼓=0.45, 厚=0.014, n=1300):
    """一个拧得厉害的绳圈做成的薄带：圈本身是歪的（基本的椭圆上叠了两三倍频的起伏，像一个没拉平的绳圈），
    带面顺着走的时候转 扭 度（180 的整数倍才接得上），带的宽窄也跟着鼓一下收一下（鼓 = 宽窄变化的比例）。"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    P = np.stack([a * np.cos(t) + a3 * np.cos(3 * t + 相[0]),
                  b * np.sin(t) + b2 * np.sin(2 * t + 相[1]),
                  c * np.sin(2 * t) + c3 * np.sin(3 * t + 相[2])], 1)
    w = 宽 * (1 + 鼓 * np.sin(2 * t + 相[1] * 2))
    return [("带", P, 带向(P, (0, 0, 1), 扭, True), w, 厚, True)]


def 模_拧带(长=8.0, 圈=3.5, 宽=0.62, 厚=0.02, 波=0.18, 相=0.0, 鼓=0.25, n=1600):
    """一条带子沿着一根直的轴（x）一路拧过去（圈 = 拧几整圈），轴线自己也带一点上下的波；宽窄跟着鼓一下收一下。"""
    k = np.linspace(0, 1, n); x = (k - 0.5) * 长
    P = np.stack([x, 波 * np.sin(2 * np.pi * 圈 * k * 0.5 + 相), 波 * 0.6 * np.cos(2 * np.pi * 圈 * k * 0.5 + 相)], 1)
    ang = 2 * np.pi * 圈 * k + 相
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    Wd = np.stack([np.zeros(n), np.cos(ang), np.sin(ang)], 1)
    Wd = Wd - T * (Wd * T).sum(1, keepdims=True); Wd /= np.linalg.norm(Wd, axis=1, keepdims=True)
    w = 宽 * (1 + 鼓 * np.sin(2 * np.pi * 圈 * k * 0.5 + 相 + 1.0))
    return [("带", P, Wd, w, 厚, False)]


def 入(B, 模, M, 倍, cx, cy, dz=0.0, 号=1, 粗=1.0):
    """把一个模型（管或者带）投到缓冲里。倍、cx、cy、dz 都是缓冲自己的像素。"""
    for it in 模:
        if isinstance(it[0], str):
            _, P, Wd, 宽, 厚, 闭 = it
            Q = 投(P, M, 倍, cx, cy); Q[:, 2] += dz
            Ws = np.asarray(Wd, np.float64) @ M.T; Ws[:, 1] *= -1
            B.带(Q, Ws, np.asarray(宽, np.float64) * 倍 * 粗, max(1.2, 厚 * 倍), 号=号, 闭=闭)
        else:
            P, r, 闭 = it
            Q = 投(P, M, 倍, cx, cy); Q[:, 2] += dz
            B.管(Q, r * 倍 * 粗, 号=号, 闭=闭)
        号 += 1
    return 号


def 渲(模, 宽, 高, 倍, 转=(0, 0, 0), 心=None, ss=2, 粗=1.0, **着色参):
    """一步到位：模 = 上面 模_* 的返回；宽高、倍、心 都按成品像素写；返回缩好的 RGBA。"""
    B = 缓冲(宽 * ss, 高 * ss)
    M = 旋(*转)
    cx, cy = (心 if 心 else (宽 / 2, 高 / 2))
    入(B, 模, M, 倍 * ss, cx * ss, cy * ss, 0.0, 1, 粗)
    参 = dict(着色参)
    for k in ("描", "外描"):
        if k in 参:
            参[k] = int(round(参[k] * ss))
    return 缩(着色(B, **参), ss)


if __name__ == "__main__":
    # 自检：渲三样（拧成 8 字的粗管、拧了一圈半的带圈、沿直轴拧过去的带子），各出两种印法，拼成一张。
    import sys, time
    出 = sys.argv[1] if len(sys.argv) > 1 else "."
    t0 = time.time()
    片 = []
    for 模, 倍, 转 in [(模_拧(), 150, (20, 25, -18)), (模_扭圈(), 170, (52, -20, 10)), (模_拧带(长=6.0, 圈=2.5), 76, (18, 0, 0))]:
        for 档, 底, 参 in [(连铬, 墨, dict(掠=0.16)), ([(0.03, 白), (-2.0, 墨)], 白, dict(掠=0.0, 外描=2))]:
            im = 渲(模, 480, 480, 倍, 转, ss=2, 档=档, **参)
            bg = Image.new("RGBA", (480, 480), 底 + (255,))
            bg.alpha_composite(Image.fromarray(im, "RGBA"))
            片.append(bg.convert("RGB"))
    板 = Image.new("RGB", (480 * 3, 480 * 2), 纸)
    for i, im in enumerate(片):
        板.paste(im, ((i // 2) * 480, (i % 2) * 480))
    板.save(出 + "/ribbon_demo.jpg", quality=90)
    print("渲了三样，各两种印法：", 出 + "/ribbon_demo.jpg", "用时", round(time.time() - t0, 1), "秒")
