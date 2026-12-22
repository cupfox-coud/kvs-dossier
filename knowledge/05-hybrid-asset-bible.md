# 05 · Hybrid asset bible

How generated art and code meet. Three failure modes are designed out here:

- **Lazy**: generate a finished 16:9 picture → send it to video generation → play it full-frame → put words on top.
- **Overkill**: fear the rules, drop image and video generation, draw the subject with code rectangles.
- **Vandal**: fear the ratio, and paste code over art that was already beautiful: a striped disc on an eye, cords across a figure, note cards on a close-up, a wall of repeated text round a portrait, a toy 3D object to fill time. This one is the worst of the three, because it destroys the best pictures in the film (§4, *First, do no harm*).

All are failures of the same thing: nobody decided what each asset is *for*. So every asset declares a role before it exists, and code is added to a picture only where it makes that picture better.

## 1. The four-role licence

| Role | Made by | It is | It is never | Goes to |
|---|---|---|---|---|
| **A `HERO_CUTOUT`** | codex image / image API → `asset_prep.py cutout` | the subject alone, whole, on a clean flat ground → transparent PNG | a 16:9 finished scene; a cropped figure | flash cuts (0.12–0.25 s each); a type card of ≤ 0.8 s; the shader pool; an optional end card. Not the way to show a figure for more than a second |
| **B `PLATE_OR_TEX`** | codex image / image API → `asset_prep.py plate` | an empty scene, a material, a macro detail, with room left for the layout | a scene with the protagonist in it | Z-Back; texture on 3D shards; fill of a silhouette or type mask |
| **C `TK66_CLIP`** | first frame (image) → TK66 → `asset_prep.py video` | 1.2–3.5 s of organic motion code cannot fake (hair, cloth, fluid, fire, 360° move, eye) | a clip played bare; a clip of something code does better (logos, UI, geometry) | its own shot, fused with the film by optics (§4), or Z-Back of a sandwich |
| **D `CODE_NATIVE`** | Remotion + R3F + GLSL + SVG | 3D sculptures, lenses, transitions, type, HUD, cards | a stand-in for a character or product that should be art | everywhere; may embed Role A |

Storyboard rule: every shot lists its role and its assets; `storyboard.json → track` (`character` | `dossier`, §6) and `shots[].role / assets / tk66_share / organic_share / fusion`. `frame_inspector.py` computes the ratio gate and the length budget from these fields.

## 2. Cutout composition incantations (Role A prompt skeleton)

```
[SUBJECT, one sentence: who/what, defining silhouette features, what trails or extends from it]
[POSE: full body | three-quarter | bust; the action; what is foreshortened]
[STYLE: the film's art-direction sentence from director-bible.json, verbatim]
Whole subject inside the frame with clear margin on every side; nothing cropped.
Flat, even, single-colour background in <KEY COLOUR>; no gradient, no floor, no cast shadow, no props, no text.
No <KEY COLOUR> reflections or tint on the subject. Clean, crisp outer contour.
Aspect: portrait 2:3 (full body) | square (bust / product).
```

- **Key colour**: a hue absent from the palette and the subject (pure magenta or pure green are safe starts; a white subject wants a dark flat ground, a glass subject wants mid-grey).
- **Enclosed pockets**: ground trapped between an arm and the body or inside a loop of hose is removed by colour, and edges are despilled, only when the ground is a saturated key (magenta or green). `qc.json → key_pockets_removed` reports it. On grey or dark grounds check those pockets by eye on a contrasting colour.
- **Second pose**: generate with the first hero as reference image so character and drawing style stay one family; change pose *and* angle (the flash cutter needs difference).
- **Parts that trail** (hair, ribbons, cables, smoke) must be fully inside the frame: they are what makes the silhouette alive in halftone and stencil.
- **Size**: a 1024×1536 picture gives a cutout that holds to about 1.3× of frame height. For close framings upscale the raw 2× on the PC with a drawing model *before* keying, on exactly twice the old crop window so every landmark stays valid (`demos/fathom/raw/_upscale_2x.py`, `_cutout_2x.py`), and let the textures use mipmaps.
- **Palette lock**: generators drift to navy, indigo, mint. Keep each pixel's lightness, take its colour from the film's ink > primary > base ramp, and leave the accent light alone (`lock()` in `demos/fathom/raw/_build_v2.py`).
- QC is automatic (`<out>.qc.json`): PASS requires the subject not touching the frame edge, 4–85% coverage, a crisp matte. Then look at it over the film's `base` *and* `ink` colours: a halo shows on one of them.

