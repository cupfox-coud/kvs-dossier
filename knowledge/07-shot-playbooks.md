# 07 · Shot module pool (engine-agnostic visual recipes, in no fixed order)

This page is a **pool of modules, not a pipeline**. The numbers are names, not positions. A film is composed by laying modules onto *its own music*: read `beats.json → section_by_sec / drive_by_sec` (`01` §3), then choose for each passage a module whose energy fits it. Two films never share a chain, and none repeats FATHOM's (`00` §6).

**Rules of composition**

1. **Start from the music and the story, not from module 01.** Write the chain as `passage of music → story beat → module`. If the chain reads "emblem → word → tunnel → hero stands → empty screen → flash run → panels → card", it is FATHOM again: throw it away.
2. **Every module is optional** except one hero depth shot and one ending. The ending is one of four forms (`01` §7): action + spare title to black, afterglow, cut-off, or a dossier card (M10, only with a reason). A character film is mostly organic motion (45–65%); most of its running time is modules M04 and M02 in different framings, with the graphic modules as short hits.
3. **Each module at most once**, each set piece shown once. A passage that returns in the music gets a different module.
4. **Open differently every time.** Four openings are below; pick the one the first second of the music asks for, or invent a fifth.
5. **Energy tags** say what music a module fits: `low` (drive ≤ 0.3), `mid` (0.3–0.65), `high` (≥ 0.65), `true vacuum`, `outro`.
6. **No slides** (`01` §5, `05` §6): no shake or pump on every beat; a still cutout stands ≤ 0.8 s, a longer stand is a moving foreground (`matte-video`); cuts inside a run are whip or push cuts with blur, a flash or a change of space; the shot sits under `CinemaOptics`.
7. **First, do no harm** (`05` §4): no module puts a lens, a tag or type on an eye or a face, or decorates a good picture with stickers.
8. **No drawn fights** (`05` §8, fail F16): a strike, a shot, a burst or a break is footage (TK66 + `matte-video`) or a Blender render (`tools/blender_render.py`), never SVG lines, paper props or triangle speed lines. Hard-surface set pieces that only need to look expensive for a few seconds are Blender renders.

**Three example chains (to show the range; do not reuse them)**

| Music | Chain |
|---|---|
| swell intro → verse → drop → outro | O1 dark metal awakening → M04 clip (wind) → M02 depth sandwich behind the moving figure → M06 flash storm on the drop → M04 second clip, time-ramped → ending E2 afterglow |
| cold hit at 0:00 → drop at once → bridge → second drop | O2 cold cut on the eyes → M08 slanted split → M04 → M03 lens slice on the weapon hand (bridge) → M07 keyword card → M04 → ending E1: the action lands, spare title, cut to black |
| quiet pulse → build with roll → drop → long outro | O4 macro light on a pupil → O3 glass signs burst into the scene (build) → M02 → M04 → M09 manifesto flips → M10 dossier card (the user asked for a character sheet) |

---

## Openings (pick one; never two films alike)

### O1 · Cinematic dark-light metal awakening (`low → mid`, fits a swell, a choir, a slow rise)
- **Picture**: black. A core of light ignites inside a machined instrument of the story's world (astrolabe, seal, reactor, clockwork, sword guard): brushed metal rings catch one long highlight, inlaid marks light up in order, gimbals swing out of the plate, light shafts cross the lens. Shallow depth of field; the far rim melts.
- **Motion**: one deployment per bar on `quartOut`, the camera creeping on a `speedRamp` tail, the core flaring on the beats. With a choir or a swell the light leads: scale and glow in the first second, no counting, no list.
- **Out**: push through the core into white, or let the light become the rim light of the first hero shot.
- **Pitfall**: flat-shaded outlined 3D; a counter ticking through numbers under grand music.
- *KVS*: `<CineStage3D dof bloom>` + `<LightCoreAstrolabe open spin coreGain>`; type stays in the margins.

