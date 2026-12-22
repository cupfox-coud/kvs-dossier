"""metallic_astrolabe : a machined instrument of dark brushed metal waking round a core of light.

Lathe-turned plate, toothed gear ring, three gimbal rings that swing out of the plate, a fan of
anisotropic blades, light shafts through haze, real depth of field and motion blur, lens glow.
Opening O1 of knowledge/07. Palette: --ink = the metal's highlight tone, --primary = the core's
light, --accent = one inlay. --symbols are engraved round the scale ring.

    uv run --project tools python tools/blender_render.py metallic_astrolabe -o <film>/public/astrolabe.mp4 --primary #8fb4d9 --accent #d8432f --seconds 3
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kvs import *

A = args()
S = setup(A)
R = A.rng
T = A.total
world(S, rgb(A.base, 0.02))

steel = metal("steel", rgb(A.ink, 0.22), rough=0.26, brushed=0.3, aniso=0.7, ring=True)
dark = metal("dark", rgb(A.base, 1.2), rough=0.38, brushed=0.25, aniso=0.5, ring=True, seed=3.1)
blade_m = metal("blade", rgb(A.ink, 0.36), rough=0.16, brushed=0.2, aniso=0.9)
inlay = metal("inlay", rgb(A.accent, 0.9), rough=0.25)
core_m = emit("core", rgb(A.primary), 35.0)
sign_m = emit("sign", rgb(A.primary), 6.0)

root = obj("root", None)


def ring(name, r, tube, mat, seg=160, parent=root, flat=1.0):
    bm = bmesh.new()
    # a lathe profile: chamfered rectangle swept round Z
    prof = [(r - tube, -tube * flat), (r + tube, -tube * flat), (r + tube * 1.15, 0), (r + tube, tube * flat), (r - tube, tube * flat), (r - tube * 1.15, 0)]
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        rings.append([bm.verts.new((math.cos(a) * x, math.sin(a) * x, z)) for x, z in prof])
    for i in range(seg):
        a_, b_ = rings[i], rings[(i + 1) % seg]
        for j in range(len(prof)):
            bm.faces.new((a_[j], a_[(j + 1) % len(prof)], b_[(j + 1) % len(prof)], b_[j]))
    o = obj(name, bm, mat, parent)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def gear(name, r, depth, teeth, mat):
    bm = bmesh.new()
    n = teeth * 4
    outer, inner = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r * (1.06 if (i % 4) in (1, 2) else 1.0)
        for z, store in ((depth, outer), (-depth, inner)):
            store.append((bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)), bm.verts.new((math.cos(a) * r * 0.86, math.sin(a) * r * 0.86, z))))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((outer[i][0], outer[j][0], outer[j][1], outer[i][1]))
        bm.faces.new((inner[i][1], inner[j][1], inner[j][0], inner[i][0]))
        bm.faces.new((outer[i][0], inner[i][0], inner[j][0], outer[j][0]))
        bm.faces.new((outer[i][1], outer[j][1], inner[j][1], inner[i][1]))
    return bevel(obj(name, bm, mat, root), 0.006, 2)


# plate, scale ring, gear
plate = ring("plate", 1.2, 0.3, dark, flat=0.1)
scale = ring("scale", 1.72, 0.14, steel, flat=0.45)
g = gear("gear", 2.02, 0.05, 72, dark)
bez = ring("bezel", 2.28, 0.09, steel, flat=1.0)

# ticks inlaid in the scale ring; every 12th in the accent
for i in range(96):
    a = 2 * math.pi * i / 96
    big = i % 12 == 0
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    obj("tick", bm, inlay if big else steel, scale, loc=(math.cos(a) * 1.72, math.sin(a) * 1.72, 0.07), rot=(0, 0, a),
        scale=(0.16 if big else 0.08, 0.014 if big else 0.008, 0.02))

# the film's own signs, engraved as light round the plate
for i, sym in enumerate(A.symbols[:12]):
    a = 2 * math.pi * i / max(1, len(A.symbols[:12])) + 0.3
    text(A, sym, size=0.2, extrude=0.004, material=sign_m, parent=plate, loc=(math.cos(a) * 1.3, math.sin(a) * 1.3, 0.034), rot=(0, 0, a - math.pi / 2))

# blades: a fan that opens like an iris, each one a long faceted wedge
blades = []
NB = 16
for i in range(NB):
    a = 2 * math.pi * i / NB
    bm = bmesh.new()
    L, Wd = 1.55, 0.2
    v = [bm.verts.new(p) for p in ((0.18, 0, 0.0), (L * 0.45, Wd, 0.0), (L, 0, 0.0), (L * 0.45, -Wd, 0.0), (L * 0.42, 0, 0.07))]
    for f in ((0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (0, 3, 2, 1)):
        bm.faces.new([v[k] for k in f])
    piv = obj(f"bladepivot{i}", None, parent=root, rot=(0, 0, a))
    b = obj(f"blade{i}", bm, blade_m, piv, loc=(0, 0, 0.12))
    blades.append((piv, b, a))
    # folded shut (stacked, tilted) -> open flat; staggered, arriving on eased keys
    t0 = int(T * 0.08) + i % 4 * 2
    key(b, "rotation_euler", 1, (0, math.radians(-78), math.radians(40)))
    key(b, "rotation_euler", t0, (0, math.radians(-78), math.radians(40)))
    key(b, "rotation_euler", t0 + int(T * 0.3), (0, math.radians(-6), 0), "BACK", "EASE_OUT")
    key(b, "rotation_euler", T, (0, math.radians(-2), math.radians(-3)), "SINE", "EASE_IN_OUT")

# gimbal rings swing out of the plate
for i, (r, tilt, yaw) in enumerate(((2.55, 62, 20), (2.78, -48, 75), (3.0, 28, 140))):
    hold = obj(f"gimbal{i}", None, parent=root, rot=(0, 0, math.radians(yaw)))
    gr = ring(f"gring{i}", r, 0.035, steel, parent=hold, flat=1.0)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=0.07)
    smooth(obj("bead", bm, inlay if i == 1 else steel, gr, loc=(r, 0, 0)))
    t0 = int(T * (0.18 + 0.1 * i))
    key(gr, "rotation_euler", 1, (0, 0, 0))
    key(gr, "rotation_euler", t0, (0, 0, 0))
    key(gr, "rotation_euler", t0 + int(T * 0.34), (math.radians(tilt), 0, math.radians(30)), "EXPO", "EASE_OUT")
    key(gr, "rotation_euler", T, (math.radians(tilt * 1.08), 0, math.radians(42)), "SINE", "EASE_IN_OUT")

# turning: gear and scale counter-rotate, slam then creep
for o_, turn in ((g, 0.9), (scale, -0.5), (plate, 0.25)):
    key(o_, "rotation_euler", 1, (0, 0, 0))
    key(o_, "rotation_euler", int(T * 0.45), (0, 0, turn), "EXPO", "EASE_OUT")
    key(o_, "rotation_euler", T, (0, 0, turn * 1.18), "SINE", "EASE_IN_OUT")

# core of light: a small sun behind the hub; the blades cut it into shafts
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=0.16)
core = obj("core", bm, core_m, root, loc=(0, 0, -0.35))
lamp = point_light("corelamp", (0, 0, -0.5), rgb(A.primary), 30, 0.12)
lamp.parent = root
for o_, path, lo, hi in ((lamp.data, "energy", 10.0, 900.0),):
    o_.energy = lo
    o_.keyframe_insert("energy", frame=1)
    o_.energy = lo
    o_.keyframe_insert("energy", frame=int(T * 0.12))
    o_.energy = hi
    o_.keyframe_insert("energy", frame=int(T * 0.5))
    o_.energy = hi * 0.8
    o_.keyframe_insert("energy", frame=T)
key(core, "scale", 1, (0.2, 0.2, 0.2))
key(core, "scale", int(T * 0.12), (0.2, 0.2, 0.2))
key(core, "scale", int(T * 0.5), (1, 1, 1), "EXPO", "EASE_OUT")
key(core, "scale", T, (1.06, 1.06, 1.06), "SINE", "EASE_IN_OUT")

fog(40.0, 0.0035, 0.85)
back = area_light("back", (-0.6, 5.5, -2.2), (math.radians(-104), 0, 0), 1.6, rgb(A.primary), 420)
back.data.spread = math.radians(40)

# studio: a long cold strip above (the brushed highlight), a warm kicker, a dim fill
area_light("key", (-3.2, -2.4, 5.2), (math.radians(28), math.radians(-30), 0), 7.0, rgb(A.ink), 260, 0.3)
area_light("kick", (4.6, 2.6, 2.0), (math.radians(-60), math.radians(62), 0), 2.2, rgb(A.accent), 300, 0.3)
area_light("fill", (0.5, -5.5, 1.2), (math.radians(78), 0, 0), 5.0, rgb(A.primary), 14)

root.rotation_euler = (math.radians(34), math.radians(-10), math.radians(-14))
cam, tgt, foc = camera(S, (1.0, -12.5, 3.6), (0.0, 0.0, 0.0), lens=60, fstop=0.9, focus=(0.3, -1.3, 0.75))
key(cam, "location", 1, (4.2, -15.5, 5.2))
key(cam, "location", int(T * 0.5), (1.2, -12.6, 3.7), "EXPO", "EASE_OUT")
key(cam, "location", T, (0.4, -11.9, 3.4), "SINE", "EASE_IN_OUT")
finish(A, S)
