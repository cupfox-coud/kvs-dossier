---
description: Full director-to-delivery run for a concept film (interview → proposals → bible → beats → storyboard → parallel production → independent review → 1080p MP4)
argument-hint: <the idea, however rough> [bgm file]
---

Run the whole Kinetic Vision Studio pipeline for: **$ARGUMENTS**

Follow `CLAUDE.md` exactly. In order:

1. **Interview** (`director-interview` skill): one round of 4–6 multiple-choice questions, then three proposals via `style-dna-mixer`. Wait for the user's choice.
2. **Lock the bible**: create `projects/<slug>/` (copy the structure of `demos/fathom`), write `interview.md`, `director-bible.json`, `src/theme.ts`.
3. **Beat sheet**: `/beat-sync` on the user's track, or `tools/bgm_synth.py` for a temp track at the agreed BPM. Lock `beats.json`.
4. **Storyboard**: `storyboard.json` with acts on bar lines, a role for every shot (`hybrid-asset-director` skill), enhancements for every TK66 shot. Compute the bidirectional ratio gate and fix the plan until it passes. Show the user the act table (one screen) and proceed unless they object.
5. **Dispatch** (announce each dispatch): `asset-producer` in the background with the asset order; `act-builder` × 2–3 in parallel, one file each. The director writes `Film.tsx`, `Root.tsx`, act stubs first so everything compiles.
6. **Assemble**: integrate returned acts, type-check, render `Film`, run `tools/frame_inspector.py`.
7. **Review**: dispatch `visual-qa-critic` (read-only) on the contact sheets. FAIL → fix (small fixes yourself, act-sized fixes back to the act's builder) → re-inspect → re-review. Repeat until PASS. Never grade it yourself.
8. **Deliver**: final 1080p H.264 MP4 in `<film>/out/`, linked as a playable video; the Production Team Division-of-Labour Receipt; 3–5 refinement candidates you noticed yourself.