### O2 · High-tension cold cut on the character (`high` from frame 0, fits a hit or an immediate drop)
- **Picture**: no build-up. Frame 0 is an impact frame, frame 2 is the hero already in motion: the most violent 1.2 s of the best clip (hair whip, blade, turn), full bleed under tight bars, graded into the film's inks.
- **Motion**: 2–3 cuts in the first second, each a new framing of the same action (wide → eyes → hand), time-ramped so the peak lands on beat 2. The title arrives *behind* the figure on the third cut.
- **Pitfall**: a logo or an emblem first; holding the first cut longer than a beat.
- *KVS*: `<ImpactFrames>` + `<Media vid>` + `ClipFx` grade + `<Letterbox beatBreath>` + `ClipFx mode="key"` for type behind.

### O3 · Glass signs burst into the scene (`mid → high`, fits a build or a riser)
- **Picture**: slabs of glass engraved with glowing signs of the world's own notation fall through deep black; two are sharp, the rest are discs of light. On the bar they are thrown outward past the camera and the scene is behind them.
- **Motion**: fall on a `speedRamp`, tumble easing down as the focus pulls to one sign that matters to the story, then `burst` over 6–8 frames into the first hero shot (the last shards cross the hero as out-of-focus foreground).
- **Pitfall**: random maths as signs; every slab equally sharp (no depth of field = a screensaver).
- *KVS*: `<CineStage3D dof={{focus}}>` + `<GlassGlyphRain symbols fall tumble burst>`.

### O4 · Macro light on a pupil (`low`, fits a quiet pulse, a single note, a breath)
- **Picture**: extreme close-up clip of an eye, lashes, a tear line or a hand on a relic; one moving light crosses it. Nothing on the eye: all graphics live in the letterbox bars and the margins.
- **Motion**: almost still; the light and a slow push carry it. On the first strong beat a 1-frame impact and a hard cut wide.
- **Pitfall**: a lens disc, reticle or tag on the pupil (automatic fail `F8`).
- *KVS*: `<Media vid>` + `ClipFx` grade + `<Letterbox>` + `<Bokeh>` at the frame edges.

---

## Modules

### M01 · Flat-drawn totem + style-lens tear (`low → mid`; dossier-track films; the flat 3D look, **at most one flat 3D part per film**)
- **Visual Objective**: Establish world rules and signature relic/emblem within the first 3–6 seconds without showing the protagonist's face yet.
- **Spatial Composition**:
  - `60%` dark or textured drafting paper ground (`Grid` / domain chart / constellation lines) with `15–20%` calm margin on one side.
  - Off-centre (`62% X, 50% Y`) sculpted 3D emblem/instrument (folded geometric blades, astrolabe, sword hilt, circuit core) occupying `45–55%` of frame height.
  - Opposite side (`left` or `bottom-left`): giant outlined numeral or counter (`25–35%` frame height) bleeding off the bottom edge, plus compact domain telemetry block (`12–16 px` mono) inside a bordered dark title plate.
- **Lighting & Print Texture**: Hard single-side key light casting crisp cel-shaded shadows onto a backing dial; ink contours around 3D faces so 3D and 2D belong to one hand; subtle film grain over everything.
- **Motion & Beat Timing**:
  - Each bar/beat unfolds one more structural layer (`Expo.out` or `Back.out`, `10–14 f`), then keeps creeping (`speedRamp` tail) + subtle camera station jumps (`15–25°` orbit per beat).
  - Halfway through Act I, sweep a **thin glowing style-lens band or ellipse** across the 3D totem, converting the swept area into crisp `comic cross-hatch` or `blueprint wireframe`.
- **Fatal Pitfall**: Unlit default-shaded 3D sphere/bloom floating in empty black space (looks like a cheap screensaver or pom-pom). Beside refined character art this flat look reads as a toy: use opening O1 there. Counting slowly through a list under grand music.
- *Optional KVS Mapping*: `<Stage3D>` + `<StarDial>` / `<VaneArray>` + `<ShaderLayer lens={{shape:'band', style:'hatch'|'blueprint'}}>` + `<TacticalHUD plate />`.

---

