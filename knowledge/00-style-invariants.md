# 00 · Style invariants (what makes this style recognizable anywhere)

This document defines the **immutable visual soul** of **KVS · Dossier** (`Editorial Tactical & Print-Meets-Code Concept PV`) versus the **swappable world-skin** that must change for every new character or story.

It is 100% **engine-agnostic**: whether you render in Remotion + Three.js, After Effects, Blender, HTML/WebGL, or another video pipeline, preserving these invariants keeps every creation unmistakably inside this aesthetic.

---

## 1. Mandatory visual calibration (do not plan from text alone)

Before writing any storyboard or visual script, inspect the 4 benchmark stills under `demos/fathom/out/stills/`. Read what each still actually demonstrates—absorb its **structural grammar**, never its subject.

**What the stills are for, and what they are not.** They calibrate two things only: **how sharp and finished a frame must be**, and **how layers pass in front of and behind each other**. They are four frames of one film; they are **not a shot list**. Copying FATHOM's shot chain in order (dial → voxel word → wire tunnel → hero standing in a sandwich → empty-screen vacuum → 8-cut flash run → slant panels + positive/negative flips → radar card) is an automatic fail (`F11`), whatever the skin. §6 below.

| Still | What to inspect | Absorb this grammar (KEEP) | Swap this skin (NEVER COPY) |
|---|---|---|---|
| `01_compass.jpg` | 3D compass + chart | Procedural sculpted centerpiece drawn in the same ink contour & 3+1 palette as 2D design; giant outlined numerals bleeding off bottom; real domain chart lines & telemetry in margins. | Deep-sea teal, nautical compass rose, tide table, depth metres. |
| `02_fathom.jpg` | Hero + giant `FATHOM` | **4-layer Z-axis sandwich**: giant typography stands *behind* the cutout hero and gets occluded 15–45%; a moving local style scanner sweeps over the hero's body revealing crisp technical linework/blueprint inside the slice. | Diver suit, emerald/navy ocean trench, `FATHOM`. |
| `03_lantern.jpg` | Hero + `-10 994` + light | Dramatic hero chiaroscuro & rim light matching the single accent ink (`< 5%`); foreground micro read-outs with dark title plates; extreme scale contrast between huge background numerals and tiny margin ticks. | Diving lantern, yellow-lime accent, Challenger Deep coordinates. |
| `04_dossier.jpg` | Finale data sheet | Editorial **dossier grid**: polygonal viewport framing hero cutout with halftone shadow dots; 6-axis radar chart; structured telemetry table; giant headline + CJK signature + barcode; **deliberate ≥15% quiet breathing paper margin**. | `ADS-07`, `测深者`, hex/heptagon porthole, teal/ivory scheme. |

---

## 2. The 6 non-negotiable style invariants (NEVER mutate these away)

When an AI is told "do not copy the reference 1:1", the most common failure is throwing away the entire aesthetic and drifting into a generic anime MV, a flat corporate slideshow, or a pure cyber dashboard. **Never mutate these 6 pillars:**

1. **Strict 3+1 print-first gamut with Light×Dark Tonal Polarity (never rainbow RGB or monotonous neon-black)**
   - Every shot lives inside 4 inks: `base` (paper/void ground, 40–70%), `ink` (deepest contrast Pole, 15–40%), `primary` (one saturated thematic colour, 10–30%), and `accent` (one high-energy event colour, **strictly < 5% area**, saved for focal highlights, rim sparks, reticles, and beat hits).
   - **Tonal Polarity:** Swing between tactile light cotton-paper/parchment/ice-white spreads and deep atmospheric dark scenes. Never camp 75–90% of a film on flat `#07080C` black with neon green/electric blue programmer lines.
   - **Critical rule for character/AI art:** Full-colour natural renders pasted onto a limited-palette graphic design always look cheap and disconnected. Grade, duotone-lock (`style="duotone"`), or rim-harmonize character art and clips so they share the exact same ink ramp as the graphic layer.

2. **Dramatic Spectacle × Razor-Sharp Print/Drafting Collision (Art-Plate Substance & Multi-Face Typography)** (the split follows the track: character films 45–65% organic motion, dossier films 50–70% code; `05` §6)
   - This style is neither a sterile telemetry dashboard nor a soft atmospheric anime MV. Its signature shock comes from **colliding high-drama illustrated plates, subject lighting, hair/cloth motion, and emotional close-ups directly against cold print textures (Ben-Day halftone dots, Risograph misregistration, cotton paper emulsion `fx["paper"]`, `multiply`/`screen` overprinting) and razor-sharp drafting lines (hairlines, crop marks, ticks, authentic world notation)**.
   - **Substance rule (no zero-art loophole):** Every concept/showcase/rhythm PV ≥ 15 s starts from **6–10 style-consistent custom plates/cutouts/split cels** (pure procedural geometry ≤ 20% runtime) and **≥ 3 contrasting editorial font voices** (e.g., `serif_italic` + `display`/`serif_display` + vertical `serif_zh`).

