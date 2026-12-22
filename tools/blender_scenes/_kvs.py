"""Shared set-up for the KVS Blender scenes (Blender 5.x, run headless by tools/blender_render.py).

Every scene script does:
    from _kvs import *            # this folder is put on sys.path by the scene's first two lines
    A = args()                    # palette, seconds, fps, size, seed, symbols, out, frames, samples, mode, image
    S = setup(A)                  # empty scene, Cycles on the GPU (OptiX), filmic view, motion blur, output
    ... build objects, lights, camera, keyframes ...
    finish(A, S)                  # compositor glare, then render stills or the whole sequence

Colours come only from the film's 3+1 palette. Randomness only from `random.Random(A.seed)`.
"""
import argparse
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Vector

__all__ = ["args", "setup", "finish", "rgb", "lin", "metal", "glass", "emit", "principled", "obj", "camera", "key", "area_light",
           "point_light", "fog", "text", "world", "bevel", "smooth", "math", "random", "bpy", "bmesh", "Vector", "Euler", "os"]


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out", required=True, help="folder for the frames")
    p.add_argument("--base", default="#0a0c11"); p.add_argument("--ink", default="#e9eef5")
    p.add_argument("--primary", default="#8fb4d9"); p.add_argument("--accent", default="#d8432f")
    p.add_argument("--seconds", type=float, default=3.0); p.add_argument("--fps", type=int, default=30)
    p.add_argument("--size", default="1920x1080"); p.add_argument("--seed", type=int, default=7)
    p.add_argument("--samples", type=int, default=96)
    p.add_argument("--symbols", default="", help="comma-separated signs of the film's own notation")
    p.add_argument("--frames", default="", help="comma-separated frame numbers: render only these stills")
    p.add_argument("--mode", default=""); p.add_argument("--image", default="")
    p.add_argument("--font", default="")
    p.add_argument("--glare", type=float, default=1.0)
    p.add_argument("--core", type=float, default=1.0)
    p.add_argument("--transparent", action="store_true", help="film transparent: PNG with alpha, to lay over a plate")
    a = p.parse_args(argv)
    a.out = os.path.abspath(a.out)  # Blender resolves a relative path against the drive root, not the working folder
    a.w, a.h = (int(x) for x in a.size.lower().split("x"))
    a.total = max(2, int(round(a.seconds * a.fps)))
    a.symbols = [s for s in a.symbols.split(",") if s]
    a.rng = random.Random(a.seed)
    return a


def lin(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hexstr: str, gain: float = 1.0):
    h = hexstr.lstrip("#")
    return tuple(lin(int(h[i:i + 2], 16) / 255) * gain for i in (0, 2, 4)) + (1.0,)


def setup(a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    device = "CPU"
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            on = False
            for d in prefs.devices:
                d.use = d.type == kind
                on = on or d.use
            if on:
                device = kind
                break
        except Exception:
            continue
    s.cycles.device = "GPU" if device != "CPU" else "CPU"
    print(f"KVS device {device}")
    c = s.cycles
    c.samples = a.samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    try:
        c.denoiser = "OPTIX" if device == "OPTIX" else "OPENIMAGEDENOISE"
    except Exception:
        pass
    c.max_bounces = 10; c.glossy_bounces = 6; c.transmission_bounces = 10; c.volume_bounces = 1
    c.caustics_reflective = False; c.caustics_refractive = False
    c.sample_clamp_indirect = 8.0
    r = s.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = a.w, a.h, 100
    r.fps = a.fps
    s.frame_start, s.frame_end = 1, a.total
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.5
    r.film_transparent = a.transparent
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA" if a.transparent else "RGB"
    r.use_persistent_data = True
    s.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "AgX - Base Contrast"):
        try:
            s.view_settings.look = look
            break
        except Exception:
            continue
    return s


def world(s, colour=(0, 0, 0, 1), strength=1.0):
    w = bpy.data.worlds.new("world")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = colour
    bg.inputs["Strength"].default_value = strength
    s.world = w
    return w