### M02 · Hero depth sandwich (`mid → high`; the figure is moving footage: clip in `back`, its `matte-video` foreground in `hero`, type between)
- **Visual Objective**: Deliver maximum physical depth and graphic presence when the hero first stands clear on screen—proving this is NOT "picture + caption".
- **Spatial Composition (Exact 4-Layer Z-Sandwich)**:
  1. `Z-Back` (depth `0.3`): Moody empty environment plate or slow atmospheric video clip, darkened & slightly blurred (`2–4 px`) with calm centre space.
  2. `Z-Mid-Behind` (depth `0.6`): Giant condensed/serif typography (`55–75%` frame height, bleeding left & right edges) + rotating geometric halo/compass ring behind the hero.
  3. `Z-Mid-Hero` (depth `1.0`): Clean transparent cutout of the protagonist centred or golden-ratio offset, **physically occluding 15–45% of the giant word behind them**.
  4. `Z-Front` (depth `1.8`): Large out-of-focus foreground dust/petals/chains/sparks drifting rapidly + slim corner viewfinder telemetry (`12–15 px`) with hairline frame.
- **Lighting & Print Texture**: Crisp directional rim light in the `accent` colour hugging ONLY the hero's key-light edge (never a fuzzy glowing halo all around the body!). Apply counterchange or subtle keyline if ink letters touch dark parts of the hero's costume.
- **Motion & Beat Timing**:
  - Giant word slams in letter-by-letter (`2 f` stagger, `Expo.out`), then keeps expanding tracking (`+0.04 em`) while the camera trucks laterally (`40–100 px`, `speedRamp`) so parallax between Back / Word / Hero / Front is unmistakably visible across frames.
- **Fatal Pitfall**: Placing text beside the hero or over the hero's chest; omitting foreground parallax; muddy full-colour photo cutout clashing with a limited-ink background; **a still cutout standing longer than 0.8 s** (use the clip's moving foreground: `back={vid('x_bg.mp4')} hero={matte('x_fg.webm')} heroLock`); columns of repeated text packed round the figure (a text wall).
- *Optional KVS Mapping*: `<SandwichStage back={...} midBehind={<><Halo/><SandwichText/></>} hero={...} front={<><Bokeh/><TacticalHUD/></>} />`.

---

### M03 · Reveal lens slice: surface vs. secret (`mid`; restrained)
- **Visual Objective**: Show *two dimensions of the character in one frame* (e.g., composed exterior vs. cybernetic skeleton / inner seal / cursed rune / schematic blueprint).
- **Spatial Composition**:
  - Base frame holds a crisp hero cutout or live organic video shot (`80–100%` of frame).
  - An `ellipse` (`22–38%` frame width) or slanted `band` (`18–28%` width, `14–22°` tilt) with a sharp `3–5 px` `accent` border ring glides across the key region: **chest, weapon, hand, relic, costume, background**. **Never an eye or the middle of the face**: the lens may cross a head in under 6 frames and never rests there. The slice must reveal something the story means (a seal, a mechanism, a scar), in a print language that reads at a glance.
  - A thin hairline callout shoots out from the lens ring to a tiny micro-label explaining what the scan exposes (e.g., `CORE SEAL // FRACTURED`, `神经侵蚀 74%`).
- **Motion & Beat Timing**:
  - Never glide linearly! Snap the lens toward the target landmark via `speedRamp(p, {hit: 0.2, drift: 0.25})`, or lock its `(cx, cy)` directly to tracked screen coordinates of a moving eye/hand.
- **Fatal Pitfall**: A striped or dotted disc parked on an eye or cheek (automatic fail `F8`); leaving the style filter covering the whole screen for 3 seconds (reads as a flat filter, zero collision); letting the lens glide at robotic linear speed.
- *Optional KVS Mapping*: `<ShaderLayer source={...} style="blueprint"|"ascii"|"thermal"|"hatch" lens={{shape:'ellipse'|'band', ...}} outside={false} />`.

---

