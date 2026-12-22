---
name: hybrid-asset-director
description: Plans and orders generated assets for a film - the four-role licence (HERO_CUTOUT, PLATE_OR_TEX, TK66_CLIP, CODE_NATIVE), prompt templates for cutouts, plates and first frames, credit-aware dual image routing (codex image / image API), and the code-enhancement recipes every TK66 clip must carry. Use when writing storyboard.json shots, the asset order for the asset-producer, or any image / video generation prompt.
---

# Hybrid asset director

Full rules: `knowledge/05-hybrid-asset-bible.md`. This is the working checklist.

## 1. Before ordering anything: role per shot

First read the music (`beats.json → section_by_sec / drive_by_sec`) and count what the film can afford. Then, in this order:

1. **Track**: `storyboard.json → track` = `character` (character story, anime PV, MV) or `dossier` (abstract, hard product, technical).
2. **Length from the assets, not the other way round**: `max seconds = 11 + 4 × clips + 4 × cutouts + 2 × scene plates`. 2 cutouts + 4 clips ⇒ 25–35 s. For 45–60 s order 6–8 different clips or painted scenes now, or cut the music to fit.
3. **Per shot** write `role`, `assets`, `tk66_share` (or `organic_share`) and, for a shot with footage, `fusion`: how it joins the film (grade, bars, type behind, foreground depth, impact, time-ramp). No quota of layers.
4. **Compute the gate**:
   - `character`: organic motion 45–65%, code highlights 35–55% · `dossier`: code 50–70%, organic 25–45% if figurative · ≥ 2 hero poses.
   - No set piece twice; no still cutout standing over 0.8 s (plan a clip and its `matte-video` moving foreground for every stand longer than that: no extra credits); one vacuum at most and only on a true vacuum; the ending chosen from the four forms (`knowledge/01` §7), a dossier card only with `ending_reason`.
   - The chain is not FATHOM's (`knowledge/07`: compose from the module pool, new opening).
- If the film is figurative and the plan has no cutouts or no clips: that is the overkill failure. Add them.
- If a shot is "clip + title": that is the lazy failure. Re-plan it as a sandwich or fuse it (§5).
- If a shot has layers whose only reason is the ratio, or anything on a face: that is the vandal failure. Delete the layers. If the ratio then fails, the film is too long for its art: shorten it.
- If the organic share is short: order more clips. Never make up the difference with filler 3D or empty screens.

### Engines first (decide before any prompt is written)

- **Default for Concept PV / Rhythm PV / Mixed-Media Character PV:** **`gl_engine/`** (Python + OpenGL 4.3 linear-light optical printer with shutter motion blur, 33³ `.cube` LUTs, and split-part `PuppetRig`). For hero characters, prefer either **split-part native-res RGBA layers** (`positions.json` → `PuppetRig`, 100% original resolution + zero video generation blur!) or clips with `--seq --bg` (`asset_prep.py matte-video ... --seq --bg` → `MediaBank.load_sequence(...)`). Cap diffusion clips strictly at **2–4** per short film (anti-diffusion-slop).
- **Remotion (`engine/`):** used for data-driven ranking UI panels / dashboards (e.g., AI leaderboard panels) or spliced seamlessly after a `gl_engine` PV intro.
- A figure seen for more than 0.8 s needs a **clip** (Role C); plan its `matte-video` cut (GPU, no credits) so type can stand behind the moving figure. Cutouts (Role A) feed the `PosterFlashRun` posters (or live halftone print cutouts in `gl_engine`) and nothing longer than 0.8 s static.
- A fight, a blade's light, bullets, a rain burst, a splash, breaking glass: order it as **footage**, or render it in **Blender**. Code never draws it (F16).
- A hard-surface or optical set piece (instrument, glass, mirror tunnel, a picture shattering): **`tools/blender_render.py`** (no credits; `knowledge/04` §C) or `gl_engine`'s raymarched `p.chrome(...)` (for live depth-tested ribbon/type weaving), listed in the asset order as `role: CODE_NATIVE, engine: blender|gl_engine`.
- **Scale-aware assets:** for 4K (`scale=2.0`) delivery, keep hero cutouts ≥ 2000 px on the long side and plates ≥ 2560×1440.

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

## 5. Fusion recipes for a clip or a portrait (first, do no harm)

Rules and the ban list: `knowledge/05` §4. Nothing on eyes or faces; no note cards, clip-art, cords or text walls; no quota.

| Recipe | Parts |
|---|---|
| "Graded cinema" | `ClipFx` grade into the film's inks + `Letterbox` breathing + time-ramp to the beat + 1-frame impact on the bar |
| "Depth" | giant type *behind* the figure (`ClipFx mode="key"` / `SandwichStage back={vid()}`) + `Bokeh` or far out-of-focus glass at the frame edges |
| "Back plate" | `SandwichStage back={vid()}` + hero cutout + giant type behind the hero, on a camera move |
| "Light" | flare / light leak / `SpeedLines` along the motion + punch with ink-plate slip (`chroma`) on the hit |
| "Slice" (restrained) | one lens `band` or small ellipse on a hand, a prop, an edge; brief; never the face |
| "Break" | clip → `VoronoiShatter` / `IsoCubeFlip` / dive entering before the clip ends |

## 6. The asset order (what the asset-producer receives)

A markdown file in the film folder: art-direction sentences, one table of images (id, role, spec), one table of clips (id, first frame, motion prompt, slice length), routing state, budget. See `demos/fathom/asset-order.md`.
