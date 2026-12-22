# AI Agent Entry Protocol (`AI_START_HERE.md`)

**STOP — READ THIS ENTIRE FILE BEFORE WRITING A SINGLE LINE OF STORYBOARD, SCRIPT, OR CODE.**

If the user invoked you from an **external workspace** (for example: *"参考 `<KB_DIR>` 制作一个动画 PV，为 XX 角色按故事设定制作，音乐参考 `<AUDIO_PATH>`"*), **DO NOT** merely skim `README.md` or improvise a standalone HTML/Canvas/FFmpeg video script from scratch. This directory (`<KB_DIR>`) is **KVS · Dossier (`kvs-dossier`)**: both a visual grammar bible AND an executable hybrid-media production studio.

---

## Step 1 · Mandatory Visual Calibration (Before Any Planning)

Never guess the aesthetic from text rules alone. Open and visually inspect (`Read`) the 4 benchmark stills AND the style invariants doc right now:

1. `<KB_DIR>/demos/fathom/out/stills/01_compass.jpg` — 3D sculpted centerpiece + technical drafting ground + giant outlined numerals.
2. `<KB_DIR>/demos/fathom/out/stills/02_fathom.jpg` — Z-axis 4-layer depth sandwich (giant word occluded behind the hero) + local style scanner lens revealing inner structure.
3. `<KB_DIR>/demos/fathom/out/stills/03_lantern.jpg` — Dramatic hero lighting + palette-locked halftone rim + scale contrast + parallax telemetry.
4. `<KB_DIR>/demos/fathom/out/stills/04_dossier.jpg` — High-density radar dossier finale with deliberate ≥15% quiet breathing zones and editorial print furniture.
5. `<KB_DIR>/knowledge/00-style-invariants.md` — What MUST stay invariant vs. what MUST swap for the new character/world.

**Calibration Rule:** Absorb the *contrast, Z-depth occlusion, print/halftone collision, kinetic rhythm, and layout density* — NEVER copy the diver, ocean, or teal palette.

**Editorial Print & Crystal Craft Gold Standard (v2.2):** Alongside `demos/fathom/out/stills/`, calibrate your craft bar against our integrated Howard Xu skills (`design-constructed-collage`, `ice-motion-design`, `direct-rhythm-pv`, `motion-design-judgment`) — and, when present locally, inspect `_external/ai-motion-creation/projects/iris-vii-r13` (20 illustrated plates → 713 layers, warm paper × indigo print collision) and `projects/cryogenic-v14` (10 painted plates + 4 split PSDs = 38 native-res cels, 5 font voices, cotton-paper emulsion, rime frost, faceted ice crystals). Notice the law they prove: **code choreographs and prints; rich art plates carry the picture.**

**The stills calibrate sharpness and layer interplay only. They are NOT a shot list.** Never rebuild FATHOM's chain in its order (dial → voxel word → wire tunnel → hero standing in a sandwich → empty-screen vacuum → 8-cut flash run → slant panels → radar card). Compose a new chain for every film from the module pool in `knowledge/07-shot-playbooks.md`, with a different opening; use at most one of the flat 3D parts `StarDial` / `VoxelWord` / `PolygonTunnel`, and show no set piece twice. A re-skin is an automatic review fail (`F11`).

---

## Step 2 · Mode Detection (Pick Mode A by Default)

Check whether `<KB_DIR>/engine/node_modules` and `node` / `uv` / `ffmpeg` are runnable on this machine:

### Mode A · Engine-Driven Mode (DEFAULT — KVS v2.2 Dual-Engine)

