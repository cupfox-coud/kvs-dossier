---
name: hybrid-asset-director
description: Plans and orders generated assets for a film - the four-role licence (HERO_CUTOUT, PLATE_OR_TEX, TK66_CLIP, CODE_NATIVE), prompt templates for cutouts, plates and first frames, credit-aware dual image routing (codex image / image API), and the code-enhancement recipes every TK66 clip must carry. Use when writing storyboard.json shots, the asset order for the asset-producer, or any image / video generation prompt.
---

# Hybrid asset director

Full rules: `knowledge/05-hybrid-asset-bible.md`. This is the working checklist.

## 1. Before ordering anything: role per shot

For each shot in `storyboard.json` write `role`, `assets`, `tk66_share`, and for any shot with TK66 footage `enhancements` (≥ 2, different families). Then compute the gate:

- code share 50–70% · TK66 share 25–45% (figurative films) · ≥ 2 hero poses · no clip > 3.5 s bare.
- If the film is figurative and the plan has no cutouts or no TK66: that is the overkill failure. Add them.
- If a shot is "clip + title": that is the lazy failure. Re-plan it as a sandwich or add two enhancements.

## 2. Prompt templates

**Role A · hero cutout**
```
<subject sentence>. <pose and angle, what trails>.
<art_direction.illustration, verbatim>.
Whole subject inside the frame with clear margin on every side, nothing cropped.
Flat, even, single-colour <key colour> background; no gradient, no floor, no cast shadow, no props, no text.
No <key colour> tint or reflection on the subject. Crisp outer contour. Portrait 2:3.
```
**Role B · plate / texture**
```
<place or material>, no character, no creature, no text.
<art_direction.illustration, verbatim>. 16:9.
Leave <zone> calm and <dark|light> (a hero and large type will sit there).
```
**Role C · first frame** (image) and **motion prompt** (TK66)
```
First frame: 16:9, <subject in extreme action>, strong diagonal, trailing parts stretched; <calm zone for type/HUD>. <style sentence>.
Motion: <what moves, how violently> ; <secondary motion> ; <camera move> ; <tempo>.   (motion and camera only, no look words)
```
From the second image on, attach the first accepted hero as a reference so everything is one family.

## 3. Routing (both channels, automatic failover)

```
uv run --project tools python tools/route_ledger.py pick --count N        # plan: who makes how many
uv run --project tools python tools/route_ledger.py balance <credits>     # after querying channel B (free)
uv run --project tools python tools/route_ledger.py report A|B ok|no_credit|rate_limited|failed --asset <id> --note "..."
```
- Channel A `codex image`: skill `gpt-image`. Channel B `image API`: skill `image2`.
- Use whichever has credit and answers. Any failure → report → pick → same prompt on the other channel. Never stop on one channel's error, never loop on it.
- If fewer images are possible than planned: heroes, then clip first frames, then plates.

## 4. TK66 (skill `minimax-h3-unified`, provider `tk66`)

- Only for motion code cannot fake: cloth and hair in wind, fluids, fire, smoke, 360° dives, macro eyes and light flow, crowds of organic things.
- 1080p, shortest duration that contains the slice. Live price with `--check`, exact `--confirm-credits`, receipts kept, resume on timeout.
- Conform: `asset_prep.py video --fps <film> --size 1920x1080 --start S --dur D`. Slice 1.2–3.5 s.

## 5. Enhancement recipes for a TK66 shot (≥ 2 families)

| Recipe | Parts |
|---|---|
| "Instrument" | `TacticalHUD` reticle locked on subject + `ShaderLayer` ellipse lens (`ascii`/`blueprint`) + `Letterbox` breathing |
| "Depth" | `FormulaField` near and blurred + `Bokeh` + `SandwichText` composited through the clip |
| "Back plate" | `SandwichStage back={vid()}` + hero cutout + giant type behind the hero |
| "Print" | `ShaderLayer style="film"` on the footage + scan `band` lens in `benday`/`riso` + impact frame on the bar |
| "Break" | clip → `VoronoiShatter` / `IsoCubeFlip` entering before the clip ends + a punch with ink-plate slip (`chroma`) |

## 6. The asset order (what the asset-producer receives)

A markdown file in the film folder: art-direction sentences, one table of images (id, role, spec), one table of clips (id, first frame, motion prompt, slice length), routing state, budget. See `demos/fathom/asset-order.md`.
