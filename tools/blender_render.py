#!/usr/bin/env python3
"""blender_render.py : cinema-grade 3D from Blender (headless, Cycles on the GPU), ready for Remotion.

    uv run --project tools python tools/blender_render.py <scene> -o <film>/public/<name>.mp4
            [--base #.. --ink #.. --primary #.. --accent #..] [--seconds 3] [--fps 30] [--size 1920x1080]
            [--seed 7] [--symbols "刹,那,0.03"] [--samples 96] [--mode <scene mode>] [--image <still>]
            [--frames 10,45,80]   stills only, written next to the output as <name>_stills/fNNNNN.png
            [--transparent]       PNG frames with alpha kept in <name>_frames/ (lay the 3D over a plate)
            [--keep-frames]

Scenes (tools/blender_scenes/):
    metallic_astrolabe    dark brushed-metal instrument waking round a core of light, shafts in haze
    glass_shard_swarm     thick glass slabs engraved with the film's signs, bursting apart, real refraction and bokeh
    prism_shatter_tunnel  --mode tunnel: mirror tunnel flown through toward a light core
                          --mode shatter --image <still>: the picture breaks into refracting glass prisms

The output is an all-intra H.264 MP4 at the film's fps and size: `vid('<name>.mp4')` in the engine.
Blender is found on PATH, in KVS_BLENDER, or in D:/App/Blender5.3. Colours come from the film's 3+1 palette only.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCENES = HERE / "blender_scenes"


def find_blender() -> str | None:
    for c in (os.environ.get("KVS_BLENDER"), shutil.which("blender"), r"D:\App\Blender5.3\blender.exe", r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"):
        if c and Path(c).exists():
            return str(c)
    return None


def scenes() -> list[str]:
    return sorted(p.stem for p in SCENES.glob("*.py") if not p.stem.startswith("_"))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("scene", choices=scenes())
    ap.add_argument("-o", "--out", required=True)
    for k, d in (("base", "#0a0c11"), ("ink", "#e9eef5"), ("primary", "#8fb4d9"), ("accent", "#d8432f")):
        ap.add_argument(f"--{k}", default=d)
    ap.add_argument("--seconds", type=float, default=3.0); ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", default="1920x1080"); ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--samples", type=int, default=96); ap.add_argument("--symbols", default="")
    ap.add_argument("--mode", default=""); ap.add_argument("--image", default=""); ap.add_argument("--font", default="")
    ap.add_argument("--glare", type=float, default=1.0)
    ap.add_argument("--core", type=float, default=1.0, help="strength of the light core behind a shatter or at the end of a tunnel (lower it when the centre burns out)")
    ap.add_argument("--frames", default=""); ap.add_argument("--transparent", action="store_true"); ap.add_argument("--keep-frames", action="store_true")
    a = ap.parse_args()
    blender = find_blender()
    if not blender:
        sys.exit("blender not found (PATH, KVS_BLENDER, D:/App/Blender5.3)")
    out = Path(a.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    stills = bool(a.frames)
    if out.suffix.lower() != ".mp4":  # "--out public/shards" means public/shards.mp4 (+ shards_frames / shards_stills)
        out = out.with_name(out.name + ".mp4")
    work = out.with_name(out.stem + ("_stills" if stills else "_frames"))
    if work.exists() and not stills:
        shutil.rmtree(work)
    work.mkdir(parents=True, exist_ok=True)
    cmd = [blender, "-b", "--factory-startup", "-P", str(SCENES / f"{a.scene}.py"), "--", "--out", str(work),
           "--base", a.base, "--ink", a.ink, "--primary", a.primary, "--accent", a.accent, "--seconds", str(a.seconds), "--fps", str(a.fps),
           "--size", a.size, "--seed", str(a.seed), "--samples", str(a.samples), "--glare", str(a.glare), "--core", str(a.core)]
    for k in ("symbols", "mode", "font", "frames"):
        if getattr(a, k):
            cmd += [f"--{k}", getattr(a, k)]
    if a.image:
        cmd += ["--image", str(Path(a.image).resolve())]
    if a.transparent:
        cmd += ["--transparent"]
    t0 = time.time()
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
    tail, device = [], "?"
    for line in p.stdout:
        line = line.rstrip()
        tail = (tail + [line])[-40:]
        if line.startswith("KVS device"):
            device = line.split()[-1]
        if line.startswith(("KVS", "Saved:", "Error", "Traceback")) or "Error" in line:
            print(line, flush=True)
    if p.wait() or not any(l.startswith("KVS_DONE") for l in tail):
        sys.exit("blender failed:\n" + "\n".join(tail))
    took = time.time() - t0
    res = {"scene": a.scene, "device": device, "seconds_to_render": round(took, 1), "blender": blender}
    if stills:
        res["stills"] = sorted(str(f) for f in work.glob("f*.png"))
    else:
        n = len(list(work.glob("f*.png")))
        res["frames"] = n
        if a.transparent:
            res["frames_dir"] = str(work)
        else:
            r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(a.fps), "-start_number", "1", "-i", str(work / "f%04d.png"), "-an",
                                "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-g", "1", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)],
                               capture_output=True, text=True, encoding="utf-8", errors="replace")
            if r.returncode:
                sys.exit(f"ffmpeg failed: {r.stderr[-600:]}")
            res["video"] = str(out)
            res["per_frame_seconds"] = round(took / max(1, n), 2)
            if not a.keep_frames:
                shutil.rmtree(work, ignore_errors=True)
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