### M04 · Story motion clip, fused by cinema optics (`mid → high`; the backbone of a character film)
- **Visual Objective**: Let AI video (`TK66` / I2V) carry hair, cloth, eyes, fire, or dynamic 360° swoops at full beauty, and make it belong to the film through light, lens, frame and cut. **The clip is the star; code never covers it.**
- **Fusion menu (no quota: use what makes the shot better, and nothing else; `05` §4)**:
  0. **Grade first**: the clip takes the film's ink ramp before anything else is added.
  1. **Frame Architecture**: Animated 2.35:1 cinema letterbox bars that slam open on `Expo.out` and inhale `4–8 px` on every drum beat.
  2. **Depth Crossing**: large out-of-focus light, dust, petals or lore glyphs passing the lens at the **edges** of the frame with strong depth blur; giant type *behind* the figure (keyed clip). Never opaque cards or pages in front of the face.
  3. **Restrained slice**: a lens slice (M03) on a corner, an edge band, a hand or a prop, or a 35mm film pass on the clip layer. Off the face, brief.
  4. **Beat Punctuation**: the clip's action peak time-ramped onto the downbeat (slow wind-up, ~3× on the beat), a 1-frame impact or flare swell, a whip cut out. No pump on every beat.
  5. **Clip Time-Ramp**: Remap clip playback speed (`slow → fast → slow`) so the peak physical motion (sword flash, eye blink, dive nadir) slams squarely onto the musical beat.
- **Fatal Pitfall**: Playing a raw 4–5 second AI video full-screen with subtitles at the bottom (`F1/F2`). **And the opposite**: note cards, clip-art shapes, cords, stripes or text pasted over a good clip to prove it is "hybrid" (`F8`).
- *Optional KVS Mapping*: `<Media src={vid(...)} />` + `<Letterbox />` + `<CinemaOptics>` + `<FormulaField />` + `<ShaderLayer style="film" lens={...} />` + `<ImpactFrames />`.

---

### M05 · The one vacuum & fate quote (`true vacuum` only; at most once per film, ≤ 1.5 s)
- **When**: only where `beats.json → section_by_sec` says `true_vacuum` (the music itself stops: loudness under half of the level before it and the drums gone). **If the music has no such hole, this module is not used.** On a build that keeps rolling into the drop, tighten instead: close the bars over the hero's eyes, hold one hard close-up, stutter the last beat.
- **Visual Objective**: A 0.5–2 beat emotional "blackout breath" inside the music's own silence, so the drop feels 5× louder and heavier.
- **Spatial Composition**:
  - `90%+` pure `ink` (deepest near-black) or pure `base`.
  - Cinema 2.35:1 letterbox bars clamp down tight (`open = 1`).
  - Only ONE tiny centred focal point: one expanding thin ring/pulse or single `accent` spark (`< 1%` frame area) + one piercing micro-mono story line (`16–20 px`, wide tracking `0.16 em`) centred cleanly with zero competition.
- **Motion & Beat Timing**:
  - Zero camera shake, zero HUD ticks, zero grain flicker, zero background drift—complete stillness except one slow-expanding ring or faint pulse.
  - Terminates instantly on the Drop frame with a 1–2 frame hard `white` or `invert` Impact Frame (NEVER fade smoothly!).
- **Fatal Pitfall**: An empty screen while the music is driving (`F10`); a second vacuum anywhere in the film (`F12`); longer than 1.5 s; keeping decorative HUD widgets, floating particles, or music-beat shake running during the vacuum; using a slow linear fade-out.
- *Optional KVS Mapping*: `<GroundPlate mode="plain" />` + `<Halo rings={1} />` + `<KineticLine size={18} />` + `<Letterbox open={1} />`.

---