def principled(name, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    for k, v in kw.items():
        if k in b.inputs:
            b.inputs[k].default_value = v
    return m, b


def metal(name, colour, rough=0.28, brushed=0.0, aniso=0.0, seed=0.0, ring=False):
    """Machined metal. `brushed` > 0 adds fine brushing to the roughness and the normal; `ring=True` turns the
    brushing round the object's Z axis (a lathe-turned face), otherwise it runs along local X."""
    m, b = principled(name, **{"Base Color": colour, "Metallic": 1.0, "Roughness": rough, "Anisotropic": aniso})
    if brushed > 0:
        nt = m.node_tree
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 3.0
        nz.inputs["Detail"].default_value = 6.0
        if ring:  # polar coordinates: noise varies with radius only -> concentric brushing
            sep = nt.nodes.new("ShaderNodeSeparateXYZ")
            ln = nt.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"
            cb = nt.nodes.new("ShaderNodeCombineXYZ")
            flat = nt.nodes.new("ShaderNodeVectorMath"); flat.operation = "MULTIPLY"
            flat.inputs[1].default_value = (1, 1, 0)
            nt.links.new(tc.outputs["Object"], flat.inputs[0])
            nt.links.new(flat.outputs["Vector"], ln.inputs[0])
            nt.links.new(ln.outputs["Value"], cb.inputs["X"])
            cb.inputs["Y"].default_value = seed
            nt.links.new(cb.outputs["Vector"], mp.inputs["Vector"])
            mp.inputs["Scale"].default_value = (260, 1, 1)
            _ = sep
        else:
            nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
            mp.inputs["Scale"].default_value = (0.6, 240, 240)
            mp.inputs["Location"].default_value = (seed, seed * 2, 0)
        nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = max(0.02, rough - brushed * 0.5)
        mr.inputs["To Max"].default_value = min(1.0, rough + brushed * 0.5)
        nt.links.new(nz.outputs["Fac"] if "Fac" in nz.outputs else nz.outputs[0], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = 0.08
        nt.links.new(nz.outputs[0], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def glass(name, tint=(1, 1, 1, 1), rough=0.02, ior=1.5, dispersion=0.0):
    m, b = principled(name, **{"Base Color": tint, "Metallic": 0.0, "Roughness": rough, "IOR": ior, "Transmission Weight": 1.0})
    if dispersion and "Transmission Dispersion Scale" in b.inputs:
        b.inputs["Transmission Dispersion Scale"].default_value = dispersion
    return m


def emit(name, colour, strength=5.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = colour
    e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs["Surface"])
    return m


def obj(name, mesh_or_bm, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    if isinstance(mesh_or_bm, bmesh.types.BMesh):
        me = bpy.data.meshes.new(name)
        mesh_or_bm.to_mesh(me)
        mesh_or_bm.free()
    else:
        me = mesh_or_bm
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if material is not None and me is not None:
        me.materials.append(material)
    if parent is not None:
        o.parent = parent
    return o


def smooth(o, angle=35):
    for p in o.data.polygons:
        p.use_smooth = True
    try:
        md = o.modifiers.new("ws", "WEIGHTED_NORMAL")
        md.keep_sharp = True
    except Exception:
        pass
    _ = angle
    return o


def bevel(o, width=0.01, segments=3):
    md = o.modifiers.new("bevel", "BEVEL")
    md.width, md.segments = width, segments
    md.limit_method = "ANGLE"
    return o


def key(o, path, frame, value, interp="EXPO", easing="EASE_OUT", index=-1):
    """Set a value and a keyframe; the segment that ARRIVES at this key gets the easing (never linear)."""
    if index >= 0:
        v = getattr(o, path)
        v[index] = value
    else:
        setattr(o, path, value)
    o.keyframe_insert(path, frame=frame, index=index)
    _EASE.append((o, path, frame, interp, easing))


_EASE = []


def _apply_easing():
    """A key's interpolation governs the segment that starts at it: put each key's wish on the key before it."""
    def curves(o):
        ad = o.animation_data
        if not ad or not ad.action:
            return []
        act = ad.action
        if hasattr(act, "fcurves") and len(getattr(act, "fcurves", [])):
            return list(act.fcurves)
        out = []
        for layer in getattr(act, "layers", []):
            for strip in layer.strips:
                for bag in getattr(strip, "channelbags", []):
                    out.extend(bag.fcurves)
        return out
    for o, path, frame, interp, easing in _EASE:
        for fc in curves(o):
            if fc.data_path != path:
                continue
            pts = sorted(fc.keyframe_points, key=lambda k: k.co[0])
            for i, k in enumerate(pts):
                if abs(k.co[0] - frame) < 0.5 and i > 0:
                    pts[i - 1].interpolation = interp
                    pts[i - 1].easing = easing


def camera(s, loc, look, lens=50, fstop=1.8, focus=None, sensor=36):
    cd = bpy.data.cameras.new("cam")
    cd.lens, cd.sensor_width = lens, sensor
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = fstop
    cd.dof.aperture_blades = 7
    cam = bpy.data.objects.new("cam", cd)
    s.collection.objects.link(cam)
    cam.location = loc
    tgt = bpy.data.objects.new("cam_target", None)
    s.collection.objects.link(tgt)
    tgt.location = look
    c = cam.constraints.new("TRACK_TO")
    c.target, c.track_axis, c.up_axis = tgt, "TRACK_NEGATIVE_Z", "UP_Y"
    foc = bpy.data.objects.new("cam_focus", None)
    s.collection.objects.link(foc)
    foc.location = focus if focus is not None else look
    cd.dof.focus_object = foc
    s.camera = cam
    return cam, tgt, foc


def area_light(name, loc, rot, size, colour, power, sy=None):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = size, sy or size
    ld.color, ld.energy = colour[:3], power
    o = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    return o


def point_light(name, loc, colour, power, radius=0.05):
    ld = bpy.data.lights.new(name, "POINT")
    ld.color, ld.energy, ld.shadow_soft_size = colour[:3], power, radius
    o = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    return o


def fog(size=40.0, density=0.02, anisotropy=0.6, colour=(1, 1, 1, 1)):
    """A box of thin haze: light shafts become visible where blades cut the light."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=size)
    m = bpy.data.materials.new("haze")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    v = nt.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Density"].default_value = density
    v.inputs["Anisotropy"].default_value = anisotropy
    v.inputs["Color"].default_value = colour
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(v.outputs[0], o.inputs["Volume"])
    return obj("haze", bm, m)


_FONT = {}


def _font(a):
    if "f" in _FONT:
        return _FONT["f"]
    cands = [a.font, r"C:\Windows\Fonts\NotoSerifSC-Black.otf", r"C:\Windows\Fonts\simhei.ttf", r"C:\Windows\Fonts\msyhbd.ttc",
             r"C:\Windows\Fonts\Deng.ttf", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"]
    f = None
    for c in cands:
        if c and os.path.exists(c):
            try:
                f = bpy.data.fonts.load(c)
                break
            except Exception:
                continue
    _FONT["f"] = f
    return f


def text(a, body, size=1.0, extrude=0.02, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    cu.size, cu.extrude = size, extrude
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    f = _font(a)
    if f:
        cu.font = f
    o = bpy.data.objects.new("txt", cu)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if material is not None:
        cu.materials.append(material)
    if parent is not None:
        o.parent = parent
    return o


def _compositor(s, a):
    """Lens glow on what is brighter than white (fog glow), plus a touch of lens dispersion at the edges."""
    try:
        g = bpy.data.node_groups.new("kvs_comp", "CompositorNodeTree")
        rl = g.nodes.new("CompositorNodeRLayers")
        rl.scene = s
        gl = g.nodes.new("CompositorNodeGlare")
        for nm, val in (("Type", "Fog Glow"), ("Quality", "High"), ("Threshold", 1.0), ("Strength", 0.5 * a.glare), ("Size", 0.6), ("Smoothness", 0.3)):
            try:
                gl.inputs[nm].default_value = val
            except Exception as e:
                print("KVS glare input skipped", nm, e)
        ld = g.nodes.new("CompositorNodeLensdist")
        try:
            ld.inputs["Dispersion"].default_value = 0.012
            ld.inputs["Fit"].default_value = True
        except Exception:
            pass
        out = g.nodes.new("NodeGroupOutput")
        g.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        g.links.new(rl.outputs["Image"], gl.inputs["Image"])
        g.links.new(gl.outputs["Image"], ld.inputs["Image"])
        g.links.new(ld.outputs["Image"], out.inputs[0])
        s.compositing_node_group = g
        if hasattr(s, "use_nodes"):
            try:
                s.use_nodes = True
            except Exception:
                pass
        s.render.use_compositing = True
    except Exception as e:
        print("KVS compositor not set:", e)


def finish(a, s):
    _apply_easing()
    if a.glare > 0:
        _compositor(s, a)
    os.makedirs(a.out, exist_ok=True)
    frames = [int(x) for x in a.frames.split(",") if x.strip()] if a.frames else None
    if frames:
        for f in frames:
            f = max(1, min(a.total, f))
            s.frame_set(f)
            s.render.filepath = os.path.join(a.out, f"f{f:05d}.png")
            bpy.ops.render.render(write_still=True)
            print("KVS_FRAME", s.render.filepath, flush=True)
    else:
        s.render.filepath = os.path.join(a.out, "f")
        bpy.ops.render.render(animation=True)
    print("KVS_DONE", a.out, flush=True)