Positive / negative:
- Good: full figure, margin all round, flat magenta, limbs and ribbons complete, lit from one side (a rim light can be added in code on the dark side).
- Bad: character standing in a moody 16:9 environment with fog. It cannot be cut out cleanly, cannot be re-lit, cannot be put behind type. It can only be played.

## 3. Plate rules (Role B)

- Prompt the *absence*: "no character, no creature"; and the *room*: "centre third calm and dark" (where hero and giant type will sit).
- Plates are painted in the same art-direction sentence as the heroes: parts must read as one family (one drawing style, one tone ramp).
- A plate is rarely shown clean: it takes `backFilter` (darken/blur), a halftone or film pass, and something in front.

## 4. TK66 clips (Role C)

- **First frame**: a high-tension 16:9 image composed for motion (diagonals, trailing parts stretched, clear direction of travel) with a calm zone where type/HUD will go. The first frame carries the look; the motion prompt carries only motion and camera.
- **Motion prompt skeleton**: `[what moves and how violently] + [secondary motion: hair/cloth/particles] + [camera: orbit / push / fall / handheld] + [tempo: slow start, fast middle]`.
- **Slice**: cut the most alive 1.2–3.5 s; conform to film fps and size (`asset_prep.py video --start --dur [--interp]`). Time-ramp it so the fastest motion lands on a beat.
- **Drawn on twos**: an anime-style clip holds each drawing for two frames. Never motion-interpolate it (`--interp` leaves double lines and a seam through a face); repeat drawings instead. `demos/fathom/raw/_cadence.py` shows the rhythm of a clip.
- **Same face**: video generation redraws the character as somebody else. Composite the hero's own face into the tracked head for the frames that show it (`_build_v2.py clips`), or frame the shot so the difference cannot be seen. A viewer notices a second face before anything else.
- **Never** let TK66 render text, UI, logos or precise geometry.

### First, do no harm: fusing a clip or a portrait with the film

A good clip or illustration is the most valuable thing on screen. Code joins it the way a cinematographer and a colourist would: through light, lens, frame and cut. It never sits on the picture as a sticker. There is **no quota**: one fusion that works beats three that show. What is forbidden is only the bare slideshow (a clip or picture full-frame with nothing but a caption).

**Fusion menu (cinema optics first)**

| Family | What it does | Part |
|---|---|---|
| Grade | The clip takes the film's ink ramp: it belongs before anything is added | `ClipFx`, `ShaderLayer style="film"` |
| Frame | 2.35:1 bars that open and close with the phrases (never pumping on each beat) | `Letterbox` |
| Moving foreground | the figure of the clip lifted frame by frame, so giant type and light pass **behind a figure that is really moving** | `asset_prep.py matte-video` → `SandwichStage back={vid(bg)} hero={matte(fg)} heroLock` |
| One lens | bloom, halation, anamorphic flare and soft corners over clip, type and 3D together | `CinemaOptics` |
| Depth behind | Giant type or a halo **behind** the figure, partly covered by it | `SandwichStage`, `ClipFx mode="key"` |
| Depth in front | Large out-of-focus light, dust, petals, occluders crossing the lens at the frame edges | `Bokeh`, blurred occluders, `GlassGlyphRain` far out of focus |
| Light | Lens flare, light leak, speed lines along the motion | `SpeedLines`, glow sprites |
| Hit | 1–2 frame impact or colour split on the beat; the clip's action peak time-ramped onto it; a whip cut out of it | `ImpactFrames`, `chroma`, `timeRamp`, `WhipCut` |
| Time | Clip time-ramp so its peak lands on the beat | `timeRamp` |
| Transition | A physical transition enters or leaves the clip | 04 §A |
| Lens slice (restrained) | A style lens on a corner, an edge band, a hand, a prop: small, brief, off the face | `ShaderLayer lens` |
| Margin read-outs | Micro type in the letterbox bars or outside the figure | `TacticalHUD plate` |