### M06 · 6–9 cut multi-media flash storm (`high`; on a drop)
- **Visual Objective**: Immediately after the Drop impact flash, detonate the character's memories/identities by cycling the same protagonist across 6–9 wildly different print/screen media in `2–3 seconds`.
- **Spatial Composition & Sequencing Rules**:
  - **1 cut per half-beat** (`~7–8 f` at 120 BPM).
  - **Alternate at least 2 different hero poses** (or cutout vs. dramatic close-up clip) across cuts so the silhouette keeps morphing.
  - Vary camera framing every cut (`zoom 1.0 → 1.55`, slight `±6°` tilt, left/right offset).
  - **Strict Neighbourhood Contrast**: Never put two dot styles or two dark grounds back-to-back. Example 8-cut sequence:
    `1. Warm paper Ben-Day dots` → `2. Ink-ground negative stencil` → `3. Dark ASCII matrix` → `4. Primary-ground blueprint` → `5. Cream 2-ink Risograph` → `6. 8-bit pixel RPG HUD (with LV/HP bar)` → `7. Crisp ink cross-hatch` → `8. Stark accent-ground silhouette`.
  - Small bottom-left corner index tag (`01/08 · BENDAY`) in micro mono.
- **Motion & Beat Timing**:
  - Every cut enters with a `18–22%` zoom punch + `8–12 px` ink-plate colour slip decaying over `3–4 f`; animate shader noise/jitter on twos (`stepped(f, 2)`).
- **Fatal Pitfall**: Using low-contrast dark art without boosting `gain/gamma` (turns `benday`/`ascii` into unreadable black mud); repeating similar styles consecutively.
- **Every cut is a poster**: its own ground texture, colour layers, type and furniture in the film's 3+1 palette, with the face and eyes readable. Never a filtered face on a bare white or black ground.
- *KVS Mapping*: `<PosterFlashRun arts cutFrames order copy />` (eight posters: `magazine_collage`, `blueprint_plate`, `film_contact`, `halftone_marquee`, `tactical_hud_nv`, `pixel_rpg_boss`, `editorial_poster`, `prism_fragment`; pick and order 6–8) fed by `cutsBetween(sheet, f0, f1, 0.5)`, under `CinemaOptics`. `StyleFlashCutter` (a shader on a flat ground) is kept for dossier-track texture passes only.

---

### M07 · Bold keyword impact card (`high`; ≤ 0.8 s when it carries a still cutout)
- **Visual Objective**: Deliver pure graphic poster punch anchoring the character's core thematic conflict in 0.8–1.5 seconds.
- **Spatial Composition**:
  - Textured light paper (`base`) or high-saturation `primary` ground.
  - Left/Upper-Left: Compressed giant headline (`25–35%` height, tight tracking) + massive **1–2 CJK character keyword** (`傲慢` / `断雪` / `契约`, `20–30%` height) in contrasting `primary` or `accent` ink.
  - Centre-Back: Rotating double-circle dial containing lore notation/Roman numerals.
  - Right-Front: Hero cutout processed into high-contrast monochrome Ben-Day halftone with a crisp `3–6 px` `primary/accent` registration offset shadow behind it.
- **Motion & Beat Timing**:
  - Poster elements slam in over `8–12 f` (`Expo.out`) slightly ahead of the downbeat; dial ratchets forward on beats; exits via physical transition (`Voronoi` shatter or diagonal wipe), never fade.
- **Fatal Pitfall**: Using soft gradients or timid medium fonts; forgetting print registration offset / halftone texture so it looks like a sterile web banner.
- *Optional KVS Mapping*: `<GroundPlate mode="dots" />` + `<Halo />` + `<ShaderLayer style="benday" />` + `<ImpactTitle />`.

---

### M08 · Slanted comic narrative split (`high`)
- **Visual Objective**: Weave multiple simultaneous character states, memories, or battles in one rhythmic graphic spread.
- **Spatial Composition**:
  - `3–5` parallel slanted panels (`-10°` to `-14°` skew), separated by crisp `8–14 px` `ink` or `base` comic gutters.
  - Mix media across adjacent panels: e.g., `[Panel 1: Live motion clip / eye] | [Panel 2: Ben-Day monochrome expression] | [Panel 3: Hero action pose]` (never put identical motion in every panel).
  - Across the bottom edge (`10–14%` height): wide-tracked classical/English motto (`letter-spacing: 0.25 em`) OR rotated marquee `<TickerBand>` with repeating story code.