3. **Physical Z-axis depth occlusion (hero × typography sandwich)**
   - Hero frames never stack `[background + flat text on top]`. Giant typography (`45–80%` frame height, often bleeding off edges) or geometric halos sit **physically behind** the hero cutout and are partially occluded (`15–45%`) by the character, while foreground dust/particles/HUD/blur elements pass in front.

4. **In-frame media & dimension collision**
   - Every film proves its "cross-media" identity in two unmistakable ways:
     - **Local Style Lens**: a crisp geometric window (`ellipse`, `rect`, or angled `band`) gliding across a hero or clip, converting only the area inside the window into a contrasting visual language (blueprint, ASCII matrix, halftone, thermal, wireframe) while the rest stays natural/painterly. **Restraint:** it reveals something (structure, a seal, a hand, a prop) and it never rests on an eye or the middle of a face (§5).
     - **Multi-Media Flash Storm**: at the musical climax (Drop), a 5–9 cut rapid burst (`½` beat per cut) snapping the *same* character across totally distinct visual media (halftone → negative stencil → ASCII → blueprint → risograph → 8-bit pixel → ink hatch → accent silhouette).

5. **Extreme nonlinear energy contrast (vacuum → slam → micro-drift)**
   - Motion obeys physical weight and musical tension: **never linear / constant speed**.
   - Entrances snap into place via steep exponential/back-overshoot curves (`10–18 frames`) and then **micro-drift** (`4–10 px`) so no frame looks frozen.
   - **The contrast is taken from the music, not imposed on it** (`01` §3). Where the track has a **true vacuum** (loudness under half of the level before it *and* the drums gone), the picture strips down to a near-empty frame (closed 2.35:1 bars, single focal element, quiet story line) for at most 1.5 s, once per film. Where the music keeps driving into the drop (a roll, a riser), the picture tightens instead: closing bars, one hard close-up, a stutter. The Drop downbeat always gets a 1–2 frame white/inverted/primary **impact flash**.

   - **No periodic twitch.** A held picture never shakes or pumps in place on every beat. Shake belongs to one or two physical impacts in a film; the other beats land through a speed-ramped action peak, a whip or push cut with motion blur, a 1–2 frame flash, or a change of space (`01` §5).

6. **An ending that fits the mood, under one lens**
   - The film ends in one of four equal forms (`01` §7): the action lands and a spare title cuts to black; the last beautiful shot slows and the name surfaces; a strike cuts the film off; or a dense printed dossier card. The card is **optional**: only when the user asks for a character sheet / collectible panel / spec sheet, or the subject is itself an archive. A 15-second sword draw ends on the sword, not on a data table.
   - A dossier card, when chosen, holds `2.5–3.5 s` with the music's outro, at most 15% of the film: structured grid, hero frame, lore attributes, serial code, CJK + Latin hierarchy, with at least **15% empty margin**.
   - Whatever the ending, type, 3D and footage share one optical space (`CinemaOptics`), so no frame reads as a web page.

---

## 3. The 4 swappable world-skin variables (MUST change for every character/film)

Everything that belongs to the *story world* MUST be freshly derived from the user's character and theme—never reused from any demo or reference:

| Variable | What swaps every film | Rule |
|---|---|---|
| **V1 · Subject & Cast** | Character design, silhouette props, relics, antagonists, environment plates | Driven 100% by user's character lore & asset refs |
| **V2 · 3+1 Palette** | Exact `base`, `ink`, `primary`, `accent` hex values | Derived from the story's material, location, and tragic/heroic spark (hue shifted away from demos) |
| **V3 · Discipline & Document Culture** | Authentic notation, script, seals, and paper artifacts of *that character's world* | **Never** paste ocean depth or physics equations onto a fantasy swordsman, idol, or mage (`06-character-story-pv.md`) |
| **V4 · Narrative Structure, Shot Chain & Pacing Shape** | Which story beats sit on which passage of the music, which shot modules are used and **in what order**, how the film opens | Driven by the user's character story + the supplied music's energy curve. Never the same chain as FATHOM or as the previous film |

---

## 4. Instant drift alarm (14 symptoms that mean you drifted off-style)

Before finalizing any storyboard, render, or prompt sequence, check these alarms. **If ANY ONE is true, stop and redesign:**

