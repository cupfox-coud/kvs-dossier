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
            "tools/beat_analyzer.py", "tools/asset_prep.py", "tools/frame_inspector.py"]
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
    for mod in ("numpy", "scipy", "librosa", "soundfile", "PIL", "cv2", "rembg", "onnxruntime"):
        try:
            m = importlib.import_module(mod)
            check(f"python: {mod}", True, getattr(m, "__version__", ""))
        except Exception as e:  # noqa: BLE001
            check(f"python: {mod}", False, str(e), required=mod not in ("rembg", "onnxruntime"))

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