1. **NEVER** reinvent a scratch HTML/CSS/Canvas/Python slideshow renderer outside this workstation. Choose the right studio engine:
   - **`gl_engine/` (DEFAULT for Concept PV, Rhythm PV, Kinetic Typography & Mixed-Media Character PV):** Python + OpenGL 4.3 linear-light optical printer with temporal shutter motion blur (`gl_engine/GL_ARSENAL.md`), **33³ `.cube` 3D LUTs (`pearl / brine / indigo / iris / dawn`)**, **split-part native-res `PuppetRig` with pivot articulation & Z-interleaving**, **Editorial Print & Crystal Craft** (`serif_italic` / `serif_display` / `vtext` / `draw_mixed_line` / `draw_editorial_thread` / `draw_folio_mark`, `mode("screen")` overprinting, luminance-gated cotton paper emulsion `fx["paper"]`, `style="duotone"`, rime frost `fmode=17`, crystal caustics `fmode=18`, refractive glass lens `fmode=20`), GPU-matted RGBA character sequences (`asset_prep.py matte-video --seq --bg`), 3-value pre-vis (`tools/motion/value_study.py`), 28 named Bezier curves (`tools/motion/curves.py`), and quantitative cut-seam velocity handoff (`gl_engine tracks` + `tools/motion/handoff.py`).
   - **`engine/` (Remotion 4, Secondary Engine):** data-driven dashboards, ranking UI panels (e.g., AI leaderboard templates), or spliced after a `gl_engine` PV intro.
   - **Optional `.aep` Bridge:** `.claude/skills/ae-motion-craft/` only when the user explicitly requests an editable After Effects file.
   - **First-Class Skill Suite:** all **13 skills** live natively under `<KB_DIR>/.claude/skills/` (including the 8 attributed Howard Xu skills: `direct-rhythm-pv`, `compose-graphic-motion`, `design-constructed-collage`, `design-chrome-cobalt-light-core`, `motion-design-judgment`, `longscroll-collage-motion`, `ice-motion-design`, `ae-motion-craft`; see `NOTICE.md`). Run skill scripts via `uv run --project tools python -I .claude/skills/<skill>/scripts/<script>.py ...`.
2. Read the required director docs in `<KB_DIR>`:
   - `<KB_DIR>/CLAUDE.md` (five iron laws, dual-engine map, four-role licence, Z-axis sandwich, ratio gate + budget, **3-round convergence cap**)
   - `<KB_DIR>/knowledge/08-optical-motion-craft.md` (v2.0 optical printer & motion-craft fusion guide)
   - `<KB_DIR>/knowledge/06-character-story-pv.md` (for any character / story / lore PV)
   - `<KB_DIR>/knowledge/07-shot-playbooks.md` (pool of shot modules in no fixed order)
   - `<KB_DIR>/gl_engine/GL_ARSENAL.md` (for `gl_engine` films) or `<KB_DIR>/engine/ARSENAL.md` (for Remotion films)
3. **CRITICAL · Subagent & Skill Loading When Launched Outside `<KB_DIR>`:**
   - Claude Code / external harnesses only auto-register `.claude/agents/` and `.claude/skills/` from your current CWD, NOT from `<KB_DIR>`.
   - You MUST explicitly `Read` the relevant files in `<KB_DIR>/.claude/skills/` (e.g., `direct-rhythm-pv`, `compose-graphic-motion`, `design-constructed-collage`, `ice-motion-design`, `motion-design-judgment`, `visual-qa-critic`) and manually spawn fresh subagents adopting `<KB_DIR>/.claude/agents/*.md`.
4. **Project Folder & Convergence Handoff:**
   - Create the working film project inside `<KB_DIR>/projects/<slug>/` (gitignored by `<KB_DIR>/.gitignore`).
   - Draft iterations run at `scale=0.5` / `--range`; max **3 independent review rounds** (`F1–F18` with split `F7` + `joins.json` + `motion_audit.md`); single final `1080p60` / `4K60` export copied to the user's target output folder with `receipt.md`.

### Mode B · Engine-Agnostic Creative Reference Mode
*(Use ONLY if `<KB_DIR>/engine/` cannot execute in your sandbox or the user explicitly specifies a different tool/renderer such as AE, Blender, or external AI video workflow.)*

