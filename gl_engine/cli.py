"""CLI entrypoint for gl_engine: stills, multi-process render, tracks, covers."""

from __future__ import annotations

import argparse
import csv
import importlib.util
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from types import ModuleType

import numpy as np
from PIL import Image, ImageDraw

from .printer import OpticalPrinter

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")


def _load_film(film_py: str | Path) -> ModuleType:
    p = Path(film_py).resolve()
    if not p.exists():
        raise FileNotFoundError(f"Film script not found: {p}")
    film_dir = str(p.parent)
    if film_dir not in sys.path:
        sys.path.insert(0, film_dir)
    spec = importlib.util.spec_from_file_location("kvs_gl_film", str(p))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Cannot load film module: {p}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not hasattr(mod, "CONFIG") or not hasattr(mod, "draw"):
        raise ValueError(f"{p} must define CONFIG dict and draw(printer, t_frame)")
    return mod


def _parse_ratio(label: str, base_h: int = 1080) -> tuple[int, int, str]:
    clean = label.strip().lower().replace("x", ":")
    w_r, h_r = map(float, clean.split(":"))
    if w_r >= h_r:
        h = base_h
        w = int(round(h * (w_r / h_r)))
    else:
        w = base_h
        h = int(round(w * (h_r / w_r)))
    # Ensure even dimensions for H.264 / YUV420P
    w += w % 2
    h += h % 2
    return w, h, f"{int(w_r)}x{int(h_r)}" if w_r.is_integer() and h_r.is_integer() else clean.replace(":", "x")


def _shot_name(mod: ModuleType, frame_idx: float) -> str:
    fn = getattr(mod, "shot_name", None)
    return str(fn(frame_idx)) if callable(fn) else "main"


def _shutter(mod: ModuleType, cfg: dict, frame_idx: float) -> float:
    fn = getattr(mod, "shutter", None)
    return float(fn(frame_idx)) if callable(fn) else float(cfg.get("shutter", 0.5))


def _samples(mod: ModuleType, cfg: dict, frame_idx: float, base_n: int) -> int:
    fn = getattr(mod, "samples", None)
    return max(1, int(fn(frame_idx, base_n))) if callable(fn) else max(1, int(base_n))


