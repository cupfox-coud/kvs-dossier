---
description: Analyse a music track into beats.json (BPM, beats, bars, drum hits, vacuums, drops) and write a bar-aligned storyboard skeleton
argument-hint: <audio file on the PC> [film folder] [--bpm N] [--start S --dur D]
---

Beat-sync for: **$ARGUMENTS**

1. Resolve the film folder (default: the current project under `projects/` or `demos/`). Copy the track to `<film>/public/bgm.<ext>` on the PC if it is elsewhere.
2. Run (local form; in the remote mirror use `tools/remote/kvs-remote.sh py "<tool>.py <args>"`, see `CLAUDE.md` → Runtime environment):
   `uv run --project tools python tools/beat_analyzer.py <film>/public/bgm.wav -o <film>/beats.json --fps 30 --plot <film>/audit/beats.png --storyboard <film>/storyboard.skeleton.json [--bpm N] [--start S --dur D]`
   No track? `uv run --project tools python tools/bgm_synth.py <film>/public/bgm.wav --bpm 120 --bars 16 --drop-bar 8` first (temp track; say so in the delivery).
3. Look at `beats.json`, `storyboard.skeleton.json` and `audit/beats.png` (remote mirror: pull them first). Check: is the detected BPM musically right (half/double time?), is the downbeat on the kick, is the strongest drop where the ear says, and what does the energy curve do second by second (`drive_by_sec`, `section_by_sec`)? `vacuums` lists true vacuums only; a track may have none, and then the film has none. If something is off, rerun with `--bpm` or a different `--start`.
4. Report in a small table: BPM, frames per beat, bars, each segment with frames, energy and drive, true vacuums (if any), drops. Then turn the skeleton into `storyboard.json` (acts on the section edges, snapped to bars; the drop is the hinge of the film).
5. Show the plot to the user as an image link.
