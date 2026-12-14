---
description: One-click frame sampling of a film and an independent review by the read-only visual-qa-critic sub-agent
argument-hint: [film folder] [rendered mp4]
---

Visual audit for: **$ARGUMENTS** (default: the film being worked on; default video `<film>/out/Film.mp4`)

1. If there is no current render, render it: `node engine/kvs.mjs render <film> Film`. (Commands here are in the local form, from the project root; in the remote mirror wrap them with `tools/remote/kvs-remote.sh run . "..."` or `py "..."`, see `CLAUDE.md` → Runtime environment.)
2. Sample frames and build the contact sheets (picked frames) and the strips (every 4th frame of the film):
   `uv run --project tools python tools/frame_inspector.py <film> --video <film>/out/Film.mp4`
   (without `--video` it renders the sampled frames straight from the composition).
3. Remote mirror only: pull `<film>/audit/contact_*.jpg`, `strip_*.jpg`, `audit.json` and `audit/frames/` into the mirror so the critic can read them. In a local session they are already in place.
4. **Dispatch the `visual-qa-critic` sub-agent** (read-only, blank context) with only: the film folder path, the list of contact sheets and strips, and the instruction to follow its agent file and the `visual-qa-critic` skill. Do not tell it what you think of the film, what you fixed, or what you hope it says.
5. Post the 【Production Scheduling Announcement】 for the dispatch and, when it returns, its verdict, score and rectification checklist verbatim.
6. FAIL → fix every checklist item (or state why one is wrong, with the frame), re-run steps 1–4. Final render and delivery are allowed only after a PASS.