1. Read `<KB_DIR>/knowledge/00-style-invariants.md`, `<KB_DIR>/knowledge/06-character-story-pv.md`, and `<KB_DIR>/knowledge/07-shot-playbooks.md` (100% engine-agnostic visual grammar).
2. Also inspect `knowledge/01`–`05` for pure visual timing, palette derivation, halftone/print texture, and transition principles (ignore internal `@arsenal` / React symbol names).
3. You MUST still enforce every creative gate:
   - Visual Calibration (inspect the 4 stills first)
   - Story-to-Visual Translation Table (`故事视觉转译表`)
   - Audio Beat Map with the energy curve (lock cuts to BPM and bars; picture density follows the music's drive; a vacuum only where the music truly stops, once)
   - 4-Role Asset Split (cutout heroes + organic dynamic clips + graphic/3D layers; no bare 16:9 clip + subtitles) and the length budget (`11 + 4 × clips + 4 × cutouts + 2 × plates` seconds)
   - First, do no harm: nothing on eyes or faces, no sticker decoration on good art (`knowledge/05` §4)
   - Frame-sampling visual self-audit against the 11 Drift Alarms in `00-style-invariants.md` before final delivery.

---

## Step 2b · Production defaults (four engines; do these without being asked)

Every film made here starts from these. Older habits (a still cutout standing beside type, flat Three.js props, a filtered face on a white ground, a shake on every beat, a data card at the end) are review fails.

| What the shot needs | Default | Never |
|---|---|---|
| **Art-Plate Foundation (all concept/showcase PVs ≥ 15 s)** | **6–10 unified ImageGen art plates / transparent cutouts / split cels** (`raw/plates_sheet.jpg` verified before coding `film.py`); pure geometry ≤ 20% runtime | 0-image pure code geometry, terminal cursors, or self-waived `F12` (`F17`) |
| **Typography & Copy** | **≥ 3 contrasting editorial faces** (`serif_italic` + `display`/`serif_display` + `serif_zh` `vtext`) with poetic/story copy & `fx["paper"]` cotton emulsion | single condensed font repeating 2 words or printing FPS / `cubic-bezier` / `CYCLES` / `> prompt` on screen (`F17`, `F18`) |
| A figure on screen for more than 0.8 s | **moving sandwich**: `asset_prep.py matte-video <clip> <film>/public/<name> --bg` (GPU, about 0.7 s a frame) → `SandwichStage back={vid('<name>_bg.mp4')} hero={matte('<name>_fg.webm')} heroLock`, type and light behind the moving figure | a still PNG standing for more than 0.8 s (F14) |
| A 3D set piece (instrument, glass, tunnel, a picture breaking) | **Blender 5.3 render**: optical/sculptural pieces fused with 2D illustration & type (`tools/blender_render.py <metallic_astrolabe \| glass_shard_swarm \| prism_shatter_tunnel> --out <film>/public/<name>`) shown once (`knowledge/04` §C) | flat outlined Three.js props beside painted art (F9); the same piece twice (F11); **2012 C4D extruded 3D English words on a dark mirror floor with neon tubes (`F18`)** |
| A flash run | **`PosterFlashRun`**: 6–8 finished posters on the half-beats, two poses alternating, faces readable | `StyleFlashCutter` on a character (a filtered face on a bare ground) |
| A fight, blade light, bullets, rain burst, splash, shatter | **footage** (the clip, or its matte) or a **Blender render** | SVG / CSS / Canvas lines, paper props, triangle speed lines, doodle clouds (F16) |
| Finish | one lens over everything: **`CinemaOptics`** (`gl_engine`: `fx["paper"]` + 33³ LUT + `mode("screen")`/`"multiply"`); cuts inside a run are **`WhipCut`**s, a 1-frame flash, or a change of space | type and footage with no shared lens; hard page-turn cuts |
| Landing a beat | speed-ramped action peak, whip cut, flash; `Shake hits` on **one or two physical impacts** only | any shake, pump or breathing on every beat (F13); `Shake onBeat` does nothing |
| Ending | chosen by mood (`knowledge/01` §7): action + spare title to black, afterglow, cut-off | a radar / data card nobody asked for, or one over 15% of the film (F15) |
| Review | `frame_inspector.py`, then a fresh read-only `visual-qa-critic` with the full **F1–F18** list, until PASS | grading your own film |

Check the machine first: `tools/healthcheck.py` reports `cutout: GPU provider` and `blender`.

---

## Step 3 · Fast-Track When Character Lore & Music Are Already Supplied

When the user prompt already provides the character, story setting, and/or music file path (for example: *"为XX角色按故事设定制作动画PV，音乐参考..."*):

1. **DO NOT** stall with a generic 6-question boilerplate interview asking things the user already answered.
2. Immediately synthesize a **Story-to-Visual Translation Table (`故事视觉转译表`)** per `knowledge/06-character-story-pv.md`:
   - Character core obsession / fate theme → 1–2 bold CJK impact characters + motto
   - Story world & faction culture → authentic graphic notation & document culture (NEVER default to random math/ocean telemetry!)
   - Signature weapon / emblem / relic → Opening 3D centerpiece & transition geometry
   - Story turning points (Origin → Conflict/Secret → Breaking Point → Awakening → True Identity) → laid on the music's own energy curve (`beats.json → section_by_sec`)
   - Inner vs. outer duality → Local style scanner lens contrast
3. If using Mode A with an audio path, run `beat_analyzer.py` on `<AUDIO_PATH>` immediately so real BPM, bars, drops, the energy and drive per second and the true vacuums (if any) inform your pitch. Count the assets you can afford and fix the film length from the budget before pitching.
4. Present **at most 1–2 clarifying questions** (only if tone/colour temperature or asset availability is genuinely ambiguous) alongside **2–3 concrete creative proposals** anchored in the character's lore, then lock `director-bible.json` → `src/theme.ts` → `beats.json` → `storyboard.json` once confirmed.

---

## Step 4 · Non-Negotiable Quality Gate

Before delivering ANY video or script produced using this knowledge base, verify all 7:
1. **Does it unmistakably share the visual DNA of the 4 reference stills** (dramatic hero lighting + razor-sharp print/graphic grid + Z-sandwich overlap + in-frame media collision + one lens over every layer), with figures that really move, no twitch on the beat, and an ending that fits the mood (a dossier card only where one was asked for), while remaining 100% original to the user's character and story?
2. **Are every story beat, formula/rune/label, and title card faithful to the character's lore?** (Zero generic filler or leftover telemetry.)
3. **Is there ZERO bare 16:9 clip/image with subtitles floating on top?**
4. **Is motion strictly nonlinear (`Expo` / `Quart` / `speedRamp` / damped `spring`), locked to music beats, and as dense as the music at every second (no empty screen or frozen still on a loud passage, at most one vacuum and only where the music stops)?**
5. **Was an independent frame inspection (`frame_inspector.py` + `visual-qa-critic`) performed until PASS?**
6. **Is every good picture left unharmed** (nothing on eyes or faces, no note cards, clip-art, cords or text walls on art), **is the 3D as refined as the art beside it, and is the shot chain this film's own** (not FATHOM's order, nothing replayed, length within the asset budget)?
7. **Did every moving thing come from the right engine?** Figures longer than 0.8 s are moving footage or its GPU matte; 3D set pieces are Blender renders (never 2012 C4D extruded text on a black mirror floor); the flash run is `PosterFlashRun`; no fight or physics is drawn in code (F16); one lens (`CinemaOptics`) over all of it; no shake on every beat; no data card on the ending unless asked for.
8. **Does the film have real Art-Plate Substance & Editorial Print Craft (`F17–F18`)?** Films ≥ 15 s carry 6–10 style-consistent custom plates/cutouts verified on `raw/plates_sheet.jpg` (zero `F12` self-waiver), light×dark tonal polarity, ≥ 3 contrasting editorial fonts (`serif_italic` + `display`/`serif_display` + `serif_zh` `vtext`), and poetic/story copy (never software-manual specs like FPS / `cubic-bezier` / `> prompt`).
