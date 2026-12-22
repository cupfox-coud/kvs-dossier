#!/usr/bin/env python3
"""motion_audit.py : final MP4 motion diagnostics (frozen runs, flash rate, beat alignment).

    uv run --project tools python tools/motion/motion_audit.py video.mp4 [--beats beats.json] --out audit_dir
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")


def _ffprobe(video: Path) -> dict:
    raw = subprocess.check_output(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", "-show_format", str(video)],
        text=True, encoding="utf-8", errors="replace",
    )
    info = json.loads(raw)
    vstream = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), {})
    num, den = (vstream.get("r_frame_rate", "30/1").split("/") + ["1"])[:2]
    fps = float(num) / max(1.0, float(den))
    return {
        "width": int(vstream.get("width", 0)),
        "height": int(vstream.get("height", 0)),
        "fps": round(fps, 3),
        "duration_s": round(float(info.get("format", {}).get("duration", 0.0)), 3),
        "codec": vstream.get("codec_name", ""),
        "pix_fmt": vstream.get("pix_fmt", ""),
        "has_audio": any(s.get("codec_type") == "audio" for s in info.get("streams", [])),
    }


def _find_runs(indices: list[int], min_len: int = 3) -> list[list[int]]:
    if not indices:
        return []
    runs: list[list[int]] = []
    start = prev = indices[0]
    for x in indices[1:]:
        if x == prev + 1:
            prev = x
        else:
            if prev - start + 1 >= min_len:
                runs.append([start, prev])
            start = prev = x
    if prev - start + 1 >= min_len:
        runs.append([start, prev])
    return runs


def audit_video(video: Path, beats_json: Path | None, out_dir: Path, freeze_thr: float = 0.65) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    meta = _ffprobe(video)
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video}")

    diffs: list[float] = []
    lumas: list[float] = []
    prev_small: np.ndarray | None = None
    frame_count = 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        gray = cv2.cvtColor(cv2.resize(bgr, (320, 180), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
        lumas.append(float(gray.mean()))
        if prev_small is not None:
            diffs.append(float(np.abs(gray - prev_small).mean()))
        prev_small = gray
        frame_count += 1
    cap.release()

    fps = meta["fps"] or 30.0
    frozen_idx = [i + 1 for i, d in enumerate(diffs) if d < freeze_thr]
    frozen_runs = _find_runs(frozen_idx, min_len=3)

    # Polarity / full-frame flash spikes (> 28 luma jump)
    flashes = [i + 1 for i in range(len(lumas) - 1) if abs(lumas[i + 1] - lumas[i]) > 28.0]
    win = max(1, int(round(fps)))
    max_flashes_per_sec = 0
    for f in flashes:
        cnt = sum(1 for x in flashes if f <= x < f + win)
        if cnt > max_flashes_per_sec:
            max_flashes_per_sec = cnt

    # Detect visual jump peaks
    med = float(np.median(diffs)) if diffs else 0.0
    jump_thr = max(18.0, med * 3.2)
    jumps = [i + 1 for i, d in enumerate(diffs) if d > jump_thr]

    beat_align: list[dict] = []
    if beats_json and beats_json.exists():
        bdata = json.loads(beats_json.read_text(encoding="utf-8"))
        beat_times = [float(b["t"]) for b in bdata.get("beats", [])]
        if beat_times:
            for jf in jumps[:24]:
                jt = jf / fps
                nearest = min(beat_times, key=lambda bt: abs(bt - jt))
                offset_ms = (jt - nearest) * 1000.0
                beat_align.append({"frame": jf, "t": round(jt, 3), "nearest_beat_s": round(nearest, 3), "offset_ms": round(offset_ms, 1)})

    report = {
        "video": str(video),
        "meta": meta,
        "frames": frame_count,
        "median_frame_diff": round(med, 3),
        "max_frame_diff": round(max(diffs) if diffs else 0.0, 3),
        "frozen_runs": frozen_runs,
        "flash_frames": flashes,
        "max_flashes_per_sec": max_flashes_per_sec,
        "flash_safe": max_flashes_per_sec <= 3,
        "jump_frames": jumps[:40],
        "beat_alignment": beat_align,
    }
    (out_dir / "motion_audit.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    md = [
        "# Motion Audit Report",
        "",
        f"- **File**: `{video.name}`",
        f"- **Format**: {meta['width']}×{meta['height']} · {meta['fps']} fps · {frame_count} frames · {meta['duration_s']} s · `{meta['codec']}` · audio={'yes' if meta['has_audio'] else 'no'}",
        f"- **Median frame diff**: {report['median_frame_diff']} (max {report['max_frame_diff']})",
        f"- **Frozen runs (≥3 frames, diff < {freeze_thr})**: {frozen_runs if frozen_runs else 'none'}",
        f"- **Max flashes / 1 s window**: {max_flashes_per_sec} ({'PASS ≤3/s' if report['flash_safe'] else 'WARN >3/s'})",
    ]
    if beat_align:
        md += ["", "| Jump Frame | Time (s) | Nearest Beat (s) | Offset (ms) |", "| ---: | ---: | ---: | ---: |"]
        for row in beat_align[:12]:
            md.append(f"| F{row['frame']} | {row['t']:.3f} | {row['nearest_beat_s']:.3f} | {row['offset_ms']:+.1f} |")
    (out_dir / "motion_audit.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description="Audit encoded MP4 motion continuity and flash rate")
    ap.add_argument("video")
    ap.add_argument("--beats", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--freeze-thr", type=float, default=0.65)
    args = ap.parse_args()
    res = audit_video(Path(args.video), Path(args.beats) if args.beats else None, Path(args.out), freeze_thr=args.freeze_thr)
    print(json.dumps({k: res[k] for k in ("frames", "median_frame_diff", "frozen_runs", "max_flashes_per_sec", "flash_safe")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
