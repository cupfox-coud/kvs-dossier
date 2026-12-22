#!/usr/bin/env python3
"""handoff.py : quantitative cut-seam velocity & turn-angle auditor with offline HTML viewer.

    uv run --project tools python tools/motion/handoff.py paths.csv [--joins cuts.csv] --out metrics_dir
    uv run --project tools python tools/motion/handoff.py --selftest
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import math
import sys
import tempfile
from collections import defaultdict
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")


def _load_paths(path: Path) -> dict[tuple[str, str, str], list[dict]]:
    tracks: dict[tuple[str, str, str], list[dict]] = defaultdict(list)
    with open(path, "r", encoding="utf-8") as fp:
        for row in csv.DictReader(fp):
            if row.get("status", "ok") != "ok":
                continue
            key = (row["source"], row["shot"], row["anchor"])
            tracks[key].append(
                {
                    "frame": int(row["frame"]),
                    "t": float(row["t"]),
                    "x": float(row["x"]),
                    "y": float(row["y"]),
                }
            )
    for rows in tracks.values():
        rows.sort(key=lambda r: r["frame"])
    return tracks


def _step_rows(tracks: dict[tuple[str, str, str], list[dict]]) -> tuple[list[dict], dict[str, dict]]:
    steps: list[dict] = []
    spans: dict[str, dict] = {}
    for (src, shot, anchor), pts in sorted(tracks.items()):
        tid = f"{src}:{shot}:{anchor}"
        if len(pts) < 2:
            continue
        total_len = 0.0
        peak_spd = 0.0
        peak_f = pts[0]["frame"]
        for i in range(1, len(pts)):
            a, b = pts[i - 1], pts[i]
            dt = b["t"] - a["t"]
            if dt <= 0 or b["frame"] - a["frame"] > 2:
                continue
            dx, dy = b["x"] - a["x"], b["y"] - a["y"]
            dist = math.hypot(dx, dy)
            spd = dist / dt
            ang = math.degrees(math.atan2(dy, dx))
            total_len += dist
            if spd > peak_spd:
                peak_spd = spd
                peak_f = b["frame"]
            steps.append(
                {
                    "source": src, "shot": shot, "anchor": anchor,
                    "f0": a["frame"], "f1": b["frame"], "t": round(b["t"], 6),
                    "dx": round(dx, 3), "dy": round(dy, 3),
                    "speed_px_s": round(spd, 2), "angle_deg": round(ang, 2),
                }
            )
        net = math.hypot(pts[-1]["x"] - pts[0]["x"], pts[-1]["y"] - pts[0]["y"])
        spans[tid] = {
            "frames": [pts[0]["frame"], pts[-1]["frame"]],
            "samples": len(pts),
            "path_px": round(total_len, 2),
            "net_px": round(net, 2),
            "efficiency": round(net / total_len, 3) if total_len > 1e-3 else 0.0,
            "peak_speed_px_s": round(peak_spd, 2),
            "peak_frame": peak_f,
        }
    return steps, spans


def _vec_at(pts: list[dict], frame_idx: int, side: str) -> tuple[float, float, float] | None:
    by_f = {p["frame"]: p for p in pts}
    if frame_idx not in by_f:
        return None
    if side == "exit":
        prev = by_f.get(frame_idx - 1)
        if prev is None:
            return None
        cur = by_f[frame_idx]
        dt = cur["t"] - prev["t"]
        if dt <= 0:
            return None
        return ((cur["x"] - prev["x"]) / dt, (cur["y"] - prev["y"]) / dt, dt)
    nxt = by_f.get(frame_idx + 1)
    if nxt is None:
        return None
    cur = by_f[frame_idx]
    dt = nxt["t"] - cur["t"]
    if dt <= 0:
        return None
    return ((nxt["x"] - cur["x"]) / dt, (nxt["y"] - cur["y"]) / dt, dt)


def _turn_angle(vx0: float, vy0: float, vx1: float, vy1: float) -> float:
    m0 = math.hypot(vx0, vy0)
    m1 = math.hypot(vx1, vy1)
    if m0 < 1e-3 or m1 < 1e-3:
        return 0.0
    a0 = math.atan2(vy0, vx0)
    a1 = math.atan2(vy1, vx1)
    return math.degrees((a1 - a0 + math.pi) % (2.0 * math.pi) - math.pi)


def _eval_joins(tracks: dict[tuple[str, str, str], list[dict]], joins_csv: Path | None) -> list[dict]:
    if not joins_csv or not joins_csv.exists():
        return []
    out: list[dict] = []
    with open(joins_csv, "r", encoding="utf-8") as fp:
        for row in csv.DictReader(fp):
            src = row["source"]
            ek = (src, row["exit"], row["out_key"])
            ik = (src, row["enter"], row["in_key"])
            last_f = int(row["last"])
            first_f = int(row["first"])
            v_out = _vec_at(tracks.get(ek, []), last_f, "exit")
            v_in = _vec_at(tracks.get(ik, []), first_f, "entry")
            if v_out is None or v_in is None:
                out.append(
                    {
                        "cut": f"{row['exit']} -> {row['enter']}",
                        "handoff": f"{row['out_key']} -> {row['in_key']}",
                        "frames": f"F{last_f}>F{first_f}",
                        "verdict": "MISSING_TRACK",
                    }
                )
                continue
            sp_out = math.hypot(v_out[0], v_out[1])
            sp_in = math.hypot(v_in[0], v_in[1])
            ratio = (sp_in / sp_out) if sp_out > 1e-2 else (0.0 if sp_in < 1e-2 else 999.0)
            turn = _turn_angle(v_out[0], v_out[1], v_in[0], v_in[1])
            ok = (0.70 <= ratio <= 1.35 and abs(turn) <= 18.0) or (sp_out < 30.0 and sp_in < 60.0)
            out.append(
                {
                    "cut": f"{row['exit']} -> {row['enter']}",
                    "handoff": f"{row['out_key']} -> {row['in_key']}",
                    "frames": f"F{last_f}>F{first_f}",
                    "exit_speed_px_s": round(sp_out, 1),
                    "entry_speed_px_s": round(sp_in, 1),
                    "speed_ratio": round(ratio, 3),
                    "turn_deg": round(turn, 2),
                    "verdict": "PASS" if ok else "WARN",
                }
            )
    return out


def _write_html(out_path: Path, tracks: dict, steps: list[dict], joins: list[dict]) -> None:
    payload = {
        "tracks": {f"{k[0]}:{k[1]}:{k[2]}": v for k, v in sorted(tracks.items())},
        "steps": steps,
        "joins": joins,
    }
    data_json = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    doc = f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>KVS Motion Handoff Inspector</title>
<style>
body{{margin:0;background:#101319;color:#eaeef5;font:13px/1.45 system-ui,sans-serif;padding:16px}}
h1{{margin:0 0 10px;font-size:17px;letter-spacing:.04em}}
.bar{{display:flex;gap:12px;align-items:center;margin-bottom:10px;flex-wrap:wrap}}
select,button,input{{background:#1b202b;color:#eaeef5;border:1px solid #353c4d;padding:5px 9px;border-radius:4px}}
canvas{{background:#0b0d12;border:1px solid #282e3d;display:block;width:100%;max-width:1120px;margin-bottom:12px}}
table{{border-collapse:collapse;width:100%;max-width:1120px;font-variant-numeric:tabular-nums}}
th,td{{border-bottom:1px solid #252b38;padding:6px 8px;text-align:left}}
.pass{{color:#56d364;font-weight:600}} .warn{{color:#f2cc60;font-weight:600}}
</style></head><body>
<h1>KVS v2.0 · Cut-Seam Velocity & Trajectory Viewer</h1>
<div class="bar">
<label>Track <select id="sel"></select></label>
<button id="play">Play / Pause (Space)</button>
<input id="scrub" type="range" min="0" max="0" value="0" style="width:260px">
<span id="info"></span>
</div>
<canvas id="cv" width="1120" height="420"></canvas>
<canvas id="sp" width="1120" height="200"></canvas>
<table><thead><tr><th>Cut</th><th>Handoff</th><th>Frames</th><th>Exit px/s</th><th>Entry px/s</th><th>Ratio</th><th>Turn</th><th>Verdict</th></tr></thead>
<tbody>{''.join(f"<tr><td>{html.escape(j['cut'])}</td><td>{html.escape(j['handoff'])}</td><td>{j['frames']}</td><td>{j.get('exit_speed_px_s','-')}</td><td>{j.get('entry_speed_px_s','-')}</td><td>{j.get('speed_ratio','-')}</td><td>{j.get('turn_deg','-')}°</td><td class=\"{'pass' if j['verdict']=='PASS' else 'warn'}\">{j['verdict']}</td></tr>" for j in joins)}</tbody></table>
<script>
const D={data_json};const keys=Object.keys(D.tracks);const sel=document.getElementById('sel');
keys.forEach(k=>{{const o=document.createElement('option');o.value=o.textContent=k;sel.appendChild(o);}});
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');const sp=document.getElementById('sp'),sctx=sp.getContext('2d');
const sc=document.getElementById('scrub'),info=document.getElementById('info');let idx=0,playing=false,tm=null;
function draw(){{
  const k=sel.value;const pts=D.tracks[k]||[];sc.max=Math.max(0,pts.length-1);idx=Math.min(idx,Math.max(0,pts.length-1));sc.value=idx;
  ctx.clearRect(0,0,cv.width,cv.height);ctx.strokeStyle='#222836';ctx.lineWidth=1;
  ctx.strokeRect(40,20,1040,380);
  if(pts.length){{
    ctx.beginPath();ctx.strokeStyle='#4e8dff';ctx.lineWidth=2;
    pts.forEach((p,i)=>{{const x=40+(p.x/1920)*1040,y=20+(p.y/1080)*380;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}});ctx.stroke();
    const p=pts[idx];const x=40+(p.x/1920)*1040,y=20+(p.y/1080)*380;
    ctx.fillStyle='#ff9a3c';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
    info.textContent=`F${{p.frame}}  t=${{p.t.toFixed(3)}}s  (${{p.x.toFixed(1)}}, ${{p.y.toFixed(1)}})`;
  }}
  sctx.clearRect(0,0,sp.width,sp.height);
  const st=D.steps.filter(r=>`${{r.source}}:${{r.shot}}:${{r.anchor}}`===k);
  if(st.length){{
    const maxS=Math.max(100,...st.map(r=>r.speed_px_s));
    sctx.beginPath();sctx.strokeStyle='#56d364';sctx.lineWidth=2;
    st.forEach((r,i)=>{{const x=40+(i/Math.max(1,st.length-1))*1040,y=180-(r.speed_px_s/maxS)*150;i?sctx.lineTo(x,y):sctx.moveTo(x,y);}});sctx.stroke();
    sctx.fillStyle='#9aa4b8';sctx.fillText(`Peak ${{maxS.toFixed(0)}} px/s`,46,20);
  }}
}}
sel.onchange=()=>{{idx=0;draw();}};sc.oninput=()=>{{idx=+sc.value;draw();}};
document.getElementById('play').onclick=()=>{{playing=!playing;if(playing)tm=setInterval(()=>{{const n=(D.tracks[sel.value]||[]).length;idx=(idx+1)%Math.max(1,n);draw();}},1000/30);else clearInterval(tm);}};
onkeydown=e=>{{if(e.code==='Space'){{e.preventDefault();document.getElementById('play').click();}}if(e.code==='ArrowRight'){{idx++;draw();}}if(e.code==='ArrowLeft'){{idx=Math.max(0,idx-1);draw();}}}};
draw();
</script></body></html>"""
    out_path.write_text(doc, encoding="utf-8")


