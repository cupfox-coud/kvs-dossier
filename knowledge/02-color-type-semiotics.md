# 02 · Colour, type and semiotics

The graphic-design layer: what makes a frame look designed rather than rendered. Every film derives its own answers; this page is the method.

## 1. The 3+1 colour gamut

Three colours carry the film, one more is the spice.

| Role | What it is | Area in a typical frame |
|---|---|---|
| `base` | the ground: paper, void, fog | 40–70% |
| `ink` | the opposite pole of base: type, linework, negative cards | 15–40% |
| `primary` | the single saturated theme colour: big fields, mid-tones of every print style | 10–30% |
| `accent` (+1) | the event colour: a beat hit, one data point, one rim light | **under 5%**, often 0 |

**Deriving it (never copy a palette from a reference):**
1. Write the theme in three nouns (material, place, emotion). Pick `primary` from the *material or place*, not from taste.
2. `base` and `ink` are a light/dark pair tinted slightly toward or away from `primary` (never pure #fff/#000: a 3–8% tint makes the print feel).
3. `accent` is the colour of the film's *event* (signal, spark, living light, warning). It must be far from `primary` on the hue wheel (≥ 90°) and brighter than everything else.
4. Test: the palette must survive a positive/negative swap (base↔ink) and a duotone (ink + primary only). If either looks muddy, widen the light/dark gap.
5. Compare against the reference films you studied. If hue of `primary` is within 30° **and** the base/ink pair is the same family, start again.

The palette lives in `director-bible.json → palette`, flows into `theme.ts`, and every arsenal part reads it. Per-shot variation is role swapping (`palette={{ink: base, base: ink}}`), never a new colour.

| Do | Don't |
|---|---|
| Let one colour own a shot (a primary-ground card, an ink-ground vacuum) | Use all four evenly in every frame |
| Keep AI art inside the palette (prompt the limited palette; grade or duotone what drifts) | Paste full-colour renders into a limited-palette design |
| Spend the accent on the beat | Use the accent for body text or large fills |

## 2. Thematic semiotics (discipline / culture motifs)

A concept film is dressed in the notation of one field. Choose the field from the subject, then harvest its marks:

- **Notation**: formulas, units, coordinates, notation systems (music, chess, weaving drafts, circuit symbols, tide tables, star catalogues, recipe ratios...).
- **Instruments**: scales, dials, reticles, grids, gauges of that field.
- **Documents**: the paper culture of the field (charts, patents, score sheets, lab labels, tickets).

They go into `theme.symbols` (floating fields, halo text, voxel words) and `theme.lexicon` (HUD micro-copy). Rules: the marks must be *true* (a real formula of that field, a plausible coordinate), consistent (one field per film, at most a second as counterpoint), and never the reference film's field re-used out of habit.

## 3. Depth-of-field sandwich typography

Giant type that lives **behind** the subject and is partly covered by it. This single device turns a pasted cutout into a staged shot.

- Size 45–80% of frame height; bleeds off at least one edge.
- The hero covers 15–45% of the word. Less reads as a caption beside the hero, more as wallpaper.
- Arrives letter by letter on `expoOut` (2-frame stagger), then tracking keeps opening (`driftTracking` 0.04–0.1 em).
- Variants: solid, outline, split (top solid / bottom outline), slightly blurred to sit behind the focus plane.
- Word and figure in the same tone swallow each other (ink letters on an ink suit). **Counterchange**: the letters stay ink on the paper and turn to `base` where they cross the dark figure; or move the word until the key letters stand free.
- Word over a busy print (a swarm, rays, texture): ink letters with a ground-coloured keyline of 4–6% of the letter height, and let the print's brightest bodies glow *inside* the letters (the word as a clip shape). Loose detail crossing bare letters always reads as a mistake.
- Separate the hero from the word behind with light (rim on the key side, a lit patch on the letters), never with a blurred dark halo round the cutout.
- Component: `<SandwichText>` in the `midBehind` slot of `<SandwichStage>`.

## 4. Bleed-cropped giant type and scale contrast

- Two sizes only matter: **giant** (the picture) and **micro** (the texture). Mid-sized centred text is the PPT smell.
- Giant type is cropped by the frame, rotated 4–12°, or stacked so lines kiss. It is a shape first, a word second.
- Micro type (12–18 px at 1080p, mono or condensed, tracked 0.12–0.2 em) is set in blocks aligned to a grid: read-outs, serials, coordinates, credits.
- Font roles, max four families: display (condensed poster), serif (didone / high contrast, for numerals and titles), sans condensed (labels), mono (data). CJK gets a matched pair (serif black for titles, sans for labels).

## 5. The high-density graphic grid

For cards, titles and UI segments.

- 12-column grid with 4% outer margin; blocks snap to columns; one diagonal element (10–20°) breaks the grid on purpose.
- Furniture that adds designed density: tick scales, barcodes, serial chips, corner crop marks, radar/graph, small tables with hairline rules, bleed word on one edge.
- Density is uneven by design: one quiet zone (≥ 15% of the frame) so the dense zones read as dense. Quiet means nothing at all: a faint grid, a contour line or a drifting field across it makes it busy. `frame_inspector` measures it as `empty` (want ≥ 0.10).
- Every block builds on its own delay (2–3 frames apart, `expoOut`), reading order = build order.
- **No letter on another letter.** HUD lines, call-outs, ring text, counters and drifting formulas each own a zone; only strongly blurred foreground glyphs may cross one, and read-outs over a busy ground get a title block: ground fill plus a drawn hairline border (an invisible plate just cuts the picture off). One object has one name in the whole film. Check at full size every 6th frame: collisions do not show on a contact sheet, and they are what makes dense design look careless.
- **On-screen data is the story's data.** Never the edit's own (bar, beat, BPM). One label has one value per frame, wherever it shows. Edge labels sit far enough inside the sheet that a shake or zoom cannot slice them.
- Component: `<RadarDossierCard>` (finale), `<ImpactTitle>`, `<TacticalHUD>`, `<TickerBand>`, `<Chip>`, `<Barcode>`.

## 6. Frame breathing and print texture

- No flat fills: every ground carries a texture (`<GroundPlate>` grid / dots / lines, `<Grain>`, halftone fall-off instead of gradients).
- Positive/negative flips (ground and ink swap on the beat) give two looks from one layout.
- 2.35:1 bars are a move, not a format (see 01 §5).

## 7. Checklist for a still frame (before any motion)

1. Which colour owns it? Is the accent under 5%?
2. Is there a giant element and a micro texture, and nothing timid in between?
3. What is the quiet zone?
4. Where are the three depths (behind / subject / in front)?
5. Could the same layout be the reference film with colours swapped? If yes, redesign the forms.