def _two_pass_loudnorm_cmd(audio_path: Path, start_s: float, dur_s: float) -> str:
    probe = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-nostats",
            "-ss", f"{start_s:.4f}", "-t", f"{dur_s:.4f}",
            "-i", str(audio_path),
            "-af", "loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", probe.stderr, re.DOTALL)
    if not m:
        return "loudnorm=I=-15:TP=-1.5:LRA=11"
    stats = json.loads(m.group(0))
    return (
        f"loudnorm=I=-15:TP=-1.5:LRA=11:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )


def _cmd_worker(args: argparse.Namespace) -> None:
    mod = _load_film(args.film)
    cfg = mod.CONFIG
    w = int(cfg.get("width", 1920))
    h = int(cfg.get("height", 1080))
    focal = float(cfg.get("focal", 1750.0))
    a, b = map(int, args.range.split(":"))
    step = max(1, int(args.step))
    printer = OpticalPrinter(width=w, height=h, scale=args.scale, focal=focal)
    t0 = time.time()
    out_path = Path(args.raw)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with open(out_path, "wb") as fp:
            for f in range(a, b, step):
                sh = _shutter(mod, cfg, f)
                ns = _samples(mod, cfg, f, args.samples)
                frame = printer.expose(mod.draw, f, shutter=sh, samples=ns)
                fp.write(frame.tobytes())
                if (f - a) % 30 == 0:
                    print(f"[worker {a}:{b}] f={f} ({time.time() - t0:.1f}s)", flush=True)
    finally:
        printer.release()


def _cmd_stills(args: argparse.Namespace) -> None:
    mod = _load_film(args.film)
    cfg = mod.CONFIG
    w = int(cfg.get("width", 1920))
    h = int(cfg.get("height", 1080))
    fps = float(cfg.get("fps", 60))
    focal = float(cfg.get("focal", 1750.0))
    frames = [int(round(float(x))) for x in args.frames.split(",") if x.strip()]
    printer = OpticalPrinter(width=w, height=h, scale=args.scale, focal=focal)
    imgs: list[Image.Image] = []
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        for f in frames:
            sh = _shutter(mod, cfg, f)
            ns = _samples(mod, cfg, f, args.samples)
            arr = printer.expose(mod.draw, f, shutter=sh, samples=ns)
            im = Image.fromarray(arr, mode="RGB")
            if args.individual_dir:
                idir = Path(args.individual_dir)
                idir.mkdir(parents=True, exist_ok=True)
                im.save(idir / f"f{f:04d}.png")
            if len(frames) > 1:
                draw = ImageDraw.Draw(im)
                label = f"F{f}  {f / fps:.3f}s  {_shot_name(mod, f)}"
                draw.rectangle([8, 8, 8 + len(label) * 8 + 14, 30], fill=(10, 12, 16))
                draw.text((14, 12), label, fill=(245, 210, 110))
            imgs.append(im)
    finally:
        printer.release()

    if len(imgs) == 1:
        imgs[0].save(out, quality=92)
    else:
        cols = max(1, min(args.cols, len(imgs)))
        rows = (len(imgs) + cols - 1) // cols
        cw, ch = imgs[0].size
        sheet = Image.new("RGB", (cw * cols, ch * rows), (12, 13, 18))
        for idx, im in enumerate(imgs):
            sheet.paste(im, ((idx % cols) * cw, (idx // cols) * ch))
        sheet.save(out, quality=92)
    print(json.dumps({"stills": len(imgs), "out": str(out), "dim": list(imgs[0].size)}, ensure_ascii=False))


def _cmd_render(args: argparse.Namespace) -> None:
    mod = _load_film(args.film)
    cfg = mod.CONFIG
    w = int(cfg.get("width", 1920))
    h = int(cfg.get("height", 1080))
    fps = float(cfg.get("fps", 60))
    total = int(cfg["frames"])
    a, b = map(int, args.range.split(":")) if args.range else (0, total)
    step = max(1, int(args.step))
    out_w = max(16, int(round(w * args.scale)))
    out_h = max(16, int(round(h * args.scale)))
    out_w += out_w % 2
    out_h += out_h % 2

    out_path = Path(args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_dir = out_path.parent / f"_gl_tmp_{os.getpid()}"
    tmp_dir.mkdir(parents=True, exist_ok=True)

    jobs = max(1, min(int(args.jobs), max(1, (b - a) // max(1, step))))
    cuts = [a + ((b - a) * i) // jobs for i in range(jobs + 1)]
    if step > 1:
        cuts = [a + ((c - a) // step) * step for c in cuts[:-1]] + [b]

    t0 = time.time()
    chunk_files: list[Path] = []
    procs: list[subprocess.Popen] = []
    for i in range(jobs):
        raw_p = tmp_dir / f"chunk_{i:02d}.rgb"
        chunk_files.append(raw_p)
        cmd = [
            sys.executable, "-m", "gl_engine", "_worker", str(Path(args.film).resolve()),
            "--range", f"{cuts[i]}:{cuts[i + 1]}",
            "--raw", str(raw_p),
            "--scale", str(args.scale),
            "--samples", str(args.samples),
            "--step", str(step),
        ]
        procs.append(subprocess.Popen(cmd))

    codes = [p.wait() for p in procs]
    if any(c != 0 for c in codes):
        for cf in chunk_files:
            cf.unlink(missing_ok=True)
        tmp_dir.rmdir()
        raise SystemExit(f"Worker failed with exit codes: {codes}")

    eff_fps = fps / float(step)
    dur_s = (b - a) / float(fps)
    codec = args.codec
    enc_flags = (
        ["-c:v", "h264_nvenc", "-preset", "p6", "-rc", "vbr", "-cq", str(args.crf), "-b:v", "0", "-profile:v", "high"]
        if codec == "h264_nvenc"
        else ["-c:v", "libx264", "-preset", "slow", "-crf", str(args.crf), "-profile:v", "high", "-x264-params", "aq-mode=3:aq-strength=0.84:deblock=-1,-1"]
    )

    def _run_encode(flags: list[str]) -> int:
        ff_cmd = [
            "ffmpeg", "-y", "-v", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", f"{int(round(w * args.scale))}x{int(round(h * args.scale))}",
            "-r", f"{eff_fps:.6f}", "-i", "-",
        ]
        if args.audio:
            aud = Path(args.audio).resolve()
            a_start = float(args.audio_start) + a / fps
            ff_cmd += ["-ss", f"{a_start:.4f}", "-t", f"{dur_s:.4f}", "-i", str(aud)]
            if args.loudnorm:
                af = _two_pass_loudnorm_cmd(aud, a_start, dur_s)
                ff_cmd += ["-af", f"{af},afade=t=out:st={max(0.0, dur_s - 0.12):.4f}:d=0.12"]
            ff_cmd += ["-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-shortest"]
        ff_cmd += [
            "-vf", f"scale={out_w}:{out_h}:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int,format=yuv420p",
            *flags,
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
            "-movflags", "+faststart",
            str(out_path),
        ]
        proc = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
        assert proc.stdin is not None
        for cf in chunk_files:
            with open(cf, "rb") as fp:
                while True:
                    buf = fp.read(4 * 1024 * 1024)
                    if not buf:
                        break
                    proc.stdin.write(buf)
        proc.stdin.close()
        err = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        rc = proc.wait()
        if rc != 0 and err:
            print(err, file=sys.stderr)
        return rc

    rc = _run_encode(enc_flags)
    if rc != 0 and codec == "h264_nvenc":
        print("WARN: h264_nvenc failed, retrying with libx264", file=sys.stderr)
        codec = "libx264"
        rc = _run_encode(["-c:v", "libx264", "-preset", "slow", "-crf", str(args.crf), "-profile:v", "high"])

    for cf in chunk_files:
        cf.unlink(missing_ok=True)
    try:
        tmp_dir.rmdir()
    except OSError:
        pass
    if rc != 0:
        raise SystemExit(f"ffmpeg encode failed ({rc})")

    print(
        json.dumps(
            {
                "video": str(out_path),
                "frames": (b - a + step - 1) // step,
                "fps": eff_fps,
                "size": [out_w, out_h],
                "codec": codec,
                "samples": args.samples,
                "seconds_to_render": round(time.time() - t0, 2),
                "bytes": out_path.stat().st_size,
            },
            ensure_ascii=False,
        )
    )


def _cmd_tracks(args: argparse.Namespace) -> None:
    mod = _load_film(args.film)
    cfg = mod.CONFIG
    w = int(cfg.get("width", 1920))
    h = int(cfg.get("height", 1080))
    fps = float(cfg.get("fps", 60))
    total = int(cfg["frames"])
    focal = float(cfg.get("focal", 1750.0))
    source = args.source or Path(args.film).parent.parent.name

    printer = OpticalPrinter(width=w, height=h, scale=0.1, focal=focal)
    out_csv = Path(args.out)
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    rows: list[tuple] = []
    try:
        for f in range(total):
            printer.reset()
            printer.jit = (0.0, 0.0)
            printer.rec = {}
            printer.fc = float(f)
            printer.layer(3, (0.0, 0.0, 0.0, 1.0))
            mod.draw(printer, float(f))
            shot = _shot_name(mod, f)
            t = f / fps
            for anchor, (sx, sy) in printer.rec.items():
                status = "ok" if np.isfinite(sx) and np.isfinite(sy) else "lost"
                rows.append((source, shot, anchor, f, f"{t:.6f}", f"{sx:.3f}", f"{sy:.3f}", status))
    finally:
        printer.release()

    with open(out_csv, "w", newline="", encoding="utf-8") as fp:
        writer = csv.writer(fp)
        writer.writerow(["source", "shot", "anchor", "frame", "t", "x", "y", "status"])
        writer.writerows(rows)

    res: dict = {"paths_csv": str(out_csv), "rows": len(rows), "frames": total}
    if args.cuts_out and hasattr(mod, "cuts") and callable(mod.cuts):
        cuts_p = Path(args.cuts_out)
        cuts_p.parent.mkdir(parents=True, exist_ok=True)
        cut_rows = mod.cuts()
        with open(cuts_p, "w", newline="", encoding="utf-8") as fp:
            writer = csv.writer(fp)
            writer.writerow(["source", "exit", "out_key", "last", "enter", "in_key", "first"])
            for r in cut_rows:
                writer.writerow([source, r[0], r[1], r[2], r[3], r[4], r[5]])
        res["cuts_csv"] = str(cuts_p)
        res["cuts"] = len(cut_rows)
    print(json.dumps(res, ensure_ascii=False))


def _cmd_covers(args: argparse.Namespace) -> None:
    mod = _load_film(args.film)
    cfg = mod.CONFIG
    draw_cover = getattr(mod, "draw_cover", None)
    if not callable(draw_cover):
        raise ValueError(f"{args.film} must define draw_cover(printer, ratio_label) for `covers`")
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    focal = float(cfg.get("focal", 1750.0))
    written: list[str] = []
    for raw_ratio in args.ratios.split(","):
        label = raw_ratio.strip()
        if not label:
            continue
        cw, ch, slug = _parse_ratio(label, base_h=int(args.base_height))
        printer = OpticalPrinter(width=cw, height=ch, scale=args.scale, focal=focal)
        try:
            arr = printer.expose(lambda pr, _f, rl=label: draw_cover(pr, rl), 0.0, shutter=0.0, samples=args.samples)
        finally:
            printer.release()
        im = Image.fromarray(arr, mode="RGB")
        png_p = out_dir / f"cover_{slug}.png"
        jpg_p = out_dir / f"cover_{slug}.jpg"
        im.save(png_p)
        im.save(jpg_p, quality=92)
        written.append(str(png_p))
    print(json.dumps({"covers": written}, ensure_ascii=False))


def main() -> None:
    ap = argparse.ArgumentParser(prog="gl_engine", description="KVS v2.0 linear-light OpenGL optical printer")
    sub = ap.add_subparsers(dest="cmd", required=True)

    ps = sub.add_parser("stills", help="Render contact sheet or individual stills")
    ps.add_argument("film")
    ps.add_argument("--frames", required=True, help="Comma-separated frame indices")
    ps.add_argument("-o", "--out", required=True)
    ps.add_argument("--scale", type=float, default=0.5)
    ps.add_argument("--samples", type=int, default=8)
    ps.add_argument("--cols", type=int, default=4)
    ps.add_argument("--individual-dir", default="")
    ps.set_defaults(func=_cmd_stills)

    pr = sub.add_parser("render", help="Render MP4 with multi-process shutter supersampling")
    pr.add_argument("film")
    pr.add_argument("-o", "--out", required=True)
    pr.add_argument("--scale", type=float, default=1.0)
    pr.add_argument("--samples", type=int, default=24)
    pr.add_argument("--jobs", type=int, default=3)
    pr.add_argument("--range", default="")
    pr.add_argument("--step", type=int, default=1)
    pr.add_argument("--audio", default="")
    pr.add_argument("--audio-start", type=float, default=0.0)
    pr.add_argument("--loudnorm", action="store_true")
    pr.add_argument("--codec", choices=("h264_nvenc", "libx264"), default="h264_nvenc")
    pr.add_argument("--crf", type=int, default=14)
    pr.set_defaults(func=_cmd_render)

    pw = sub.add_parser("_worker")
    pw.add_argument("film")
    pw.add_argument("--range", required=True)
    pw.add_argument("--raw", required=True)
    pw.add_argument("--scale", type=float, default=1.0)
    pw.add_argument("--samples", type=int, default=24)
    pw.add_argument("--step", type=int, default=1)
    pw.set_defaults(func=_cmd_worker)

    pt = sub.add_parser("tracks", help="Record projected anchor screen coordinates for handoff audit")
    pt.add_argument("film")
    pt.add_argument("-o", "--out", required=True)
    pt.add_argument("--cuts-out", default="")
    pt.add_argument("--source", default="")
    pt.set_defaults(func=_cmd_tracks)

    pc = sub.add_parser("covers", help="Render multi-aspect-ratio cover proofs")
    pc.add_argument("film")
    pc.add_argument("--ratios", default="16:9,4:3")
    pc.add_argument("--base-height", type=int, default=1080)
    pc.add_argument("--scale", type=float, default=1.0)
    pc.add_argument("--samples", type=int, default=16)
    pc.add_argument("-o", "--out", required=True)
    pc.set_defaults(func=_cmd_covers)

    args = ap.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
