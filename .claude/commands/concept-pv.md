---
description: Full director-to-delivery run for a concept film (interview → proposals → bible → beats → storyboard → parallel production → independent review → 1080p MP4)
argument-hint: <the idea, however rough> [bgm file]
---

Run the whole Kinetic Vision Studio pipeline for: **$ARGUMENTS**

Follow `CLAUDE.md` exactly (v2.2, all 13 skills live natively under `.claude/skills/`, including `ice-motion-design` with its 28 Bezier curves and 5 × 33³ `.cube` LUTs). In order:

1. **Interview** (`director-interview` skill): one round of 4–6 multiple-choice questions, then three proposals via `style-dna-mixer`. Wait for the user's choice.
2. **Lock the bible**: create `projects/<slug>/` (copy the structure of `demos/fathom`), write `interview.md`, `director-bible.json`, `src/theme.ts`.
3. **Beat sheet**: `/beat-sync` on the user's track, or `tools/bgm_synth.py` for a temp track at the agreed BPM. Lock `beats.json`.
4. **Storyboard & Pre-Vis**: read the music first (`drive_by_sec`, `section_by_sec`, true vacuums). Pick the engine (**default `gl_engine/`** v2.2 Python+OpenGL 4.3 shutter printer with 33³ `.cube` LUTs, `fx["paper"]` cotton emulsion, `serif_italic`/`vtext`/`draw_mixed_line`, frost/caustic/duotone/glass shaders & split-part `PuppetRig` for concept/rhythm/character PVs; `engine/` Remotion for data/ranking UI panels; `ae-motion-craft` only for explicit `.aep` deliverables), pick the track (`character` | `dossier`), fix the length from the asset budget (`11 + 4 × clips + 4 × cutouts + 2 × plates` s — **NO `F12` self-waiver**), plan an **Art-Plate Foundation (≥ 6–10 cohesive custom plates/cutouts/split cels for any film ≥ 15 s)** with **light×dark tonal polarity & ≥ 3 editorial font voices**, and compose this film's own chain from the module pool (`knowledge/07` + `knowledge/08-optical-motion-craft.md`). Check `<film>/raw/plates_sheet.jpg` AND 3-value grayscale thumbnails (`tools/motion/value_study.py`) before polishing shaders.
5. **Dispatch** (announce each dispatch): `asset-producer` in the background with the Art-Plate Foundation & clip order (`--seq --bg` for `gl_engine` RGBA moving characters + mandatory `raw/plates_sheet.jpg`); `act-builder` × 2–3 in parallel, one file each (`src/shots/sN.py` or `src/acts/ActN.tsx`).
6. **Assemble & Measure**: integrate returned acts/shots, render draft stills (`--scale 0.5`), run `gl_engine tracks` + `tools/motion/handoff.py` (velocity continuity across cuts) and `frame_inspector.py` / `tools/motion/motion_audit.py`.
7. **Review (Max 3 Rounds)**: dispatch `visual-qa-critic` (read-only) on contact sheets + `01_value_study.png` + `joins.json` + `motion_audit.md` against **`F1–F18`**. If `F17` (zero-art / plastic neon-black / single-font) or `F18` (meta-copy / 2012 C4D extruded text) triggers, stop code tweaking and build the Art-Plate Foundation first. Fix at `--scale 0.5` / `--range` → re-inspect → re-review (max 3 rounds; minor hair-gap specks deduct 2–4 pts instead of looping endlessly). Never grade it yourself.
8. **Deliver**: single final `1080p60` (or `4K60`) master export (+ optional multi-aspect `gl_engine covers --ratios 16:9,4:3,9:16`), linked as a playable video; Production Team Division-of-Labour Receipt (`receipt.md`); 3–5 optional refinement candidates.