def run_handoff(paths_csv: Path, joins_csv: Path | None, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    tracks = _load_paths(paths_csv)
    steps, spans = _step_rows(tracks)
    joins = _eval_joins(tracks, joins_csv)

    with open(out_dir / "steps.csv", "w", newline="", encoding="utf-8") as fp:
        fields = ["source", "shot", "anchor", "f0", "f1", "t", "dx", "dy", "speed_px_s", "angle_deg"]
        w = csv.DictWriter(fp, fieldnames=fields)
        w.writeheader()
        w.writerows(steps)
    (out_dir / "spans.json").write_text(json.dumps(spans, indent=2, ensure_ascii=False), encoding="utf-8")
    (out_dir / "joins.json").write_text(json.dumps(joins, indent=2, ensure_ascii=False), encoding="utf-8")

    lines = [
        "# Cut-Seam Velocity Handoff Summary",
        "",
        "| Cut | Handoff | Frames | Exit px/s | Entry px/s | Ratio | Turn | Verdict |",
        "| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- |",
    ]
    for j in joins:
        lines.append(
            f"| {j['cut']} | {j['handoff']} | {j['frames']} | {j.get('exit_speed_px_s', '-')} | "
            f"{j.get('entry_speed_px_s', '-')} | {j.get('speed_ratio', '-')} | {j.get('turn_deg', '-')}° | {j['verdict']} |"
        )
    if not joins:
        lines.append("| (no joins provided) | - | - | - | - | - | - | - |")
    (out_dir / "handoff_summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    _write_html(out_dir / "motion.html", tracks, steps, joins)
    return {"tracks": len(tracks), "steps": len(steps), "joins": joins, "out_dir": str(out_dir)}


def _selftest() -> None:
    with tempfile.TemporaryDirectory() as td:
        root = Path(td)
        p_csv = root / "paths.csv"
        j_csv = root / "cuts.csv"
        with open(p_csv, "w", newline="", encoding="utf-8") as fp:
            w = csv.writer(fp)
            w.writerow(["source", "shot", "anchor", "frame", "t", "x", "y", "status"])
            for f in range(0, 11):
                w.writerow(["test", "s1", "a", f, f"{f / 60:.6f}", f"{100 + f * 10:.3f}", "500.0", "ok"])
            for f in range(11, 21):
                w.writerow(["test", "s2", "b", f, f"{f / 60:.6f}", f"{200 + (f - 10) * 10:.3f}", "500.0", "ok"])
            for f in range(21, 31):
                w.writerow(["test", "s3", "c", f, f"{f / 60:.6f}", "300.0", f"{500 + (f - 20) * 20:.3f}", "ok"])
        with open(j_csv, "w", newline="", encoding="utf-8") as fp:
            w = csv.writer(fp)
            w.writerow(["source", "exit", "out_key", "last", "enter", "in_key", "first"])
            w.writerow(["test", "s1", "a", "10", "s2", "b", "11"])
            w.writerow(["test", "s2", "b", "20", "s3", "c", "21"])
        res = run_handoff(p_csv, j_csv, root / "out")
        assert len(res["joins"]) == 2
        assert res["joins"][0]["verdict"] == "PASS" and abs(res["joins"][0]["speed_ratio"] - 1.0) < 0.01
        assert res["joins"][1]["verdict"] == "WARN" and abs(res["joins"][1]["turn_deg"] - 90.0) < 0.1
        assert (root / "out/motion.html").exists()
    print("handoff.py selftest PASS")


def main() -> None:
    ap = argparse.ArgumentParser(description="Measure cut-seam velocity handoff across shots")
    ap.add_argument("paths", nargs="?")
    ap.add_argument("--joins", default="")
    ap.add_argument("--out", default="metrics")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()

    if args.selftest:
        _selftest()
        return
    if not args.paths:
        ap.error("Provide paths.csv or --selftest")
    res = run_handoff(Path(args.paths), Path(args.joins) if args.joins else None, Path(args.out))
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
