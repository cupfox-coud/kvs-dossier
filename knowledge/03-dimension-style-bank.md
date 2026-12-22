# 03 · Dimension style bank (cross-media looks)

Each style is a *print or screen language*: a way one source (a cutout, a TK66 clip, a 3D scene) can be re-drawn. A hybrid film gets its "collision of dimensions" by showing the same subject in several of these within seconds (flash cutter) or two at once (local style lens). All are GLSL in one program (`ShaderLayer`), take the film's 3+1 palette, and work on PNG, video and 3D input.

Columns: **Key** = `style` prop. **Scale** = cell size in px at 1080p (`scale`). **Good on** = sources it flatters. **Fails when** = how it goes cheap.

| # | Style | Key | What defines it | Scale | Good on | Fails when |
|---|---|---|---|---|---|---|
| 1 | Comic halftone (Ben-Day) | `benday` | Rotated dot grid, dot radius = darkness; ink on base, primary in the mid-tones | 8–16 | faces, cloth, high-contrast cutouts | dots under 6 px (reads as noise) or over 20 px (subject dissolves) |
| 2 | ASCII matrix | `ascii` | Glyph cells picked by luminance, flicker on a 12 Hz step, rare accent cells | 10–16 | silhouettes, 3D scenes, clips with big shapes | low-contrast source: all cells become the same glyph |
| 3 | Engineering blueprint | `blueprint` | Edge lines in base on a primary–ink ground, two grid pitches, hatch in the shadows | 8–12 | hard-surface subjects, products, architecture | soft organic clips: no edges to draw |
| 4 | Comic cross-hatch | `hatch` | Three hatch angles stacked by darkness + ink outline on paper | 7–12 | characters, hands, drapery | busy textured sources (hatch on hatch) |
| 5 | Duotone stencil / screen print | `stencil` | 3 flat levels: ink, primary, base, plus the drawing's own dark lines in ink; paper grain of the source is flattened | — | any strong pose, close faces; great as a negative (swap base/primary) | evenly lit sources (one flat blob) |
| 6 | Duotone glitch | `glitch` | Row and block displacement on a 15 Hz step, channel split, scanline dim | 6–12 | 1–3 frame hits on beats; transitions | held more than ~8 frames (becomes a filter) |
| 7 | CRT monitor | `crt` | Barrel bend, RGB mask, scanlines, chroma aberration, vignette | — | UI, surveillance/monitor moments, TK66 clips | combined with heavy grain (mush) |
| 8 | 8-bit pixel RPG | `pixel` | Big pixels, 4-colour palette quantise, ordered dither, pixel bevel | 10–20 | full-body cutouts, icons, logos | faces in close-up (unreadable) |
| 9 | 35 mm film | `film` | Gate weave, grain by luminance, halation on highlights, occasional scratch | — | TK66 clips and plates: makes AI video feel shot | sharp vector UI (use on the footage layer only) |
| 10 | Gradient map (thermal) | `thermal` | Luminance mapped ink → primary → accent → base | — | fluids, fire, smoke, energy clips | flat-lit characters |
| 11 | Ink line art | `lineart` | Clean contour from edges, primary fill in the darks | — | products, mecha, architecture, the "technical drawing" beat | noisy sources |
| 12 | Risograph two-ink | `riso` | Two ink layers with misregistration and stochastic grain | — | posters, title moments, heroes on base ground | when the two inks are both dark |
| 13 | Silhouette inversion | `silhouette` | Subject as a flat ink shape on base (or reversed), primary edge line | — | reveals, the frame before a title, positive/negative flips | subjects without a readable outline |
| 14 | Tactical HUD (DOM) | `<TacticalHUD>` | Brackets, rulers, reticle, read-outs ticking on the beat | — | Z-Front of hero shots and clips | drawn thick or centred: it is a frame, not the subject |
| 15 | Slanted comic panels (DOM) | `<SlantPanels>` | 3–5 slanted panels, each its own pan speed, gutter in ink | — | montage of clips and cutouts on a busy bar | all panels moving the same way |
| 16 | Positive/negative title (DOM) | `<ImpactTitle>` | Full-bleed type, ground and ink swap on each flip | — | beat-synced statements | mid-sized type |

Adding a style: write one more branch in `engine/src/arsenal/shaders/glsl.ts → styled()`, add its id to `STYLE`, give it a row here. A style must (a) use only the four palette uniforms, with no accent in a dark plate (it turns the darks olive), (b) take `uScale`/`uAmount`, (c) be deterministic in `uTime`, (d) threshold on `softL()` and not on raw luma: the raw value picks up the paper grain of the art and a close face turns to speckles.

## How to choose styles for a film

1. From the bible's **discipline and document culture** (02 §2): a film about cartography wants `blueprint`, `lineart`, `riso`; one about arcade culture wants `pixel`, `crt`, `glitch`. Pick 5–9 for the flash run, 1–2 for lenses. Do not reuse another film's set by default.
2. Order a flash run by **contrast between neighbours**: light ground → dark ground, dots → lines → solids, tight framing → wide. Never two dot styles in a row.
3. Give at least two cuts a swapped palette role (negative, accent ground).
4. End the run on the plainest look (silhouette or stencil) so the next shot's detail lands.

## The local style lens

A window through which the picture is seen in another language while the rest stays untouched. This is the strongest "two dimensions in one frame" device.

| Parameter | Range | Notes |
|---|---|---|
| shape | `ellipse`, `rect`, `band` | band = scanner sweep; ellipse = magnifier; rect = monitor / window |
| size | 15–40% of frame width | smaller reads as a HUD element, larger as a wipe |
| motion | `speedRamp` across the subject over 1–2 bars, or locked to a feature | never linear; let it overshoot the subject and creep |
| ring | 3–6 px in the accent | the outline makes it an object, not a mask error |
| style inside | chosen to contradict the source: organic clip → `blueprint`/`ascii`; hard 3D → `hatch`/`benday` | |

Positive / negative example:
- Good: a TK66 water clip plays untouched; an elliptical `ascii` lens with an accent ring drifts across the subject's face on a speed ramp; behind the lens edge a HUD label follows it.
- Bad: the whole clip is run through `ascii` for three seconds. That is a filter. Nothing collides.

## Flash-cut run (5–9 cuts)

- One cut per half-beat (or per beat at slow tempi), each cut: new style, new framing (`zoom` 1–1.6, `x/y` offsets, small rotation), new ground colour.
- Each cut punches in (22% scale overshoot decaying in ~4 frames, a 10 px slip of the ink plates decaying), never drifts linearly.
- Alternate two hero poses or cutout/clip between cuts for extra change.
- **A run that spells a line** (one word or syllable per cut) has 7–8 frames per word, so each word stands whole on a flat ground: the hero may cover part of one letter, never two. Tear, hang, pixelate and cascade the *picture*, not the word; no edge halftone or overlay over a label.
- **A small face needs help** in the cell styles: under ~20 cells wide it turns into a blank disc. Smaller cell, local contrast, and the thin ink of eyes and brows wins its cell (`ClipFx mode="ascii" local={1.2}`). A one-frame `duotone` impact burns a `stencil` face away: give that one frame `lineart`.
- Component: `<PosterFlashRun arts cutFrames order copy>` (each cut a finished poster with its own ground, type and a readable face; `engine/ARSENAL.md`); `cutFrames` from `cutsBetween(sheet, f0, f1, 0.5)`. `StyleFlashCutter` (one shader on a flat ground) is for dossier-track texture passes without a character.