- **Motion & Beat Timing**:
  - Panels slam in from alternating top/bottom directions staggered `2–4 f` apart (`Expo.out`); each panel pans/zooms independently at different speeds (`speedRamp`); whole split flashes cleanly on beat.
- **Fatal Pitfall**: All panels panning identically; sloppy thin gutters; bottom text colliding directly with messy bright regions without a subtle backdrop scrim or contrast plate.
- *Optional KVS Mapping*: `<SlantPanels />` + `<TickerBand />` + `<ShaderLayer />`.

---

### M09 · Positive/negative kinetic manifesto flip (`high`; 3–4 beats)
- **Visual Objective**: Bridge the violent climax into the readable ending card with rapid typographic adrenaline.
- **Spatial Composition**:
  - Full-bleed oversized typography filling `75–90%` of the frame (`8°` tilt or ultra-tight stacked lines) paired with a high-contrast two-ink Risograph/stencil hero silhouette overlapping one corner.
- **Motion & Beat Timing**:
  - On 3–4 consecutive beats or half-beats (`f0`, `f0+15`, `f0+30`, `f0+45`), **invert the palette roles hard** (`base ground + ink text` → `ink ground + primary text` → `primary ground + base text` → geometric iris collapse).
  - Exit via a physical transition that this film has not used yet (cube wall flip, shatter, iris collapse, a dive through a mirrored light tunnel). Never the opening's set piece played again.
- **Fatal Pitfall**: Changing colours smoothly via tween instead of hard beat cuts; leaving the composition completely centered and static between flips.
- *Optional KVS Mapping*: `<ImpactTitle flips={[...]} />` + `<IsoCubeFlip />` / `<PolygonTunnel />`.

---

### M10 · High-density character dossier landing (`outro`; 2.5–3.5 s; **optional**, ending E4)
- **Optional.** Use it only when the user asked for a character panel / collectible card / spec sheet, or the subject is itself an archive; write the reason in `storyboard.json → ending_reason`. Otherwise end with E1–E3 (`01` §7). On a 10–25 s action film or a lyrical ending a card is review fail F15.
- **Visual Objective**: Leave the audience on a rich, collectible character archive card for the final `2.5–3.5 seconds` (at most 15% of the film), **when the music lands** (outro) — never while it is still in a drop.
- **Spatial Composition (Strict Editorial Grid, 4% Margin, ≥ 15% Quiet Zone)**:
  - **Left Column (`~38–42%`)**: Secondary close-up portrait or quantitative **6-axis lore radar chart** (real character traits, not dummy numbers) + serialized lore fact table (`01 ORIGIN`, `02 AFFINITY`, `03 COST`) separated by crisp hairline rules + **giant brand/character title** + **CJK name + signature seal/rating + barcode**.
  - **Right Column (`~45–50%`)**: **Polygonal viewport (6/7/8-sided matching the world's geometry)** housing the full-body/three-quarter hero cutout. Hero emerges in **monochrome halftone silhouette for 6–10 frames** before snapping into full palette-locked colour on the next beat! Add faint wireframe radar rings and halftone edge fade inside the polygon.
  - **Far Edge Bleed**: Vertical rotated monumental keyword (`90°`, `50–80%` cropped off the right edge) + corner crop marks (`+`) + `12 px` archival footer note.
- **Motion & Beat Timing**:
  - Blocks cascade into view in reading order (`2–3 f` stagger, `Expo.out`) over the first `35–45 frames`, then hold with faint background ring ratcheting, and `4 px` micro-drift until end of video (never freeze completely, never leave early).
  - Optional 1-frame negative polarity pulse on major bars (`26s / 28s`).
- **Fatal Pitfall**: Cluttered wall-to-wall noise with zero quiet breathing margin; overlapping text boxes; fake filler words like `???` or `STAT 1` instead of genuine story lore; holding less than 2.5 seconds or freezing for 5; arriving while the music is still at full drive.
- *Optional KVS Mapping*: `<RadarDossierCard />` or custom grid inside `Act4` (`demos/fathom/src/acts/act4/Dossier.tsx` pattern).