**Forbidden, always (automatic fail F8)**

1. **Nothing on the eyes or the face.** No lens disc, stripes, tag, line, text or particle on a pupil or the middle of a face. A lens sweep passes hair, shoulder, hand, prop, background; if it must cross the head it does so in under 6 frames and never stops there.
2. **No low-grade vector stickers on art**: flat white rectangles or note cards, jagged clip-art clouds or shapes, thick slanted lines or cords running across the figure, arrows, speech bubbles.
3. **No text wall**: repeated lines wrapped round a figure, columns cut off mid-word, type as wallpaper. Type on a portrait is either one giant word behind the figure or micro read-outs in the margin.
4. **No flat solid colour over the picture** except a 1–2 frame impact.
5. **No decoration added to reach a number.** If the only reason for a layer is the ratio, delete the layer.

**The test before a layer goes on**: cover the layer with a hand. If the frame is better without it, it stays off. If the face is less readable with it, it stays off.

**Bare-playback circuit breaker**: no clip or still runs full-frame with only text on it, and no clip runs more than 3.5 s without a cut, a time-ramp or a fusion from the menu.

## 5. The Z-axis four-layer sandwich

Any shot that shows the hero uses `<SandwichStage>` with all four slots:

1. `back`: code 3D space, a Role B plate, or a Role C clip.
2. `midBehind`: giant type, halo/astrolabe, formula ring, radar scale. **Partly covered by the hero.**
3. `hero`: the **moving foreground** of a clip (`matte('x_fg.webm')` with `heroLock`, registered on the same clip in `back`) for any stand longer than 0.8 s; a Role A PNG only for a flash or a ≤ 0.8 s type card. Rim light, micro-drift; may itself be a `ShaderLayer`.
   - **Rim light comes from the cutout's alpha** (rim = a pixel whose neighbour 5–9 source px toward the key is already outside): one thin, even, crisp line on one side. Taken from the slope of the depth map it breaks into torn white patches that look like a bad cutout.
   - **Coloured light on a figure is a second printing plate**: drawn lines stay ink, everything lighter goes to the clean accent, halftone dots at the edge, solid only right next to the lamp. The accent multiplied over mid-tones turns to mud (lime over teal = olive).
4. `front`: big-blur particles, HUD, lens masks, impact frames.

The component throws if a slot is missing. Parallax depths default to 0.3 / 0.6 / 1 / 1.9.

## 6. The ratio gate: two tracks, and a length budget

Checked when the storyboard is planned and again by `frame_inspector.py` and the critic. The film declares its track in `storyboard.json → track`.

| Track | For | Organic motion (clips, high-tension 2.5D camera moves through painted scenes) | Code highlights (flash runs, sandwich type, cinema-grade 3D, lens slices, end card) |
|---|---|---|---|
| **`character`** | character story, anime PV, MV | **45–65%** | **35–55%** |
| **`dossier`** | abstract, hard product, technical compendium | 25–45% if there is a figurative subject | **50–70%** |

- On the character track code is the edge of the blade: short, sharp, on the beat. It is never used to fill time. A film that cannot reach 45% organic motion with the assets it has is **too long**, not short of code.
- Figurative subject on either track: **≥ 2 Role A cutouts in different poses**. Exempt only when the user says "pure abstract, no-image mode".
- The film still contains ≥ 1 sandwich giant type, ≥ 1 restrained lens slice **or** a 5–9 flash-cut run, and one kinetic-type passage (a dossier card counts, but none is required).
- `tk66_share` per shot: 1 when the clip is the shot, 0.5 when it is the back plate of a sandwich, proportional for panels. `organic_share` (optional) replaces it when painted material moves through a real camera move.

**Length budget (hard lock).** `max seconds = 11 + 4 × clips + 4 × cutouts + 2 × scene plates`.

