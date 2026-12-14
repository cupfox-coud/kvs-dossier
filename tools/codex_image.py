#!/usr/bin/env python3
"""codex_image.py : image channel A (Codex CLI, the user's ChatGPT plan), run in place on the Windows PC.

    uv run --project tools python tools/codex_image.py -f <film>/prompts/hero_x.txt -o hero_x -d <film>/raw [-i ref.png]...
    uv run --project tools python tools/codex_image.py --check        is Codex installed and signed in? (free)

One call = one image, usually 1-3 min (give the shell call 10 min). Prints SAVED=<path>; exit 0 ok, 1 no image, 2 bad input.
An existing file is never overwritten (the runner adds a time suffix). `codex_image_runner.ps1` is the PC-side half of the
server's `gpt-image` skill, unchanged, so local sessions and the remote mirror make images the same way.

Rules of the channel: at most 4 images per user request, no retry loop on a usage limit, no rephrasing around a refusal,
never read or print ~/.codex/auth.json. Report every result to route_ledger.py and let it pick the next channel.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")

RUNNER = Path(__file__).with_name("codex_image_runner.ps1")
PRE = ("Call your built-in image generation tool exactly once with the image spec below. The spec is final: "
       "pass it through as-is, do not rewrite or expand it. Do not write code or files. "
       "After the image is generated, reply with one short sentence.\n\n--- IMAGE SPEC ---\n")


def run_job(spec: str, name: str, outdir: Path, refs: list[Path]) -> tuple[list[str], list[str]]:
    """Returns (saved files, log lines). The runner prints DONE=<code> when finished."""
    work = Path(tempfile.gettempdir()) / "claude-imggen"
    work.mkdir(parents=True, exist_ok=True)
    head = PRE + ("Attached images, in order: " + ", ".join(f"Image {i + 1}" for i in range(len(refs))) + "\n" if refs else "")
    job = work / f"job-{time.time_ns()}.json"
    job.write_text(json.dumps({"prompt": head + spec, "name": name, "outdir": str(outdir), "refs": [str(r) for r in refs]}), encoding="utf-8")
    p = subprocess.Popen(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(RUNNER), "-Job", str(job)],
                         stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    saved, log = [], []
    # Codex children can keep the pipe open after the work is done: stop at the marker, not at end-of-file
    for raw in p.stdout:
        line = raw.decode("utf-8", "replace").strip()
        if line.startswith("SAVED="):
            saved.append(line[6:])
        elif line.startswith("FETCH="):
            Path(line[6:]).unlink(missing_ok=True)  # the copy meant for a remote session
        elif line.startswith("DONE="):
            break
        elif line:
            log.append(line)
    try:
        p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        p.kill()
    return saved, log


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("-f", "--file", help="UTF-8 prompt file")
    ap.add_argument("-o", "--name", help="file name without extension")
    ap.add_argument("-d", "--outdir", help="folder for the raw image, e.g. <film>/raw")
    ap.add_argument("-i", "--ref", action="append", default=[], help="reference image, repeatable, order kept")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if os.name != "nt":
        print("error: this runs on the Windows PC (remote mirror: tools/remote/kvs-remote.sh py codex_image.py ...)", file=sys.stderr)
        return 2
    codex = shutil.which("codex.cmd") or str(Path(os.environ["APPDATA"]) / "npm" / "codex.cmd")
    if a.check:
        r = subprocess.run(["cmd", "/d", "/c", codex, "login", "status"], stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", errors="replace")
        print(json.dumps({"codex": codex if Path(codex).exists() else None, "login": (r.stdout + r.stderr).strip().splitlines()[-1:] or None, "ok": r.returncode == 0}))
        return 0 if r.returncode == 0 else 1
    if not (a.file and a.name and a.outdir):
        ap.error("-f, -o and -d are required")
    prompt, refs = Path(a.file), [Path(r).resolve() for r in a.ref]
    for f in [prompt, *refs]:
        if not f.is_file():
            print(f"error: not found: {f}", file=sys.stderr)
            return 2
    spec = prompt.read_text(encoding="utf-8-sig").strip()
    if not spec:
        print("error: the prompt file is empty", file=sys.stderr)
        return 2
    saved, log = run_job(spec, a.name, Path(a.outdir).resolve(), refs)
    print("\n".join(log[-8:]), file=sys.stderr)
    for s in saved:
        print("SAVED=" + s)
    return 0 if saved else 1


if __name__ == "__main__":
    sys.exit(main())
