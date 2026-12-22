---
description: One-click frame sampling of a film and an independent review by the read-only visual-qa-critic sub-agent
argument-hint: [film folder] [rendered mp4]
---

Visual audit for: **$ARGUMENTS** (default: the film being worked on; default video `<film>/out/Film.mp4`)

1. If there is no current render, render a draft (`gl_engine render <film>/src/film.py --scale 0.5 --samples 12 -o <film>/out/draft.mp4` for `gl_engine` films, or `node engine/kvs.mjs render <film> Film` for Remotion films).
2. Run diagnostics:
   - `gl_engine` films: `tools/motion/value_study.py` → `checks/01_value_study.png`, `gl_engine tracks` + `tools/motion/handoff.py` → `checks/metrics/joins.json`, and `tools/motion/motion_audit.py <mp4> --beats <film>/beats.json --out <film>/checks/audit`.
   - Remotion films (or hybrid): `uv run --project tools python tools/frame_inspector.py <film> --video <film>/out/Film.mp4`.
3. Remote mirror only: pull audit sheets/JSON into the mirror so the critic can read them. In a local session they are already in place.
4. **Dispatch the `visual-qa-critic` sub-agent** (read-only, blank context) with only the film folder path, audit folder, contact sheets/strips, and (when present) `01_value_study.png`, `joins.json`, `motion_audit.md`.
5. Post the 【Production Scheduling Announcement】 and return verdict, score, and rectification checklist verbatim.
6. Apply the split `F7` rule and **`MAX_REVIEW_ROUNDS = 3`**: fix fatal issues at draft res / `--range`, re-audit, stop at PASS or Round 3 (logging minor polish into `receipt.md`).

The critic applies the full automatic-fail list F1–F16 (`.claude/skills/visual-qa-critic/SKILL.md`), including F13 beat twitch, F14 paper-doll stills, F15 a card forced on the ending and F16 fights or physics drawn in code.
