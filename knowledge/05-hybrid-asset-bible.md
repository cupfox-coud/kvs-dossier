# 05 · Hybrid asset bible

How generated art and code meet. Two failure modes are designed out here:

- **Lazy**: generate a finished 16:9 picture → send it to video generation → play it full-frame → put words on top.
- **Overkill**: fear the rules, drop image and video generation, draw the subject with code rectangles.

Both are failures of the same thing: nobody decided what each asset is *for*. So every asset declares a role before it exists.

## 1. The four-role licence

| Role | Made by | It is | It is never | Goes to |
|---|---|---|---|---|
| **A `HERO_CUTOUT`** | codex image / image API → `asset_prep.py cutout` | the subject alone, whole, on a clean flat ground → transparent PNG | a 16:9 finished scene; a cropped figure | Z-Mid-Hero of `SandwichStage`; the shader pool (flash cuts, lenses); the card's window |
| **B `PLATE_OR_TEX`** | codex image / image API → `asset_prep.py plate` | an empty scene, a material, a macro detail, with room left for the layout | a scene with the protagonist in it | Z-Back; texture on 3D shards; fill of a silhouette or type mask |
| **C `TK66_CLIP`** | first frame (image) → TK66 → `asset_prep.py video` | 1.2–3.5 s of organic motion code cannot fake (hair, cloth, fluid, fire, 360° move, eye) | a clip played bare; a clip of something code does better (logos, UI, geometry) | Z-Back of a sandwich, or its own shot **with ≥ 2 code enhancements** |
| **D `CODE_NATIVE`** | Remotion + R3F + GLSL + SVG | 3D sculptures, lenses, transitions, type, HUD, cards | a stand-in for a character or product that should be art | everywhere; may embed Role A |

Storyboard rule: every shot lists its role and its assets; `storyboard.json → shots[].role / assets / enhancements / tk66_share`. `frame_inspector.py` computes the ratio gate from these fields.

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

### Dimensional-enhancement combos (pick ≥ 2 per clip, different families)

| Family | Enhancement | Part |
|---|---|---|
| Depth in front | 3D depth-of-field symbol/formula field crossing the lens | `FormulaField` (focus far, items near) |
| Depth in front | Big-blur foreground occluders with parallax | `Bokeh`, blurred shards/bars |
| Depth behind/through | Hero cutout + giant type in front of the clip (clip becomes Z-Back) | `SandwichStage back={vid(...)}` |
| Style | Local style lens over part of the clip | `ShaderLayer lens` |
| Style | Film / CRT pass on the footage layer only | `ShaderLayer style="film"` |
| Frame | 2.35:1 bars that open, breathe on the beat, close | `Letterbox` |
| Frame | Viewfinder HUD with a reticle locked to the subject | `TacticalHUD` |
| Hit | Impact frame + colour split in the film's inks + zoom punch on the downbeat | `ImpactFrames`, `chroma`, `punch` |
| Transition | A code transition enters the clip (shatter, cube flip, scan band) before it ends | 04 §A |

Grain, a vignette, a watermark or a caption are **not** enhancements.

**Naked-playback circuit breaker**: no TK66 footage runs more than 3.5 s without code on it, and none runs at all with only text on it.

## 5. The Z-axis four-layer sandwich

Any shot that shows the hero uses `<SandwichStage>` with all four slots:

1. `back`: code 3D space, a Role B plate, or a Role C clip.
2. `midBehind`: giant type, halo/astrolabe, formula ring, radar scale. **Partly covered by the hero.**
3. `hero`: Role A cutout (PNG / video / node) with rim light, micro-drift, 2.5D breathing; may itself be a `ShaderLayer`.
   - **Rim light comes from the cutout's alpha** (rim = a pixel whose neighbour 5–9 source px toward the key is already outside): one thin, even, crisp line on one side. Taken from the slope of the depth map it breaks into torn white patches that look like a bad cutout.
   - **Coloured light on a figure is a second printing plate**: drawn lines stay ink, everything lighter goes to the clean accent, halftone dots at the edge, solid only right next to the lamp. The accent multiplied over mid-tones turns to mud (lime over teal = olive).
4. `front`: big-blur particles, HUD, lens masks, impact frames.

The component throws if a slot is missing. Parallax depths default to 0.3 / 0.6 / 1 / 1.9.

## 6. The bidirectional ratio gate

Checked when the storyboard is planned and again by `frame_inspector.py` and the critic.

| Gate | Rule |
|---|---|
| Anti-lazy ceiling | code-native + sandwich + shader segments = **50–70%** of running time |
| | no TK66 footage > **3.5 s** without code enhancement |
| | whole film contains ≥ 1 sandwich giant type, ≥ 1 style lens **or** 5–9 flash cuts, ≥ 1 dense UI / kinetic type segment |
| Anti-overkill floor | if the subject is a character, product or spectacle: **≥ 2 Role A cutouts in different poses** |
| | TK66 organic motion = **25–45%** of running time |
| | exemption only when the user says "pure abstract, no-image mode" |

`tk66_share` per shot: 1 when the clip is the shot, 0.5 when it is the back plate of a sandwich, proportional for panels.

## 7. Dual image failover guide

Two channels: **A codex image** (plan-based, no per-image charge, small per-request cap) and **B image API** (pay per image, balance can be queried).

1. `uv run --project tools python tools/route_ledger.py pick --count N` → the plan (which channel takes how many).
2. Query B's balance before its first use; `route_ledger.py balance <n>`.
3. After each attempt `route_ledger.py report <A|B> <ok|no_credit|rate_limited|failed>`.
4. On any non-ok result: report, pick again, continue the *same asset with the same prompt file* on the other channel. No stopping, no retry loop on the failed channel, no rephrasing around a refusal.
5. Both down → stop and quote both answers. If fewer images can be made than ordered, heroes first, then the first frames of clips, then plates.

Keep one style across channels: the art-direction sentence and, from the second image on, a reference image (the first accepted hero).
