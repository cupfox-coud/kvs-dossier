---
name: visual-qa-critic
description: Scoring sheet and cheapness checklist for reviewing a rendered concept film from contact sheets. Used by the visual-qa-critic sub-agent on every assembly and by /visual-audit. Also useful to any builder as a self-check before reporting.
---

# Cinema-grade PV review sheet

Evidence: `<film>/audit/contact_*.jpg` (picked frames), `<film>/audit/strip_*.jpg` (every 4th frame of the film, in order), `<film>/audit/frames/`, `<film>/audit/audit.json`. The picture decides; measurements only point at frames worth opening.

## Automatic fails (any one = FAIL, whatever the score)

| Code | Finding |
|---|---|
| F1 | A generated 16:9 picture or TK66 clip shown full-frame with only text / grain / vignette on it |
| F2 | TK66 footage on screen longer than 3.5 s without two visible code enhancements |
| F3 | Figurative subject with fewer than 2 different hero cutout poses, or TK66 share outside 25–45%, or the subject drawn as crude code shapes |
| F4 | A hero shot without four depth layers, or whose mid-behind type/halo is not partly covered by the hero |
| F5 | Missing inventory: no sandwich giant type; neither a style lens nor a 5–9 flash run; no dense UI / kinetic type segment |
| F6 | A shot that reads as a known film re-skinned (same composition + motif + palette role) |
| F7 | Broken render: blank or black frame that is not a designed vacuum or impact, missing texture, clipped type, visible cutout halo or cropped limb |

## Score (100)

| Block | Points | Full marks when |
|---|---|---|
| Layering & depth | 20 | every hero shot shows four layers and parallax between two frames; clips sit inside code, not under it |
| Graphic design | 20 | 3+1 palette held (accent < ~5%); giant vs micro type; grid with one diagonal break; a quiet zone per dense frame; no flat fills |
| Media collision | 15 | ≥ 2 looks of the same subject; lens or flash run reads clearly; AI art, 3D and type feel like one family (one drawing style, one tone ramp) |
| Rhythm (from sheet labels + audit.json) | 15 | cuts on beat frames; vacuum before the drop is really empty; drop is the densest passage; no look > 4 s except the landing |
| Motion evidence (from the strips) | 10 | cut ±1 frames show a mechanism or impact; held shots differ slightly between samples (drift), nothing frozen, nothing linear-looking |
| Asset quality | 10 | cutouts clean on both light and dark grounds, lit and grounded (rim, separation); clips alive and on-model |
| Finish & micro-detail | 10 | grain/halftone texture, ticks and read-outs, legible micro type, contrast ≥ 0.4 on non-vacuum frames |

PASS = no automatic fail **and** score ≥ 80.

## Cheapness landmines (name them when seen)

- **PPT**: flat ground + centred mid-sized text; a "title slide".
- **Sticker**: cutout with no rim, no shadow, no overlap with anything; hero beside the type instead of in front of it.
- **Filter**: one style over the whole clip for seconds (no lens edge, no cut).
- **Screensaver 3D**: bare render pushing forward, default lighting, nothing 2D sharing the frame.
- **Uniform noise**: density everywhere, no quiet zone; or HUD thick and centred.
- **Rainbow**: more than 3+1 colours; AI art in full natural colour inside a limited palette.
- **Timid type**: everything 40–80 px; nothing giant, nothing micro.
- **Template**: the same transition three times; every shot the same length.
- **Fog**: low contrast, grey-on-grey, haze over 3D.
- **Dead hold**: two samples of a held shot are pixel-identical.
- **Leaked scaffolding**: the edit's own data on screen (bar, beat, BPM), one label with two different values in a frame, labels sliced by the frame edge, type or a mask that slips over the head it should sit behind.

## Reading the measurement line on a contact cell

`detail` share of edge pixels (designed frames 0.08–0.30) · `flat` share of dead-flat pixels (over 0.8 on a non-vacuum frame = empty) · `empty` share of blank blocks (quiet zone 0.1–0.4 is healthy; 0 = uniform noise; over 0.7 = empty) · `contrast` p95–p05 luma · `pal` share of pixels near the 3+1 palette (designed frames ≥ 0.6; AI art lowers it, which is fine if it stays in family).

## Output

Use the exact report structure in `.claude/agents/visual-qa-critic.md`: VERDICT, SCORE, AUTOMATIC FAILS, PER ACT, RECTIFICATION CHECKLIST (frame-numbered, each item checkable on the next sheet), INVENTORY, WHAT IS GOOD.
