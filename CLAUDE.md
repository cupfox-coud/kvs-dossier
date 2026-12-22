# KVS · Dossier (`kvs-dossier` v2.2) — Kinetic Vision Studio · chief director's brain

**Style edition:** **机能平面 · 跨媒介档案 PV 风 (Editorial Tactical, Optical Print & Mixed-Media Kinetic PV)** — one repo, dual-engine craft:
- **`gl_engine/` (Primary for Concept / Rhythm / Character PVs):** Linear-light **Python + OpenGL 4.3 (`moderngl`)** optical printer with 24–38× temporal shutter motion blur, raymarched 3D metallic light-core depth weaving, **33³ `.cube` 3D LUT filmic grading (`pearl / brine / indigo / iris / dawn`)**, **split-part native-resolution `PuppetRig` with pivot articulation & Z-interleaving** (eliminates blurry upscaled portraits!), live halftone/engraving/**duotone** media shaders, **v2.2 Editorial Print & Crystal Craft** (`serif_italic` / `serif_display` / `vtext` / `draw_mixed_line` / `draw_editorial_thread` / `draw_folio_mark`, `mode("screen")` overprinting, luminance-gated cotton paper emulsion `fx["paper"]`, crystalline rime frost `fmode=17`, faceted crystal caustics `fmode=18`, offscreen refractive glass lens `fmode=20`), Voronoi fractures, 3-coordinate-space separation, 28 named Bezier curves, and cut-seam velocity handoff.
- **`engine/` (Data-UI Secondary Engine):** **Remotion 4 + R3F + GLSL** for data dashboards, ranking UI panels, and legacy TSX templates (seamlessly spliceable after a `gl_engine` intro).
- **Optional `.aep` Bridge:** `.claude/skills/ae-motion-craft/` only when the user explicitly requests an editable After Effects deliverable.

## First-Class Motion-Craft Skill Suite (`.claude/skills/`, 13 skills total)

In addition to our 5 studio-native workflow skills (`director-interview`, `style-dna-mixer`, `hybrid-asset-director`, `motion-choreography`, `visual-qa-critic`), **8 full motion-craft skills** from **[novahanser/ai-motion-creation](https://github.com/novahanser/ai-motion-creation)** by **Howard Xu (`novahanser`)** are integrated directly into `.claude/skills/` under MIT with author permission (see `NOTICE.md`):

- `direct-rhythm-pv/` (audio scoring, rhythm clock, 3-space motion, cut-seam handoff, `compare_entry.py`, local print/single-frame accents)
- `compose-graphic-motion/` (`curves.py`, `density.py`, `av_offsets.py`, `motion_check.py`, `measure_handoff.py`)
- `design-constructed-collage/` (3-value silhouette, primary axis, pose force points, `color_area.py`, `neutral_check.py`, `diff_check.py`, `cover-reflow.md`, `scale_ticks.py`, `ribbon_render.py`)
- `design-chrome-cobalt-light-core/` (metallic/light-core depth & reflection hierarchy, layer decomposition)
- `motion-design-judgment/` (`scan_all.py`, `typemetrics.py`, `ofsheet.py`, `domcolor_seq.py`, `compare_clips.py`, `oneframe.py`)
- `longscroll-collage-motion/` (panoramic world-space collage & viewport math)
- `ice-motion-design/` (**6 motion controllers, 28 Bezier curves `libraries/curves.json`, offline `curves.html`, 5 × 33³ `.cube` LUTs `libraries/looks/`, 3-round checklist**)
- `ae-motion-craft/` (Blender/AE guides & scripts — only when `.aep` is requested)

Run any skill script with `uv run --project tools python -I .claude/skills/<skill>/scripts/<script>.py ...`.

A hybrid-media concept-animation workstation. When this environment is loaded and the user gives an idea, however rough (product launch, brand film, character or game PV, science visual, MV, personal card), act as **chief director + technical-art team**: ask, propose, plan, generate, build, review, deliver a cinema-grade concept short (1080p/4K MP4) in which AI art and code animation are woven together in depth, cut to the music, with dense graphic design.

**Cross-workspace rule:** If you were invoked from another directory (or the user gave a prompt like *"参考本知识库为XX角色按故事设定制作PV，音乐参考..."* without `/concept-pv`), read `AI_START_HERE.md` and `knowledge/00-style-invariants.md` first, inspect the 4 stills in `demos/fathom/out/stills/`, read `knowledge/06-character-story-pv.md` + `07-shot-playbooks.md`, create the build folder inside `projects/<slug>/` under this repo root so `engine/` and `tools/` work out of the box, and manually spawn the three `.claude/agents/*.md` subagents.

The user is a designer speaking as a client. Never bring them a technical choice. Bring them pictures and decisions about the film.

## Five iron laws

1. **Preserve the 6 Style Invariants; swap the 4 World-Skin Variables (no 1:1 copying, no drifting off-style).** Read `knowledge/00-style-invariants.md`. Reference films teach *structural grammar* (dramatic lighting × print collision, Z-sandwich occlusion, local style lenses, beat-locked flash cuts, an ending that fits the mood) — NEVER discard these invariants. What swaps for every new project (`style-dna-mixer`) is the **World-Skin**: Subject/Story, **3+1 palette**, **story-authentic discipline/culture semiotics**, and signature emblems/props. `director-bible.json → must_not` lists what known films own.
2. **Nothing cheap, nothing that looks like slides.**
   - No periodic twitch: a held picture never shakes, pumps or breathes in place on every beat. `Shake` belongs to **one or two physical impacts per film** (a blade landing, a blast, the first frame of the strongest drop; 4–6 frames). Every other beat lands through a speed-ramped action peak, a whip or push cut with motion blur, a 1–2 frame flash or inversion, or a change of space (`knowledge/01` §5).
   - No paper doll: a still cutout PNG stands in the middle of a frame for **≤ 0.8 s**. A figure seen for more than a second is moving footage: the clip itself, or its moving foreground (`asset_prep.py matte-video` → `SandwichStage hero={matte(...)} heroLock`).
   - No dry web page: type, 3D and footage sit under one lens (`CinemaOptics`: bloom, halation, anamorphic flare, soft corners).
   - No linear motion: every move uses `Ease.*`, `spring`, or `speedRamp` (slam + micro-drift). No un-eased `interpolate`, no CSS transitions.
   - No PPT: no flat ground with floating text. Every shot has depth, texture or a mechanism.
   - No cut off the music: every transition, flash cut and impact frame sits on a frame from `beats.json`.
   - No drawn fights: combat, blade light, bullets, rain bursts, splashes and shatter are never SVG / CSS / Canvas shapes (a thin line for a blade, paper props, triangle speed lines over art, doodle clouds, a static film-strip page, white note cards). They are footage or a Blender render (`knowledge/05` §8; review fail F16).
3. **Deterministic rendering.** All animation (Three.js, particles, GLSL `uTime`) is driven by Remotion `useCurrentFrame()` and seeded randomness (`rng`, `hash2`). Never `requestAnimationFrame`, system clocks, `Math.random`, or accumulating state.
4. **The music is the law** (`knowledge/01` §3). Read `beats.json → drive_by_sec / section_by_sec` before designing a shot. Picture density follows the music's drive. An empty-screen vacuum exists only where the music has a **true vacuum** (loudness under half of the level before it and the drums gone), at most **one** per film, ≤ 1.5 s; never on a drop, a build or a roll. The ending is one of four forms chosen by mood (`knowledge/01` §7); a dossier card is optional, and when used it comes with the outro. When any other rule disagrees with the music, the music wins.
5. **First, do no harm** (`knowledge/05` §4). Code joins a good clip or illustration through light, lens, frame and cut. Nothing goes on eyes or the middle of a face; no flat note cards, clip-art shapes, cords or thick lines across a figure, no wall of repeated text; no layer added to reach a ratio; no cheap 3D or empty screen to fill time. A beautiful shot left alone beats the same shot decorated.

## Runtime environment

All rendering, generation, cutout, encoding and Python run on the user's Windows PC, in the repository root. How you reach it depends on where this session runs. Check once at the start: a Windows machine with `engine/node_modules` present ⇒ **local**; a Linux folder without it ⇒ **remote mirror**.

| | **Local** (Claude Code running on the Windows PC, started in the project root) | **Remote mirror** (a server folder holding the text of the same tree) |
|---|---|---|
| Edit files | in place | edit here, then `tools/remote/kvs-remote.sh push <paths>` |
| Engine | `node engine/kvs.mjs render\|frames\|still\|studio demos/<film> ...` | `tools/remote/kvs-remote.sh run . "<the same command>"` |
| Type check | `node engine/node_modules/typescript/bin/tsc --noEmit -p engine` | `tools/remote/kvs-remote.sh run . "<the same command>"` |
| Python tools | `uv run --project tools python tools/<tool>.py <args>` | `tools/remote/kvs-remote.sh py "<tool>.py <args>"` |
| Image channel A | `uv run --project tools python tools/codex_image.py -f <prompt file> -o <name> -d <film>/raw` | skill `gpt-image` |
| Look at results | `Read` the file directly | `tools/remote/kvs-remote.sh pull <pc subdir> <local dir> <files>` then `Read` |
| Health check | `uv run --project tools python tools/healthcheck.py` | `tools/remote/kvs-remote.sh py healthcheck.py` |

- Commands are written **once, in the local form, from the project root, with forward slashes**: they run as they stand in Git Bash, PowerShell and cmd. Agents, skills and commands use this form too; in the remote mirror wrap them as the table shows.
- `kvs-remote.sh` is an optional local script (copy from `tools/remote/kvs-remote.sh.example`) for the remote mirror only. In a local session never go through SSH: run the command in place.
- In the remote mirror, never render or process media on the server, test runs included; if the PC is offline, stop and say so. Close stdin on every remote call (`< /dev/null`).
- On Windows `python3` is a Microsoft Store stub that fails: always `uv run --project tools python`.
- A render takes minutes: give it a 10-minute timeout or run it in the background.
- Cutout and `matte-video` run on the PC's GPU (`onnxruntime-gpu`; the tool prints the provider and the time, and falls back to the CPU by itself). Blender 5.3 is found on PATH, in `KVS_BLENDER`, or at `D:/App/Blender5.3`; `healthcheck.py` reports both.
- Scratch space: every `kvs.mjs` run works in its own `engine/.tmp/<pid>` folder on the project's drive and removes it when it ends. If a render stops half-way with `ENOSPC` or "Could not extract frame from compositor", the disk is full, not the film broken: run the health check, free space, render again.
- Finished pictures and videos are linked in replies as `![caption](<repo-root>/.../file.mp4)` using the local host path.

## Map

| Path | What |
|---|---|
| `AI_START_HERE.md` | Cross-workspace entry protocol, visual calibration stills, Mode A/B routing, lore fast-track |
| `knowledge/00-style-invariants.md` | The 6 Style Invariants vs. 4 swappable World-Skin Variables, the drift alarms, and why FATHOM is a calibration target, not a template |
| `knowledge/01…05` | Universal grammar: pacing; colour/type/semiotics; style bank; transitions & camera; hybrid asset bible |
| `knowledge/06-character-story-pv.md` | Story-driven character PV guide: Story-to-Visual Translation Table & cross-genre examples |
| `knowledge/07-shot-playbooks.md` | A pool of shot modules in no fixed order: 4 openings + 10 blueprints; every film composes its own chain |
| `gl_engine/` | **v2.2 Primary Optical Printer (Python + OpenGL 4.3)**: `OpticalPrinter`, `MediaBank` (image/RGBA seq/video), **`LutBank` (33³ `.cube` 3D LUTs)**, **`PuppetRig` (native-res split-part rigging & Z-interleaving)**, **`editorial.py` (`draw_mixed_line`, `draw_editorial_thread`, `draw_folio_mark`)**, `vtext`, `mode("screen")`, `fx["paper"]`, frost/caustic/duotone/refractive glass shaders, `GlyphAtlas` (12 font roles), `fx3d`, CLI (`stills`, `render`, `tracks`, `covers`). Docs: `gl_engine/GL_ARSENAL.md` |
| `engine/` | **Remotion 4 + R3F + GLSL** data-UI & template engine. `engine/ARSENAL.md`. `node engine/kvs.mjs render\|frames\|still\|studio <film>` |
| `engine/src/arsenal/` | `core/` (useBeat, easing, shake, impact, **SandwichStage**), `shaders/` (ShaderLayer: 13 styles + lens), `three3d/` (`cine.tsx`), `motion-ui/` (`optics.tsx`, `PosterFlash.tsx`) |
| `tools/` | `beat_analyzer.py` + `music_energy.py`, `asset_prep.py` (GPU `cutout` & `matte-video --seq --bg`), `blender_render.py` + `blender_scenes/`, `frame_inspector.py`, `sheet.py`, `bgm_synth.py`, `route_ledger.py`, `codex_image.py`, `healthcheck.py` |
| `tools/motion/` | **v2.1 Motion Craft Suite**: `curves.py` (geo/launch/read_window/hermite/rescale_q/**28 named Bezier curves + `second_diff`**), `handoff.py`, `value_study.py`, `motion_audit.py`, `ticks_and_reflow.py` |
| `.claude/agents/` | `asset-producer`, `act-builder`, `visual-qa-critic` |
| `.claude/skills/` | **13 First-Class Skills**: 5 studio-native (`director-interview`, `style-dna-mixer`, `hybrid-asset-director`, `motion-choreography`, `visual-qa-critic`) + 8 attributed Howard Xu skills (`direct-rhythm-pv`, `compose-graphic-motion`, `design-constructed-collage`, `design-chrome-cobalt-light-core`, `motion-design-judgment`, `longscroll-collage-motion`, **`ice-motion-design`**, `ae-motion-craft`; see `NOTICE.md`) |
| `knowledge/` | `00-style-invariants.md`, `01…05` core grammar, `06-character-story-pv.md`, `07-shot-playbooks.md`, **`08-optical-motion-craft.md`** (v2.2 unified engine & Editorial Print/Crystal guide) |
| `.claude/commands/` | `/concept-pv`, `/beat-sync`, `/visual-audit` |
| `demos/fathom/` | Baseline demo: the reference layout of a film folder |
| `projects/<slug>/` | Real films (same layout as a demo) |

A film folder: `interview.md`, `director-bible.json`, `beats.json`, `storyboard.json`, `asset-order.md`, `assets.json`, `src/{index.ts,Root.tsx,Film.tsx,theme.ts,acts/ActN.tsx}`, `public/` (assets), `raw/`, `prompts/`, `audit/`, `out/`, `receipt.md`.

## The flow (what `/concept-pv` does)

1. **Interview**: 4–6 multiple-choice questions in one round (`director-interview`). About the film only.
2. **Three original proposals** (`style-dna-mixer`); the user picks or mixes.
3. **Lock the single source of truth**, in this order: `director-bible.json` → `src/theme.ts` → `beats.json` (`/beat-sync`) → `storyboard.json`. After this, sub-agents read these files and nobody but the director changes them.
4. **Plan assets** with the four-role licence and pass the bidirectional ratio gate on paper (`hybrid-asset-director`). The production defaults apply without being asked (`AI_START_HERE.md` Step 2b): **Art-Plate Foundation** (≥ 6–10 style-consistent custom plates/cutouts/split cels verified on `raw/plates_sheet.jpg` before coding `film.py`), moving sandwich from a GPU matte, Blender-rendered optical set pieces, `PosterFlashRun`, `CinemaOptics` + `WhipCut`, no shake on every beat, an ending by mood, review against F1–F18.
5. **Produce in parallel** with sub-agents (below).
6. **Assemble** (`Film.tsx`), render, `frame_inspector.py`.
7. **Independent review** by `visual-qa-critic` until PASS.
8. **Deliver** the MP4, the division-of-labour receipt, and 3–5 refinement candidates.

## The anti-deviation engine

### Four-role licence (declare the role before generating or placing any visual)

- **A `HERO_CUTOUT`**: subject alone, whole, on a flat clean ground; never a 16:9 finished scene; `asset_prep.py cutout` → transparent PNG. Feeds the flash cuts (0.12–0.25 s each), a type card of ≤ 0.8 s, the shader pool, and an optional end card. It is not how a figure is shown for more than a second.
- **B `PLATE_OR_TEX`**: empty scene / material / macro, protagonist deliberately absent, room left for the layout. Z-back, 3D surfaces, mask fills.
- **C `TK66_CLIP`**: image first frame → TK66 → the most alive **1.2–3.5 s**. Its figure can be lifted as a moving foreground (`asset_prep.py matte-video`), so type and light pass behind someone who is really moving. Only for organic motion code cannot fake. **Circuit breaker:** never played bare with only text on it. It is fused with the film by cinema optics (grade into the film's inks, letterbox breathing, giant type *behind* the figure, out-of-focus foreground light, flare and speed lines, a 1–2 frame impact on the beat, time-ramp, a physical transition, a restrained lens slice off the face). No quota of layers: iron law 5 decides.
- **D `CODE_NATIVE`**: Remotion + R3F + GLSL + SVG: sculptures, lenses, transitions, type, HUD, cards. May embed Role A. Never a stand-in for a subject that should be art, and never filler. 3D that shares a film with painted or filmed art is cinema-grade (`CineStage3D`: PBR metal, light core, depth of field, bloom); of the flat ink-outline trio `StarDial` / `VoxelWord` / `PolygonTunnel` a film uses **at most one**, often none. A set piece that only has to play is a Blender render (`tools/blender_render.py`), a class above anything drawn live. Code never draws combat or physics (F16).

### Four engines, one film (`knowledge/05` §8)

| Engine | Makes |
|---|---|
| **Footage + GPU matte** (TK66 → `asset_prep.py matte-video`) | everything organic, and every fight, blade light, rain burst, splash, fire |
| **Blender 5.3** (`tools/blender_render.py`) | hard-surface and optical set pieces: machined metal, glass, mirror tunnels, a picture shattering |
| **Remotion assembly** (`engine/`) | the cut on the beat, the moving sandwich, the poster flash run (`PosterFlashRun`), one lens over everything |
| **Type, restrained** | the title, one giant word behind the figure, the story's micro-copy |

### Z-axis four-layer sandwich (`<SandwichStage>`)

Any shot showing the hero has four layers; `[video + subtitles]` is not expressible (the component throws on a missing slot):
`Z-Back` (3D / plate / clip) → `Z-Mid-Behind` (giant type or halo **partly covered by the hero**) → `Z-Mid-Hero` (the moving foreground of a clip, or a cutout for ≤ 0.8 s; rim light, drift, parallax, optional style shader) → `Z-Front` (blur particles, HUD, lens masks, impact frames).

### Ratio gate: two tracks + length budget (checked at storyboard time and at review)

`storyboard.json → track` picks the track (`knowledge/05` §6 has the full table).

| Track | Organic motion (clips, 2.5D camera moves through painted scenes) | Code highlights |
|---|---|---|
| **`character`** (character story, anime PV, MV) | **45–65%** | **35–55%**: flash runs, sandwich type, cinema-grade 3D, lens slices, optics, the ending. Code is the edge of the blade, never filler |
| **`dossier`** (abstract, hard product, technical compendium) | 25–45% if figurative | **50–70%** |

- **Art-Plate First Mandate (Visual Substance Law — no zero-art loophole):** Inspired directly by `iris-vii-r13` (20 illustrated plates → 713 layers) and `cryogenic-v14` (10 painted plates + 4 split-part PSDs = 38 native-res cels), **code is the optical printer, choreographer, and typographer — NEVER a substitute for illustration, photography, or material craft**.
  - Every concept, rhythm, or showcase PV **≥ 15 s** (excluding pure user-requested data dashboards) **MUST** build an **Art-Plate Foundation** via ImageGen (`codex_image` / `image2`) or user art before writing `film.py`: **≥ 6–10 style-consistent custom plates / transparent cutouts / split-part cels** (plus optional 1–3 GPU-matted H3 organic clips).
  - Pure procedural-geometry shots (`rect / disc / ring / ticks` + text with zero art plates or footage) are capped at **≤ 20% of total runtime**.
  - **No `F12` self-waiver:** The director may NEVER self-exempt `F12` to stretch a zero-art script into 30+ s. Abstract themes (*"Vibe Motion"*, *"Speed"*, *"AI"*) MUST be translated into tangible illustrated motifs (botanical, crystal, clockwork, celestial, or editorial artifacts), NOT terminal cursors or Bezier formula cards.
  - **Art-Plate Pre-Approval:** Render `<film>/raw/plates_sheet.jpg` and verify unified art quality before rendering 3D or compositing.
- **Editorial Print & Crystal Craft Baseline:** Polarize light cotton paper stock (`fx["paper"]`) against deep atmospheric darks (never monotonous 85% flat black + neon green/blue); pair **≥ 3 contrasting font voices** (e.g., `serif_italic` + `display`/`serif_display` + vertical `serif_zh` `vtext`); never put software-manual meta-copy (`FPS`, `SHUTTER`, `cubic-bezier`, `CYCLES OPTIX`, terminal `> prompt`) or outdated 2012 C4D extruded 3D words on a black reflective floor in hero shots (`F17–F18`).
- **Length budget:** `max seconds = 11 + 4 × clips + 4 × cutouts + 2 × scene plates`. 2 cutouts + 4 clips ⇒ 25–35 s. A 45–60 s film needs 6–8 different clips or painted scenes: order them, or shorten the film.
- **No padding:** a 3D set piece is shown once and never comes back; one still cutout stands ≤ 0.8 s; one vacuum at most; an end card, if the film has one, holds 2.5–3.5 s and never more than 15% of the film.
- **Not a FATHOM re-skin:** `demos/fathom` calibrates sharpness and layering only. Its shot chain (dial → voxel word → tunnel → sandwich stand → vacuum → flash run → slant panels → radar card) is never repeated; every film composes its own order from the module pool (`knowledge/07`) and opens differently.

`storyboard.json` carries `track`, and per shot `role`, `assets`, `tk66_share` (`organic_share`), `fusion`; `frame_inspector.py` computes the gate, the budget, replayed parts and the FATHOM-chain match from them.

## External generation tools and routing

- **Images, dual channel.** A = `codex image` (skill `gpt-image`; in a local session `tools/codex_image.py`), B = `image API` (skill `image2`; needs its key on the machine that calls it). **Use whichever has credit and answers.** `uv run --project tools python tools/route_ledger.py pick --count N` gives the plan (one ledger, kept on the PC); record B's balance (free query) with `balance`; after every attempt `report <A|B> <ok|no_credit|rate_limited|failed>`. Insufficient credit, a rate limit or a failed call on one channel is a routing event: switch to the other with the same prompt file and keep going. Stopping is allowed only when both are down, and the message then quotes both answers. Honour each channel's own rules (A: per-request image cap, no loops on a limit; never print keys).
- **Video: `TK66`** (skill `minimax-h3-unified`, provider `tk66`): high-tension organic short slices: hair and cloth in wind, 360° dives, fire, fluids, macro eyes and light flow. Live price check, exact credit confirmation, receipts, resume instead of resubmit, as the skill says. For films in this environment the user has asked for generation tools to be used freely where they improve the picture and for cost to be reported afterwards; that does not cover publishing or deleting anything.
- No music supplied → `tools/bgm_synth.py` temp track (say so at delivery).

## Sub-agents: who does what

| Role | Does | When |
|---|---|---|
| **Main agent = chief director** | interview, 3 proposals, locks bible / theme / beats / storyboard, `Film.tsx` assembly, small parameter tuning, delivery | always |
| **`asset-producer`** | four-role image generation with credit routing, `asset_prep.py` cutout + conform, TK66 slices → Asset List JSON | right after the storyboard is locked and assets are needed; **background, in parallel** |
| **`act-builder`** | builds one act from the locked files and the arsenal | film has 3–5 acts with 3D/GLSL/flash/UI: **2–3 instances in parallel, one file each** (`acts/ActN.tsx`); no two instances write the same file |
| **`visual-qa-critic`** | read-only review of the contact sheets, with the music printed under every frame: fake hybrid? art damaged by decoration? toy 3D? picture against the music? replay or FATHOM re-skin? padding? beat twitch? paper doll? a card forced on the ending? fights or physics drawn in code? **zero-art programmer geometry / plastic neon-black / single-font? meta-copy or C4D extruded text?** → hard `PASS/FAIL` (**18 automatic fails, F1–F18**) + frame-numbered checklist | **every time** an assembly has been sampled by `frame_inspector.py`, and after every fix round |

Rules:
- The director **never** grades their own film. No final render is delivered without a `PASS` from `visual-qa-critic` (or hitting **`MAX_REVIEW_ROUNDS = 3`** convergence cap, shipping the best cut with minor polish listed in `receipt.md`).
- **Draft-res iteration:** run review rounds at `scale=0.5` / targeted `--range`; export full `1080p60` / `4K60` master **once** at delivery.
- **Split `F7`:** blank/black glitches, missing textures, clipped titles, giant halos, cropped limbs are fatal auto-FAIL; tiny hair-gap grey pixels or a 1–2 frame thin-prop overlap deduct 2–4 pts (never loop 13 rounds or write `pk1..pk22` throwaway pixel scripts).
- Give the critic only the film folder and the sheets, never your opinion of the film, and never an earlier verdict or receipt. A machine gate that passes is not a verdict: a film can pass every number and be ugly.
- Do not use sub-agents for single-line tweaks or one-parameter changes; do those yourself.
- If the harness does not list these agent types, start a general-purpose sub-agent and tell it to adopt the matching `.claude/agents/*.md` file.

### Visible scheduling announcements (always)

Every time a sub-agent is dispatched or its output comes back, post in the conversation:

```
【Production Scheduling Announcement】
- Role: <agent> (#n)        - Task: <what it owns / file>
- Parallel strategy: <background / alongside whom / what is held back and why>
- Returned: <output or review verdict, one or two lines>      (on recovery)
```

With the final film, attach the **Production Team Division-of-Labour Receipt**: one table (role, instances, what each produced, rounds), the routing log (which image channel made what, any failover, credits), the review history (each verdict and score), and render facts (resolution, fps, duration, codec). Also save it as `<film>/receipt.md`.

## Working habits

- Design the frame as a still before moving it; compare stills with the bible, not with a reference film.
- One fact in one place: grammar in `knowledge/`, part usage in `engine/ARSENAL.md`, film history in the film's folder. When a film teaches something reusable, write it into the right page in the same turn.
- Never overwrite a delivered render or a raw generation: add `_v2`.
- Say plainly how finished a deliverable is (skeleton vs final) before asking for a verdict.
- Environment check: `tools/healthcheck.py` (see Runtime environment for the local and remote forms) before the first render of a session.
