"""prism_shatter_tunnel : two set pieces of mirror and glass.

--mode tunnel   (default) a tunnel of polished metal panels with seams of light, flown through toward a core
                of light: real reflections of the seams in every panel, haze, motion blur. A dive or a transition.
--mode shatter  --image <still>: the picture stands as a sheet of thick glass prisms and breaks toward the lens;
                every shard carries its piece of the picture and bends the ones behind it.

--core <0-1> dims the light core (default 1): lower it when the centre of the frame burns out to white.
Palette: --primary = seams and core, --accent = every fourth seam, --ink = the metal's highlight.

    uv run --project tools python tools/blender_render.py prism_shatter_tunnel -o <film>/public/tunnel.mp4 --seconds 2
    uv run --project tools python tools/blender_render.py prism_shatter_tunnel -o <film>/public/shatter.mp4 --mode shatter --image <film>/public/frame.jpg
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kvs import *

A = args()
S = setup(A)
R = A.rng
T = A.total
world(S, rgb(A.base, 0.02))


def tunnel():
    sides, rings, gap, rad = 7, 26, 3.2, 3.0
    mirror = metal("mirror", rgb(A.ink, 0.5), rough=0.07)
    gold = metal("gold", tuple(0.5 * a + 0.5 * b for a, b in zip(rgb(A.accent)[:3], rgb(A.ink)[:3])) + (1,), rough=0.1)
    seam = emit("seam", rgb(A.primary), 22.0)
    seam_hot = emit("seam_hot", rgb(A.accent), 26.0)
    for k in range(rings):
        y = k * gap
        tw = k * math.radians(9)
        hold = obj(f"ring{k}", None, loc=(0, y, 0), rot=(0, tw, 0))
        for i in range(sides):
            a0, a1 = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            p0, p1 = Vector((math.cos(a0) * rad, 0, math.sin(a0) * rad)), Vector((math.cos(a1) * rad, 0, math.sin(a1) * rad))
            bm = bmesh.new()
            ins = 0.07
            q0, q1 = p0.lerp(p1, ins), p1.lerp(p0, ins)
            v = [bm.verts.new(q0 + Vector((0, 0.06, 0))), bm.verts.new(q1 + Vector((0, 0.06, 0))),
                 bm.verts.new(q1 + Vector((0, gap - 0.06, 0))), bm.verts.new(q0 + Vector((0, gap - 0.06, 0)))]
            bm.faces.new(v)
            bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.12)
            bevel(obj("panel", bm, gold if (i + k) % 5 == 0 else mirror, hold), 0.01, 2)
            # seam of light along the corner
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1)
            obj("seam", bm, seam_hot if (i + k) % 4 == 0 else seam, hold, loc=(p0.x * 1.012, gap / 2, p0.z * 1.012), scale=(0.035, gap * 0.9, 0.035))
        # a thin ring of light between panels, every other ring
        if k % 2 == 0:
            bm = bmesh.new()
            bmesh.ops.create_circle(bm, cap_ends=False, radius=rad * 1.0, segments=sides)
            bmesh.ops.rotate(bm, verts=bm.verts[:], cent=(0, 0, 0), matrix=Euler((math.radians(90), 0, 0)).to_matrix())
            o = obj("hoop", bm, seam, hold)
            md = o.modifiers.new("w", "WIREFRAME")
            md.thickness = 0.03
    end = rings * gap
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.1)
    obj("core", bm, emit("core", rgb(A.primary), 90.0 * A.core), loc=(0, end + 2, 0))
    point_light("corelamp", (0, end - 1, 0), rgb(A.primary), 30000 * A.core, 0.5)
    fog(400.0, 0.004, 0.7)
    cam, tgt, foc = camera(S, (0.3, 1.0, -0.2), (0, end, 0), lens=24, fstop=2.0, focus=(0, 12, 0))
    travel = end * 0.62
    key(cam, "location", 1, (0.5, 0.5, -0.3))
    key(cam, "location", int(T * 0.7), (0.0, travel * 0.9, 0.1), "EXPO", "EASE_IN_OUT")
    key(cam, "location", T, (0.0, travel, 0.0), "SINE", "EASE_OUT")
    key(cam, "rotation_euler", 1, (0, 0, 0))
    key(tgt, "location", 1, (0, end, 0))
    key(foc, "location", 1, (0, 12, 0))
    key(foc, "location", T, (0, travel + 14, 0), "SINE", "EASE_IN_OUT")
    S.render.motion_blur_shutter = 0.7


def shatter():
    if not A.image or not os.path.exists(A.image):
        raise SystemExit("--mode shatter needs --image <still>")
    img = bpy.data.images.load(A.image)
    iw, ih = img.size
    Wd, Hd = 16.0, 16.0 * ih / max(1, iw)
    # the picture as a material: lit glass that carries its own image
    m = bpy.data.materials.new("picture")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "EXTEND"
    uv = nt.nodes.new("ShaderNodeUVMap")
    nt.links.new(uv.outputs["UV"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.6
    b.inputs["Roughness"].default_value = 0.06
    b.inputs["Transmission Weight"].default_value = 0.35
    b.inputs["IOR"].default_value = 1.5
    b.inputs["Coat Weight"].default_value = 1.0
    b.inputs["Coat Roughness"].default_value = 0.03
    edge = glass("edge", (0.9, 0.95, 1, 1), rough=0.02, ior=1.52, dispersion=0.3)
    # shard pattern: jittered grid, each cell split into two triangles, cracks radiate from the impact point
    nx, ny = 15, 9
    impact = Vector((R.uniform(-2, 2), 0, R.uniform(-1, 1)))
    pts = [[Vector((-Wd / 2 + Wd * i / nx + (R.uniform(-0.35, 0.35) if 0 < i < nx else 0), 0,
                    -Hd / 2 + Hd * j / ny + (R.uniform(-0.3, 0.3) if 0 < j < ny else 0))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            quad = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]]
            tris = ((0, 1, 2), (0, 2, 3)) if (i + j) % 2 else ((0, 1, 3), (1, 2, 3))
            for tri in tris:
                P = [quad[k] for k in tri]
                c = (P[0] + P[1] + P[2]) / 3
                bm = bmesh.new()
                uvl = bm.loops.layers.uv.new("UVMap")
                vs = [bm.verts.new(p - c) for p in P]
                f = bm.faces.new(vs)
                for lp, p in zip(f.loops, P):
                    lp[uvl].uv = ((p.x + Wd / 2) / Wd, (p.z + Hd / 2) / Hd)
                r_ = bmesh.ops.extrude_face_region(bm, geom=[f])
                bmesh.ops.translate(bm, verts=[e for e in r_["geom"] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0.16, 0))
                for lp_face in bm.faces:
                    for lp in lp_face.loops:
                        q = lp.vert.co + c
                        lp[uvl].uv = ((q.x + Wd / 2) / Wd, (q.z + Hd / 2) / Hd)
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
                o = obj("shard", bm, m, loc=c)
                o.data.materials.append(edge)
                for p_ in o.data.polygons:  # side walls are clear glass
                    if abs(p_.normal.y) < 0.5:
                        p_.material_index = 1
                bevel(o, 0.008, 2)
                dist = (c - impact).length
                t0 = int(T * 0.15 + dist * T * 0.03)
                t1 = min(T - 2, t0 + int(T * 0.5))
                out = (c - impact).normalized() if dist > 1e-3 else Vector((0, 0, 1))
                end = c + out * R.uniform(0.5, 2.4) * (1.25 - min(1, dist / 11)) + Vector((0, -R.uniform(0.4, 5.5) * (1.2 - min(1, dist / 11)), R.uniform(-0.3, 0.5)))
                rot = (R.uniform(-0.9, 0.9), R.uniform(-0.5, 0.5), R.uniform(-0.9, 0.9))
                key(o, "location", 1, c)
                key(o, "location", t0, c)
                key(o, "location", t1, end, "EXPO", "EASE_OUT")
                key(o, "location", T, end + (end - c) * 0.12, "SINE", "EASE_IN_OUT")
                key(o, "rotation_euler", 1, (0, 0, 0))
                key(o, "rotation_euler", t0, (0, 0, 0))
                key(o, "rotation_euler", t1, rot, "EXPO", "EASE_OUT")
                key(o, "rotation_euler", T, tuple(v * 1.15 for v in rot), "SINE", "EASE_IN_OUT")
    # light: a core behind the sheet shows through the cracks; strips for the glass edges
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=0.35)
    obj("core", bm, emit("core", rgb(A.primary), 160.0 * A.core), loc=(impact.x, 9.0, impact.z))
    point_light("corelamp", (impact.x, 7.0, impact.z), rgb(A.primary), 14000 * A.core, 0.3)
    area_light("strip_l", (-11, -6, 3), (math.radians(70), 0, math.radians(-60)), 10.0, rgb(A.ink), 1600, 0.5)
    area_light("strip_r", (11, -5, -2), (math.radians(100), 0, math.radians(60)), 9.0, rgb(A.accent), 900, 0.4)
    fog(80.0, 0.012 * min(1.0, 0.4 + 0.6 * A.core), 0.8)
    dist = Wd / 2 / math.tan(math.atan(18 / 35)) * 0.98
    cam, tgt, foc = camera(S, (0, -dist, 0), (0, 0, 0), lens=35, fstop=1.8, focus=(0, -1.0, 0))
    key(cam, "location", 1, (0, -dist, 0))
    key(cam, "location", int(T * 0.18), (0, -dist, 0))
    key(cam, "location", T, (0.4, -dist * 0.86, 0.15), "EXPO", "EASE_OUT")


(shatter if A.mode == "shatter" else tunnel)()
finish(A, S)