1. **Bland Anime MV / Slideshow Drift**: Generated pictures or video clips play full-screen with subtitles, lyrics, fades, or soft glows on top, with zero Z-depth typography occlusion, zero halftone/print collision, and zero style lenses.
2. **Sterile Dashboard / HUD Noise Drift**: Screen is covered in random generic sci-fi UI boxes, fake hex codes, or unrelated math formulas while the character feels tiny, lifeless, or emotionally disconnected from the story.
3. **Timid Mid-Size Text Drift**: All titles are `40–80 px` centred clean sans-serif floating over flat dark gradients (looks like a corporate PowerPoint deck).
4. **Uniform Pacing Drift**: Every cut is the same duration (`2–3 s`), transitions are cross-dissolves, or elements glide smoothly at linear speed without a pre-drop vacuum or impact frames.
5. **Story-Style Divorce**: The graphics look technically neat, but have zero connection to the character's lore, inner conflict, weapon/symbol, or turning points.
6. **Vandalised Art**: a beautiful clip or illustration carries a disc on the eye, stripes on the face, white note cards, clip-art clouds, cords across the body or a wall of repeated text. The layers were added for a number, not for the picture.
7. **Toy 3D Next To Painted Art**: flat-shaded, thick-outlined 3D, jagged voxels or a wireframe tunnel sharing a film with refined character art. The quality gap reads at once.
8. **Picture Against The Music**: an empty screen or a frozen still while the track is in a drop or a roll; a slow list under a choir; two vacuums; a card held through the climax.
10. **Animated Slides**: a still cutout standing on a plain ground beside big type for more than 0.8 s; a held picture twitching on every beat; a data card bolted onto an ending nobody asked a card for; hard page-turn cuts with no motion blur and no light between layers.
9. **FATHOM Re-skin / Padding**: the FATHOM shot chain in the same order with new colours; the opening sculpture or tunnel played a second time; a film stretched past what its assets can carry.
11. **Drawn Fights**: a blade stroke that is one thin straight line, paper bullets sliding across the frame, hard triangle speed lines over the art, doodle clouds, a film-strip page that does not move. Physics and combat are filmed (TK66 + moving matte) or rendered (Blender); code is the lens and the cut, not the effect.
12. **Zero-Art Programmer Geometry / Plastic Neon-Black Drift**: a showcase/concept PV ≥ 15 s built with zero illustrated/photographic art plates or footage (bare `rect / disc / ring / ticks` + text over >25% of runtime), camping on flat `#07080C` black + neon green/blue (`F17`).
13. **Single-Font Repetition & Software-Manual Meta-Copy**: using one condensed sans/mono font to repeat 2 words for 30 s, OR putting engine/dev internals (`> prompt`, `cubic-bezier(...)`, `60 FPS`, `24× SHUTTER`, `CYCLES OPTIX`, `HALFTONE 15 LPI`, `LAUNCH r=...`) on screen as hero copy (`F17`, `F18`).
14. **Outdated 2012 C4D Extruded-Text Intro**: glossy extruded 3D English block letters standing on a dark reflective floor flanked by neon light tubes as the hero shot (`F18`).

---

## 5. First, do no harm (what code may never do to a picture)

The style is a collision of drama and print, and the collision must flatter both. Full rules and the fusion menu: `05-hybrid-asset-bible.md` §4. The short form:

- **Never on eyes or the middle of a face**: no lens disc, stripes, tag, text, line, particle.
- **Never low-grade stickers on art**: flat white note cards, clip-art clouds, thick slanted lines or cords across a figure, a wall of repeated wrapped text.
- **Fuse with cinema optics first**: grade into the film's inks, breathing letterbox, giant type *behind* the figure, out-of-focus foreground light, flare and speed lines, 1–2 frame impacts on the beat, physical transitions, a restrained lens slice at an edge.
- **Never draw the physics**: no blade light, bullet, rain burst, splash or shatter made of SVG / CSS shapes. Those come from footage or a Blender render (`05` §8).
- **No quota.** Nothing is added to a picture to reach a ratio. If the frame is better with a hand over the layer, the layer goes.

## 6. FATHOM is a calibration target, not a template

`demos/fathom` proves the engine and sets the bar for finish. A new film that walks through its chain in the same order is a re-skin, and a viewer who has seen one has seen all of them.

- Compose every film's chain from the module pool in `07-shot-playbooks.md`; no two films share an order, and each opens differently (07 lists four openings to start from; invent more).
- Of the flat ink-outline 3D trio (`StarDial`, `VoxelWord`, `PolygonTunnel`) a film uses **at most one**, often none. 3D beside painted or filmed art is cinema-grade (`CineStage3D` parts: PBR metal, light core, depth of field, glass, mirrored light).
- A set piece is shown once. Nothing from the opening is replayed later.
- The tools check this (`frame_inspector.py → story.fathom_chain_in_order`, `reused_3d_parts`), and the critic fails it (`F11`).

