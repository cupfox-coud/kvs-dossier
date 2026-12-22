"""glass_shard_swarm : thick slabs of glass, each engraved with one sign of the film's notation, burst apart.

Real refraction and bevel highlights, emissive engraving, strips of studio light mirrored in every slab,
points of light far behind that the shallow depth of field turns into discs. Opening O3 of knowledge/07,
or a transition. Palette: --primary = the engraving's light, --accent = one warm strip, --ink = glass tint.
--symbols = the film's own signs (the default digits are filler).

    uv run --project tools python tools/blender_render.py glass_shard_swarm -o <film>/public/shards.mp4 --symbols "刹,那,斩" --seconds 2.5
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kvs import *

A = args()
S = setup(A)
R = A.rng
T = A.total
world(S, rgb(A.base, 0.03))
syms = A.symbols or list("0123456789")

tint = tuple(0.86 + 0.14 * c for c in rgb(A.ink)[:3]) + (1,)
glass_m = glass("glass", tint, rough=0.015, ior=1.52, dispersion=0.25)
frost_m = glass("frost", tint, rough=0.22, ior=1.5)
sign_m = emit("sign", rgb(A.primary), 26.0)
sign_hot = emit("sign_hot", rgb(A.accent), 30.0)

N = 64
hero = None
for i in range(N):
    w, h, d = R.uniform(0.55, 1.15), R.uniform(0.7, 1.5), R.uniform(0.09, 0.2)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if i % 3 == 1:  # a broken corner: slice the slab with a plane
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(R.uniform(0.1, 0.3), R.uniform(0.1, 0.3), 0),
                               plane_no=(R.uniform(0.5, 1), R.uniform(0.5, 1), R.uniform(-0.2, 0.2)), clear_outer=True)
        bmesh.ops.holes_fill(bm, edges=bm.edges[:])
    slab = obj(f"slab{i}", bm, frost_m if i % 7 == 3 else glass_m, scale=(w, d, h))
    bevel(slab, 0.012, 3)
    # the sign sits inside the glass, a hair behind the front face
    t = text(A, syms[i % len(syms)], size=0.55 * min(w / 0.8, h / 1.0), extrude=0.01, material=sign_hot if i % 9 == 4 else sign_m, parent=slab,
             loc=(0, 0.0, 0), rot=(math.radians(90), 0, 0))
    t.scale = (1 / w, 1 / h, 1 / d * 0.6)
    # destination: a deep field round the lens axis; the first slab lands sharp, near the focus
    if i == 0:
        end, er = Vector((-0.35, 0.0, 0.1)), (math.radians(10), math.radians(-8), math.radians(-24))
        hero = slab
    else:
        ang, rad = R.uniform(0, 2 * math.pi), R.uniform(1.1, 4.4)
        end = Vector((math.cos(ang) * rad * 1.45, R.uniform(-4.0, 10.0), math.sin(ang) * rad * 0.8))
        er = (R.uniform(-1.2, 1.2), R.uniform(-1.2, 1.2), R.uniform(-1.6, 1.6))
    start = Vector((R.uniform(-0.15, 0.15), 6.0 + R.uniform(-0.3, 0.3), R.uniform(-0.15, 0.15)))
    drift = end + (end - start).normalized() * 0.5
    t0 = 1 + (i % 5)
    key(slab, "location", 1, start)
    key(slab, "location", t0, start)
    key(slab, "location", t0 + int(T * 0.42), end, "EXPO", "EASE_OUT")
    key(slab, "location", T, drift, "SINE", "EASE_IN_OUT")
    key(slab, "rotation_euler", 1, (R.uniform(-3, 3), R.uniform(-3, 3), R.uniform(-3, 3)))
    key(slab, "rotation_euler", t0 + int(T * 0.42), er, "EXPO", "EASE_OUT")
    key(slab, "rotation_euler", T, tuple(v + R.uniform(-0.12, 0.12) for v in er), "SINE", "EASE_IN_OUT")
    key(slab, "scale", 1, (w * 0.05, d * 0.05, h * 0.05))
    key(slab, "scale", t0 + int(T * 0.2), (w, d, h), "EXPO", "EASE_OUT")

# far points of light: the lens turns them into discs
for i in range(90):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=R.uniform(0.03, 0.08))
    c = A.accent if i % 6 == 0 else A.primary if i % 2 else A.ink
    obj("spark", bm, emit(f"sp{i}", rgb(c), R.uniform(30, 120)), loc=(R.uniform(-16, 16), R.uniform(14, 30), R.uniform(-8, 8)))

# studio strips: what the glass mirrors and bends
area_light("strip_l", (-6.5, -1.5, 2.5), (math.radians(80), 0, math.radians(-70)), 9.0, rgb(A.primary), 1100, 0.3)
area_light("strip_r", (6.5, 1.0, -1.0), (math.radians(95), 0, math.radians(72)), 8.0, rgb(A.accent), 700, 0.25)
area_light("top", (0, 3.0, 6.5), (math.radians(-20), 0, 0), 7.0, rgb(A.ink), 260, 0.5)
fog(60.0, 0.0018, 0.6)

cam, tgt, foc = camera(S, (0.2, -7.2, 0.3), (0, 2, 0.1), lens=70, fstop=1.4, focus=(-0.35, 0.0, 0.1))
key(cam, "location", 1, (0.9, -9.4, 0.9))
key(cam, "location", int(T * 0.5), (0.25, -7.3, 0.35), "EXPO", "EASE_OUT")
key(cam, "location", T, (0.0, -6.9, 0.25), "SINE", "EASE_IN_OUT")
finish(A, S)
