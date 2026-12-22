#!/usr/bin/env python3
"""healthcheck.py : is this environment ready to make a film? Run on the PC from the project root.

    uv run --project tools python tools/healthcheck.py [--render]

Checks: folder layout, node / ffmpeg / ffprobe, engine packages and the headless browser, Python
packages, fonts (Latin display, CJK, maths), the three tools on real inputs, and with --render a
1-second self-test render (Chinese text + maths symbols + 3D) plus the arsenal gallery frames.
Prints one line per check and exits non-zero if anything required fails.
"""
from __future__ import annotations

import argparse
import importlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
results: list[tuple[str, bool, str, bool]] = []


def check(name: str, ok: bool, detail: str = "", required: bool = True) -> bool:
    results.append((name, ok, detail, required))
    print(f"[{'OK ' if ok else ('FAIL' if required else 'WARN')}] {name}" + (f"  - {detail}" if detail else ""), flush=True)
    return ok


def run(cmd: list[str], cwd: Path | None = None, timeout: int = 900) -> tuple[int, str]:
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, shell=False)
        return r.returncode, (r.stdout + r.stderr).strip()
    except Exception as e:  # noqa: BLE001
        return 1, str(e)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--render", action="store_true", help="also run the self-test render and gallery frames (about 1-2 min)")
    a = ap.parse_args()

    # ---- layout ----
    need = ["CLAUDE.md", ".claude/agents/asset-producer.md", ".claude/agents/act-builder.md", ".claude/agents/visual-qa-critic.md",
            ".claude/skills/director-interview/SKILL.md", ".claude/skills/style-dna-mixer/SKILL.md", ".claude/skills/hybrid-asset-director/SKILL.md",
            ".claude/skills/motion-choreography/SKILL.md", ".claude/skills/visual-qa-critic/SKILL.md",
            ".claude/commands/concept-pv.md", ".claude/commands/beat-sync.md", ".claude/commands/visual-audit.md",
            "knowledge/01-pacing-and-rhythm.md", "knowledge/02-color-type-semiotics.md", "knowledge/03-dimension-style-bank.md",
            "knowledge/04-transition-and-camera.md", "knowledge/05-hybrid-asset-bible.md",
            "engine/kvs.mjs", "engine/ARSENAL.md", "engine/src/arsenal/index.ts", "engine/src/arsenal/core/SandwichStage.tsx",
            "engine/src/arsenal/shaders/ShaderLayer.tsx", "engine/src/arsenal/motion-ui/StyleFlashCutter.tsx", "engine/src/arsenal/motion-ui/RadarDossierCard.tsx",
            "tools/beat_analyzer.py", "tools/music_energy.py", "tools/asset_prep.py", "tools/frame_inspector.py",
            "engine/src/arsenal/three3d/cine.tsx", "engine/src/arsenal/motion-ui/optics.tsx", "engine/src/arsenal/motion-ui/PosterFlash.tsx",
            "tools/blender_render.py", "tools/blender_scenes/_kvs.py", "tools/blender_scenes/metallic_astrolabe.py",
            "tools/blender_scenes/glass_shard_swarm.py", "tools/blender_scenes/prism_shatter_tunnel.py",
            "gl_engine/__init__.py", "gl_engine/math3d.py", "gl_engine/fonts.py", "gl_engine/media.py",
            "gl_engine/lut.py", "gl_engine/puppet.py", "gl_engine/editorial.py",
            "gl_engine/shaders.py", "gl_engine/printer.py", "gl_engine/fx3d.py", "gl_engine/cli.py", "gl_engine/GL_ARSENAL.md",
            "tools/motion/__init__.py", "tools/motion/curves.py", "tools/motion/handoff.py",
            "tools/motion/value_study.py", "tools/motion/motion_audit.py", "tools/motion/ticks_and_reflow.py",
            ".claude/skills/ae-motion-craft/SKILL.md", ".claude/skills/compose-graphic-motion/SKILL.md",
            ".claude/skills/design-chrome-cobalt-light-core/SKILL.md", ".claude/skills/design-constructed-collage/SKILL.md",
            ".claude/skills/direct-rhythm-pv/SKILL.md", ".claude/skills/ice-motion-design/SKILL.md",
            ".claude/skills/longscroll-collage-motion/SKILL.md", ".claude/skills/motion-design-judgment/SKILL.md",
            "NOTICE.md", "knowledge/08-optical-motion-craft.md"]
    missing = [p for p in need if not (ROOT / p).exists()]
    check("project layout", not missing, f"missing: {missing}" if missing else f"{len(need)} key files present")

    # ---- binaries ----
    node = shutil.which("node")
    rc, out = run([node or "node", "-v"])
    check("node", rc == 0, out)
    for b in ("ffmpeg", "ffprobe"):
        rc, out = run([b, "-version"])
        check(b, rc == 0, out.splitlines()[0] if out else "")
    check("engine packages", (ROOT / "engine/node_modules/remotion").exists() and (ROOT / "engine/node_modules/three").exists() and (ROOT / "engine/node_modules/@react-three/fiber").exists(), "run `npm install` in engine/ if this fails")
    shells = list((ROOT / "engine/node_modules/.remotion").rglob("chrome-headless-shell*.exe")) + list((ROOT / "engine/node_modules/.remotion").rglob("chrome-headless-shell"))
    check("headless browser", bool(shells), "run `npx remotion browser ensure` in engine/ if this fails")

    # ---- disk ---- (a render that runs out of space dies half-way with a message about a missing frame)
    free = shutil.disk_usage(ROOT).free / 1e9
    check("disk space", free > 4, f"{free:.0f} GB free on the project's drive (a render needs about 2 GB of scratch space in engine/.tmp)")

    # ---- python ----
    for mod in ("numpy", "scipy", "librosa", "soundfile", "PIL", "cv2", "rembg", "onnxruntime", "moderngl"):
        try:
            m = importlib.import_module(mod)
            check(f"python: {mod}", True, getattr(m, "__version__", ""))
        except Exception as e:  # noqa: BLE001
            check(f"python: {mod}", False, str(e), required=mod not in ("rembg", "onnxruntime"))

    # ---- OpenGL 4.3 optical printer context ----
    try:
        import moderngl

        ctx = moderngl.create_standalone_context(require=430)
        renderer = ctx.info.get("GL_RENDERER", "unknown")
        ver = ctx.version_code
        ctx.release()
        check("opengl 4.3 (gl_engine)", ver >= 430, f"{renderer} (GL {ver})")
    except Exception as e:  # noqa: BLE001
        check("opengl 4.3 (gl_engine)", False, str(e)[:200])

    # ---- GPU cutout: the provider must really start, a name in the list is not enough ----
    try:
        import onnxruntime as ort

        have = ort.get_available_providers()
        gpu = [p for p in ("CUDAExecutionProvider", "DmlExecutionProvider") if p in have]
        if not gpu:
            check("cutout: GPU provider", False, f"only {have}: matte-video will take minutes per second of footage on the CPU (uv sync --project tools installs onnxruntime-gpu)", required=False)
        else:
            if hasattr(ort, "preload_dlls"):
                ort.preload_dlls()
            models = sorted((Path.home() / ".u2net").glob("*.onnx"), key=lambda f: f.stat().st_size)
            if not models:
                check("cutout: GPU provider", True, f"{gpu[0]} listed; no model downloaded yet, so not started")
            else:
                so = ort.SessionOptions()
                so.log_severity_level = 3
                got = ort.InferenceSession(str(models[0]), so, providers=[gpu[0], "CPUExecutionProvider"]).get_providers()
                check("cutout: GPU provider", got[0] == gpu[0], f"{got[0]} started on {models[0].name}" if got[0] == gpu[0] else f"{gpu[0]} is listed but did not start (missing CUDA / cuDNN DLL?): running on {got[0]}", required=False)
    except Exception as e:  # noqa: BLE001
        check("cutout: GPU provider", False, str(e)[:200], required=False)

    # ---- Blender (headless 3D set pieces) ----
    try:
        sys.path.insert(0, str(ROOT / "tools"))
        from blender_render import find_blender

        exe = find_blender()
        rc, out = run([exe, "--version"]) if exe else (1, "")
        ver = out.splitlines()[0] if out else ""
        check("blender", bool(exe) and rc == 0, f"{ver} at {exe}" if exe else "not found: set KVS_BLENDER to blender.exe (3D set pieces fall back to the R3F parts)", required=False)
    except Exception as e:  # noqa: BLE001
        check("blender", False, str(e)[:200], required=False)

    # ---- fonts ----
    try:
        if sys.platform == "win32":
            import winreg

            names = []
            for hive in (winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER):
                try:
                    k = winreg.OpenKey(hive, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts")
                    for i in range(winreg.QueryInfoKey(k)[1]):
                        names.append(winreg.EnumValue(k, i)[0])
                except OSError:
                    pass
            blob = " | ".join(names).lower()
        else:
            blob = run(["fc-list"])[1].lower()
        groups = {"display (Anton / Bebas Neue / Impact)": ["anton", "bebas", "impact"],
                  "didone serif (Bodoni Moda / Georgia)": ["bodoni", "georgia"],
                  "italic serif (Cormorant Italic / Crimson Text / Georgia Italic)": ["cormorant", "crimson text", "libre caslon", "georgia italic"],
                  "condensed sans (Barlow Condensed / Oswald)": ["barlow", "oswald"],
                  "mono (Source Code Pro / Cascadia / Consolas)": ["source code", "cascadia", "consola"],
                  "CJK sans (Noto Sans SC / YaHei)": ["noto sans sc", "noto sans cjk", "yahei", "思源黑体"],
                  "CJK serif (Noto Serif SC)": ["noto serif sc", "noto serif cjk", "思源宋体", "simsun"],
                  "maths (Cambria Math / Segoe UI Symbol)": ["cambria", "segoe ui symbol"]}
        for g, keys in groups.items():
            hit = [k for k in keys if k in blob]
            check(f"font: {g}", bool(hit), ", ".join(hit) if hit else "none installed: text will fall back")
    except Exception as e:  # noqa: BLE001
        check("fonts", False, str(e), required=False)

    # ---- tools on real inputs ----
    tmp = ROOT / "engine" / "out" / "healthcheck"
    tmp.mkdir(parents=True, exist_ok=True)
    py = [sys.executable]
    wav = tmp / "bgm.wav"
    rc, out = run(py + [str(ROOT / "tools/bgm_synth.py"), str(wav), "--bars", "8", "--drop-bar", "4"])
    check("bgm_synth.py", rc == 0 and wav.exists(), out[-160:] if rc else "8-bar temp track written")
    rc, out = run(py + [str(ROOT / "tools/beat_analyzer.py"), str(wav), "-o", str(tmp / "beats.json")])
    ok = rc == 0 and (tmp / "beats.json").exists()
    detail = out[-200:]
    if ok:
        s = json.loads((tmp / "beats.json").read_text(encoding="utf-8"))
        ok = abs(s["bpm"] - 120) < 1 and any(abs(d["f"] - 240) <= 1 for d in s["drops"])
        detail = f"bpm {s['bpm']}, drops at {[d['f'] for d in s['drops']]} (expected 120 and a drop at f240)"
    check("beat_analyzer.py", ok, detail)
    # cutout on a synthetic flat-background image (keying path) and with the model
    from PIL import Image, ImageDraw

    im = Image.new("RGB", (800, 1200), (255, 0, 255))
    d = ImageDraw.Draw(im)
    d.ellipse([300, 150, 500, 350], fill=(20, 90, 110))
    d.polygon([(400, 330), (620, 1050), (180, 1050)], fill=(230, 235, 230))
    d.line([(400, 400), (650, 250)], fill=(10, 20, 30), width=14)
    im.save(tmp / "flat.png")
    rc, out = run(py + [str(ROOT / "tools/asset_prep.py"), "cutout", str(tmp / "flat.png"), str(tmp / "cut.png"), "--method", "key"])
    ok = rc == 0 and '"verdict": "PASS"' in out
    check("asset_prep.py cutout (key)", ok, out[-200:] if not ok else "transparent PNG, QC PASS")
    rc, out = run(py + [str(ROOT / "tools/asset_prep.py"), "cutout", str(tmp / "flat.png"), str(tmp / "cut_model.png"), "--method", "model"], timeout=600)
    check("asset_prep.py cutout (model)", rc == 0, "segmentation model ready" if rc == 0 else out[-200:] + "  (keying fallback still works)", required=False)
    rc, out = run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=24", "-t", "3", "-pix_fmt", "yuv420p", str(tmp / "src.mp4")])
    rc, out = run(py + [str(ROOT / "tools/asset_prep.py"), "video", str(tmp / "src.mp4"), str(tmp / "clip.mp4"), "--fps", "30", "--size", "1920x1080", "--start", "0.5", "--dur", "2"])
    ok = rc == 0 and '"verdict": "PASS"' in out
    check("asset_prep.py video", ok, out[-200:] if not ok else "24 fps 720p -> 30 fps 1080p, all-intra")
    for script in ("curves.py", "handoff.py"):
        rc, out = run(py + [str(ROOT / "tools/motion" / script), "--selftest"])
        check(f"motion/{script} selftest", rc == 0 and "PASS" in out, out[-160:])

    # ---- integrated first-class motion-craft skills (.claude/skills/) + 5 x 33^3 .cube LUTs ----
    sk_root = ROOT / ".claude/skills"
    attributed = [
        "direct-rhythm-pv",
        "compose-graphic-motion",
        "design-constructed-collage",
        "design-chrome-cobalt-light-core",
        "motion-design-judgment",
        "longscroll-collage-motion",
        "ice-motion-design",
        "ae-motion-craft",
    ]
    missing_sk = [s for s in attributed if not (sk_root / s / "SKILL.md").exists()]
    guide_cnt = sum(
        len(list((sk_root / s / d).glob("*.md")))
        for s in attributed
        for d in ("guides", "references")
        if (sk_root / s / d).exists()
    )
    script_cnt = sum(len(list((sk_root / s / "scripts").glob("*.py"))) for s in attributed if (sk_root / s / "scripts").exists())
    check("skills: 8 attributed motion-craft packs", not missing_sk, f"8 skills, {guide_cnt} guides/refs, {script_cnt} py scripts" if not missing_sk else f"missing: {missing_sk}")
    cmp_py = sk_root / "direct-rhythm-pv/scripts/compare_entry.py"
    rc, out = run(py + ["-I", str(cmp_py), "--selftest"])
    check("skill: compare_entry.py", rc == 0, out[-160:] if rc else "selftest PASS")
    crv_py = sk_root / "compose-graphic-motion/scripts/curves.py"
    rc, out = run(py + ["-I", str(crv_py), "--list"])
    check("skill: compose-graphic-motion/curves.py", rc == 0, out[-160:] if rc else "list OK")
    ice_py = sk_root / "ice-motion-design/scripts/motion.py"
    rc, out = run(py + ["-I", str(ice_py), "--help"])
    check("skill: ice-motion-design/motion.py", rc == 0, out[-160:] if rc else "CLI help OK")
    try:
        sys.path.insert(0, str(ROOT))
        import moderngl
        from gl_engine.lut import BUILTIN_LOOKS, LutBank, parse_cube

        ctx = moderngl.create_standalone_context(require=430)
        bank = LutBank(ctx)
        sizes = []
        for look in BUILTIN_LOOKS:
            lut_obj = parse_cube(look)
            bank.load(look)
            sizes.append(f"{look}:{lut_obj.size}^3")
        bank.release()
        ctx.release()
        check("gl_engine: 5 built-in .cube 3D LUTs", True, ", ".join(sizes))
    except Exception as e:  # noqa: BLE001
        check("gl_engine: 5 built-in .cube 3D LUTs", False, str(e)[:200])

    # ---- gl_engine v2.2 editorial & crystal shader smoke check ----
    try:
        sys.path.insert(0, str(ROOT))
        import numpy as np
        from gl_engine import OpticalPrinter, alpha_mul, draw_editorial_thread, draw_mixed_line, linear_rgb
        from gl_engine.fonts import resolve_font

        resolved = [resolve_font(r)[0] for r in ("serif_italic", "serif_display", "serif_zh")]
        pr = OpticalPrinter(width=320, height=180, scale=1.0)

        def _v22_smoke(p: OpticalPrinter, _f: float) -> None:
            p.fx["paper"] = 0.6
            p.layer(0, (0.0, 0.0, 0.0, 0.0))
            p.fill_bg(linear_rgb("#ECE6D8"))
            p.rect(-40.0, 0.0, 120.0, 80.0, linear_rgb("#1E3A8A"))
            p.layer(3, (0.0, 0.0, 0.0, 1.0))
            p.rect(0.0, 0.0, 320.0, 180.0, (1.0, 1.0, 1.0, 1.0), f=(6.0, 0.0, 0.0, 0.0), q=(0.0, 0.0, 1.0, 0.0))
            p.mode("screen")
            p.disc(80.0, -30.0, 44.0, alpha_mul(linear_rgb("#B84A39"), 0.55))
            p.mode("normal")
            p.disc(-50.0, 10.0, 48.0, alpha_mul(linear_rgb("#DCEEFF"), 0.35), c2=linear_rgb("#FFFFFF"), f=(20.0, 0.0, 14.0, 0.45), q=(0.25, 0.85, 0.0, 0.0))
            p.rect(90.0, 40.0, 70.0, 50.0, linear_rgb("#0D2459"), c2=linear_rgb("#E2F2FF"), f=(18.0, 0.7, 0.025, 0.35))
            p.text("ICE", 0.0, 20.0, 54.0, linear_rgb("#12264A"), font="serif", an=0.5, c2=linear_rgb("#F2F8FF"), f=(17.0, 0.82, 0.04, 0.9))
            draw_mixed_line(p, [("V", "serif_italic", 36.0, linear_rgb("#131419")), ("2", "display", 32.0, linear_rgb("#B84A39"))], 0.0, -45.0)
            p.vtext("光紋", 125.0, 0.0, 22.0, linear_rgb("#131419"), font="serif_zh", an=0.5)
            draw_editorial_thread(p, [(-150.0, 50.0), (0.0, -20.0), (150.0, 30.0)], w=2.0, c=linear_rgb("#B84A39"))

        frame = pr.expose(_v22_smoke, 0.0, samples=1)
        pr.release()
        luma_std = float(np.std(frame.astype("f4")))
        ok_v22 = frame.shape == (180, 320, 3) and luma_std > 8.0
        check("gl_engine v2.2 (editorial + frost/caustic/glass/paper)", ok_v22, f"shape={frame.shape}, std={luma_std:.1f}, fonts={len(resolved)}")
    except Exception as e:  # noqa: BLE001
        check("gl_engine v2.2 (editorial + frost/caustic/glass/paper)", False, str(e)[:220])

    # ---- render ----
    if a.render:
        rc, out = run([node or "node", "kvs.mjs", "selftest"], cwd=ROOT / "engine")
        check("render: self-test (CJK + maths + 3D + ffmpeg)", rc == 0 and "SELFTEST_OK" in out, out[-200:] if rc else "engine/out/selftest.mp4")
        if (ROOT / "engine/gallery/public/hero.png").exists():
            rc, out = run([node or "node", "kvs.mjs", "frames", "gallery", "Gallery", "20,60,112,155,200,243,285,330,400,430,470,535", str(tmp / "gallery")], cwd=ROOT / "engine")
            ok = rc == 0 and "FRAMES_OK" in out
            check("render: arsenal gallery (sandwich, lens, flash cutter, 3D, card)", ok, out[-200:] if not ok else str(tmp / "gallery"))
            if ok:
                rc, out = run(py + [str(ROOT / "tools/sheet.py"), str(tmp / "gallery"), "4", "640"])
                check("sheet.py", rc == 0, out[-120:])
    failed = [n for n, ok, _, req in results if not ok and req]
    warned = [n for n, ok, _, req in results if not ok and not req]
    print(f"\nHEALTH: {'READY' if not failed else 'NOT READY'}  ({len(results) - len(failed) - len(warned)} ok, {len(warned)} warnings, {len(failed)} failed)")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