| Assets | Longest film |
|---|---|
| 2 cutouts + 4 clips | 35 s (plan 25–35 s) |
| 2 cutouts + 6 clips + 2 plates | 47 s |
| 3 cutouts + 8 clips + 2 plates | 59 s |

A 45–60 s film therefore needs 6–8 different clips or independent painted scenes. Order them before the storyboard is locked, or cut the music.

**No padding, no slides, no drawn fights (automatic fails F11–F16)**
- A 3D sculpture, tunnel, emblem or any set piece is shown **once**. It does not come back later in the film, re-coloured or not.
- **One still cutout stands in the middle of a frame for ≤ 0.8 s.** Its uses: 0.12–0.25 s cuts in a flash run, a graphic type card that passes in ≤ 0.8 s, an optional end card. A figure on screen for more than a second is moving footage: the clip, or its moving foreground from `asset_prep.py matte-video` (no new credits: it is cut from a clip the film already has).
- At most **one** empty-screen vacuum (≤ 1.5 s), and only where the music has a true vacuum (01 §3).
- An end card is optional (`01` §7). If the film has one it holds 2.5–3.5 s and takes at most 15% of the running time.

## 7. Dual image failover guide

Two channels: **A codex image** (plan-based, no per-image charge, small per-request cap) and **B image API** (pay per image, balance can be queried).

1. `uv run --project tools python tools/route_ledger.py pick --count N` → the plan (which channel takes how many).
2. Query B's balance before its first use; `route_ledger.py balance <n>`.
3. After each attempt `route_ledger.py report <A|B> <ok|no_credit|rate_limited|failed>`.
4. On any non-ok result: report, pick again, continue the *same asset with the same prompt file* on the other channel. No stopping, no retry loop on the failed channel, no rephrasing around a refusal.
5. Both down → stop and quote both answers. If fewer images can be made than ordered, heroes first, then the first frames of clips, then plates.

Keep one style across channels: the art-direction sentence and, from the second image on, a reference image (the first accepted hero).

## 8. Four engines, one film (who makes what)

Every moving thing in a film comes from the engine that can make it look real. Code never draws what a camera or a renderer should have made.

| Engine | Makes | Tool | Never |
|---|---|---|---|
| **1 · Footage + GPU matte** | everything organic and every piece of combat or physics: draw and cut of a blade and its light, cloth and hair in wind, rain bursts, splashes, fire, smoke, a 360° move, eyes | TK66 clip → `asset_prep.py video`; the figure lifted as a moving foreground with `asset_prep.py matte-video` (GPU: seconds, not minutes) | played bare with a caption |
| **2 · Blender 5.3 render** | hard-surface and optical set pieces with real light: machined instruments, glass and refraction, mirror tunnels, a picture shattering into prisms, volumetric shafts | `tools/blender_render.py <scene>` (scenes in `tools/blender_scenes/`, the film's 3+1 palette and symbols on the command line) → MP4 or alpha frames in `<film>/public/`, played as Z-back or as a transition | a stand-in for the character; shown twice |
| **3 · Remotion assembly** | the cut on the beat, the moving sandwich (type and light behind a moving figure), the poster flash run (`PosterFlashRun`), the one lens over everything (`CinemaOptics`), whip cuts, grade, letterbox | `engine/` | drawing physics |
| **4 · Type, restrained** | the title, one giant word behind the figure, micro-copy from the story | `ImpactTitle`, `SandwichText`, `fitSize` | walls of text, cards on art |

**Red line (automatic fail F16): no cheap code-drawn combat or physics.** Not allowed, in any film: a blade's light as a thin straight SVG line; flat paper bullets, shells or props sliding across the frame; hard white or ink triangles as speed lines over footage or painted art (`SpeedLines` now draws soft light streaks; its old wedge look is `mode="ink"`, for all-print passages with no figure art); doodle clouds; a film-strip "page" that just sits there; white note cards. If the storyboard has a strike, a shot, a burst or a break and no footage or render for it, order the footage or the render; do not draw it.

R3F stays for what must react to the cut frame by frame inside the composition (a lens that follows a hand, glyphs that pass behind a matte). A set piece that only has to look expensive for 1.5–4 s is a Blender render.

