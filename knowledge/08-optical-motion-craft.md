# 08 · Optical Printer & Motion Craft (`gl_engine v2.2` + `tools/motion/` + 8 Integrated Skills)

KVS v2.2 unifies two complementary craft systems under one MIT repository (see `NOTICE.md` for attribution of the 8 Howard Xu / `novahanser` motion-craft skills):

1. **Hybrid Asset Arsenal (`tools/` + `blender_scenes/`):** GPU BiRefNet dynamic video matting (`asset_prep.py matte-video --seq --bg`), **native-resolution split-part character rigs (`PuppetRig` + `positions.json`)**, Blender 5.3 Cycles OptiX hard-surface/glass renders (`blender_render.py`), dual-channel image generation (`codex_image.py` / image API), and restrained TK66 organic footage.
2. **Linear-Light Optical Printer (`gl_engine/`):** Instanced OpenGL 4.3 GPU rendering with **temporal shutter supersampling** (24–38 linear-light sub-frame exposures with R2 jitter and triangular reconstruction), 3-tier HDR bloom, **33³ `.cube` 3D LUT filmic grading (`pearl / brine / indigo / iris / dawn`)**, raymarched metallic light-core 3D with depth-buffer weaving, Voronoi shard fractures, curved depth-sorted 3D typography ribbons, live halftone/engraving/**duotone** media shaders, **Editorial Print & Crystal Craft** (`serif_italic` / `serif_display` / `vtext` / `draw_mixed_line` / `draw_editorial_thread` / `draw_folio_mark`, `mode("screen")` overprinting, luminance-gated cotton paper emulsion `fx["paper"]`, crystalline rime frost `fmode=17`, faceted crystal caustics `fmode=18`, offscreen refractive glass lens `fmode=20`), and **28 named Bezier curves**.

## When to Use Each Engine

| Film / Shot Type | Primary Engine | Why |
|---|---|---|
| Concept PV, Rhythm PV, Kinetic Typography, Mixed-Media Character PV | **`gl_engine/` (Default)** | True linear-light shutter motion blur, pixel-sharp curves, cut-seam velocity handoff, zero browser overhead, seamless RGBA character fusion |
| Data Dashboards, Ranking Panels (e.g., AI leaderboard UI), complex React widgets | **`engine/` (Remotion 4)** | Data-driven React layout, SVG radar/tables, existing UI templates |
| Combined film (e.g., PV intro → ranking UI panel) | **`gl_engine/` → `engine/`** | Match-cut/velocity-handoff splice on the drop/bar into Remotion panel |
| Editable `.aep` handoff requested by client | **`.claude/skills/ae-motion-craft/`** | Only when editable After Effects layers are explicitly required |

## Fusing Moving Characters into `gl_engine`

Never leave `gl_engine` purely abstract when the film features a character:
1. Extract the moving figure with CUDA GPU matting:
   ```powershell
   uv run --project tools python tools/asset_prep.py matte-video raw/hero.mp4 projects/<slug>/public/hero --seq --bg
   ```
2. Load the RGBA sequence inside `<film>/src/film.py` via `MediaBank`:
   ```python
   seq = p.media.load_sequence(ROOT / "public/hero_fg_seq", fps=30)
   ```
3. Composite inside `sandwich(p, back_fn, mid_behind_fn, hero_fn, front_fn)`:
   - `back_fn`: halftone/engraving plate or desaturated `_bg.mp4` (`p.video(...)`)
   - `mid_behind_fn`: giant kinetic typography or luminous ring occluded behind the hero
   - `hero_fn`: `p.sequence(seq, t_sec, ...)` — supports `"direct"` (linear grade), `"halftone"` (live moving halftone dot cutout!), `"engraving"`, or `"silhouette"` with zero rectangular border
   - `front_fn`: lens ticks, blurred foreground shards, clipped halftone detail lens, screen-pinned micro-copy
4. Every layer — character, 3D metal core, giant type, ribbon — shares **the exact same camera matrix, linear color pipeline, HDR bloom, and shutter motion blur**.

## Editorial Print & Crystal Craft (`gl_engine v2.2`, distilled from `iris-vii-r13` & `cryogenic-v14`)

Why museum-grade reference films look breathtaking while pure procedural geometry looks sterile:

| Dimension | `iris-vii-r13` | `cryogenic-v14` | Zero-Art Failure Mode |
|---|---|---|---|
| **Visual Meat (Art Plates)** | 20 ImageGen plates → 713 layer/mask/lettering PNGs | 10 painted plates + 4 split PSDs = 38 native-res cels | 0 images, only `rect/disc/ring/ticks` |
| **Material / Surface Shaders** | `paper`, `press`, `develop`, `drypoint`, `glass` | `emulsion.py` luminance-gated cotton paper, `rime.cpp`, `ice.cpp`, `foil.cpp` | Flat `#07080C` black + neon green |
| **Typography Voices** | Precomposed poster display + CJK vertical columns + postal stamps | 5 contrasting voices (`CutGlass` + `Bodoni` + `Bodoni Italic` + `Poppins` + `Source Han Serif`) | Single `Anton` + `CascadiaMono` repeating 2 words |
| **Hero Copy** | Poetic narrative fragments (swallow, crane, letters, iris) | Emotional lyrics & vertical Japanese lines | `> prompt`, `60 FPS`, `cubic-bezier(...)`, `CYCLES` |

### `gl_engine v2.2` Recipes

1. **Luminance-gated cotton paper stock + `multiply` / `screen` overprinting** (modulates light stock & shadows while keeping midtone faces/crystals clean):
   ```python
   p.fx.update(paper=0.68, paper_scale=1.0)
   p.fill_bg(PAPER, f=(1.0, 4.0, 0.7, 0.0))
   p.mode("multiply")
   p.rect(-120, 0, 960, 720, COBALT)
   p.mode("screen")
   p.disc(280, -140, 320, ACCENT)
   p.mode("normal")
   ```
2. **Multi-face editorial typesetting + vertical CJK + Catmull-Rom thread**:
   ```python
   from gl_engine import draw_mixed_line, draw_editorial_thread, draw_folio_mark
   draw_mixed_line(p, [
       {"text": "Float ", "font": "serif_italic", "size": 124, "color": INK},
       {"text": "into the ", "font": "serif_italic_light", "size": 74, "color": INK, "dy": -6},
       {"text": "VOID", "font": "display", "size": 152, "color": COBALT, "tr": 0.02},
   ], x=0, y=-40, an=0.5)
   p.vtext("透明な光、氷のように", x=760, y=0, size=34, c=INK, font="serif_zh", leading=1.24, an=0.5)
   draw_editorial_thread(p, [(-920, 120), (-360, 60), (240, 210), (920, -40)], w=2.4, c=CRIMSON, progress=u, glow_c=CRIMSON, glow_w=10.0)
   draw_folio_mark(p, "PL. 04", "Glass Archive", -840, -440, ink=INK, accent=CRIMSON, sub="星を配る日")
   ```
3. **Palette-harmonized illustration plates (`style="duotone"`)**:
   ```python
   p.image("public/plate_hero.png", 0, 40, 900, style="duotone", tint=INDIGO, c2=COBALT, preserve=0.42, highlight=0.88)
   ```
   Set `preserve=0.0` for pure 2-ink Risograph poster cuts; `preserve=0.35–0.55` to keep painted nuance while locking into the film's ink ramp.
4. **Crystalline rime frost on lettering (`fmode=17`) & faceted crystal caustics (`fmode=18`)**:
   ```python
   p.text("FROST", 0, 120, 240, ICE_INK, font="serif", an=0.5, c2=FROST_WHITE, f=(17.0, age_0_to_1, 0.022, 0.95))
   p.poly(shard_pts, c=DEEP_SAPPHIRE, c2=ICE_PEARL, f=(18.0, t_sec, 0.012, 0.40))
   ```
5. **Offscreen refractive glass / frosted crystal lens (`fmode=20`)**:
   ```python
   p.layer(0, (0, 0, 0, 0))
   draw_underprint(p)            # artwork + giant headline into L0
   p.layer(3, (0, 0, 0, 1))
   p.rect(0, 0, 1920, 1080, (1, 1, 1, 1), f=(6.0, 0.0, 0.0, 0.0), q=(0, 0, 1.0, 0.0))  # paste L0
   p.disc(140, 0, 290, alpha_mul(ICE_TINT, 0.30), c2=ICE_RIM, f=(20.0, 0.0, 24.0, 0.52), q=(0.30, 0.92, 0.0, 0.0))
   ```

## The Pre-Flight & Convergence Pipeline

1. **Audio Grid:** `tools/beat_analyzer.py` → `beats.json` (`BPM`, `drive_by_sec`, `drops`, `true_vacuum`).
1.5. **Art-Plate Foundation & Contact Sheet Check (MANDATORY for films ≥ 15 s):** Generate **6–10 style-consistent custom plates / transparent cutouts / split-part cels** via `asset-producer` (plus optional 1–3 GPU-matted H3 clips), build `<film>/raw/plates_sheet.jpg` (`tools/sheet.py`), and inspect art cohesion *before* coding `film.py`. Never self-waive `F12`!
2. **3-Value Pre-Vis:** Render key stills early → `tools/motion/value_study.py` → verify `D/M/L` balance, focal mass, single axis, quiet zone, and accent ratio *before* polishing shaders.
3. **Cut-Seam Velocity Proof:** Instrument anchor points with `p.track(...)` → `gl_engine tracks` → `tools/motion/handoff.py` → verify `speed_ratio` (`0.70–1.35`) and `|turn_deg| <= 18°` on continuous joins; inspect `motion.html`.
4. **Draft-Res Iteration (Max 3 Review Rounds):**
   - Review passes render at `--scale 0.5 --samples 12` (or `--range a:b` for localized edits).
   - Independent `visual-qa-critic` checks **`F1–F18`** (incl. Art-Plate Substance, Light×Dark Polarity, Editorial Type, Meta-Copy & C4D Extruded Text) plus motion-judgment criteria (thumbnail hierarchy, read windows, `joins.json`, `motion_audit.py`).
   - Fatal `F7` blocks ship; minor pixel-level polish deducts `2–4 pts` without forcing extra loops.
   - Single final `--scale 1.0` (1080p60) or `--scale 2.0` (4K60) master export + optional `gl_engine covers --ratios 16:9,4:3,9:16`.
