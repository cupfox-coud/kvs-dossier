---
name: motion-choreography
description: Beat-synced motion design for Remotion acts - converting any BPM to a frame grid, placing cuts and hits on beats.json, extreme easing and speed ramps, action-peak time ramps, whip cuts with motion blur, impact frames, the shake budget. Use when writing or reviewing any act code, a storyboard's beat column, or when motion feels cheap, floaty or off the music.
---

# Motion choreography

Background: `knowledge/01-pacing-and-rhythm.md`, `knowledge/04-transition-and-camera.md`.

## The grid

```ts
const beat = useBeat();                    // absolute frame, beat/bar index and phase, pulse, kick, dropPulse, inVacuum
const local = (abs: number) => abs - ACT.from;
const cuts = cutsBetween(beat.sheet, ACT.from, ACT.from + ACT.duration, 0.5).map(local);   // half-beat cut list
const drop = beat.sheet.drops.at(-1)!.f;   // strongest drop: the film's hinge
```
- 120 BPM @ 30 fps = 15 f/beat. Any BPM: read frames from `beats.json`, never multiply a rounded step.
- Shot boundaries on bars, cuts on beats, flash runs on half-beats, a ≤ 1-beat stutter on quarter-beats.
- An entrance starts 2–4 frames before its beat so the peak lands on it.

## The curves

| Need | Use |
|---|---|
| anything arriving | `prog(f, start, 8–18, Ease.expoOut)` |
| anything leaving | `Ease.expoIn` |
| crossing the frame | `Ease.expoInOut` / `quartInOut` |
| a move that is then held | `speedRamp(p, {hit: .2, drift: .12})` |
| mass settling | `spring(t, {damping: .85})` |
| clip / camera time | `timeRamp(p)` |

Forbidden: `interpolate()` without `easing`, CSS `transition`/`animation`, `requestAnimationFrame`, `Date`, `Math.random`, state that accumulates frame to frame. One clock: `useCurrentFrame()`.

## Hits

- Impact frame on drops and chosen bars: `<ImpactFrames at={[...]} mode="white|invert|primary" length={1|2} />`.
- **No periodic twitch** (`knowledge/01` §5, review fail F13): nothing shakes, pumps or breathes in place on every beat. `Shake onBeat` is dead; `breathe` and `beatBreath` default to 0; never map `beat.pulse` to the scale or position of a held picture, and never feed `punch()` every beat.
- Shake budget: `<Shake hits={[f]} amp={24} />` on one or two physical impacts in the whole film (4–6 frames each).
- Land the other beats four ways: (1) action-peak ramp: `startFrom`/`playbackRate` through `timeRamp` so the clip crawls through the wind-up and its fastest motion hits the beat at ~3×; (2) `<WhipCut at={beatFrame} span={4} dir=… from to />` (directional blur) or `dir="in"` (push through); (3) a 1–2 frame `ImpactFrames` or a 3-frame `CinemaOptics flare` swell; (4) a cut to another space or medium.
- Punch on the entrance of a new picture only: `scale *= punch(f, [cut], 0.08–0.2)`; colour split (slips in the film's own inks, never hardware RGB): `chroma={k * 12}` with `k = Math.exp(-0.5 * (f - hit))`.
- Beat pulse (`beat.pulse`, 1 → 0 each beat) drives things *inside* an object: a ring notch, a lamp, a contour line stepping on. Not the frame, not the hero, not the bars.

## The vacuum

Only where the music has a true vacuum (`beats.json → section_by_sec` says `true_vacuum`; `beat.inVacuum`), once per film, ≤ 1.5 s: one element, bars closed, no HUD chatter, no shake, accent as a single point. First frame after: impact frame, densest shot. A build that keeps rolling into the drop is not a vacuum: tighten it (bars closing on a close-up, a ¼-beat stutter), never empty it. Motion and cut rate follow `drive_by_sec` everywhere (`knowledge/01` §3).

## Never dead, never floaty

- Held frames carry micro-drift (4–10 px) and a creeping `speedRamp` tail.
- Nothing moves at constant speed; nothing eases for longer than a beat unless it is the camera.
- Stagger groups by 2–3 frames; reading order = arrival order.
- On twos for jitter and flash content (`stepped(frame, 2)`), smooth for the camera.

## Defaults (v0.5)

- Flash run = `PosterFlashRun` on the half-beats (`cutsBetween(sheet, f0, f1, 0.5)`), not `StyleFlashCutter`.
- A hero shot longer than 0.8 s = the clip with its `matte-video` foreground (`heroLock`); time-ramp the clip so its peak (the blade leaving, the turn) lands on a bar. For a ramp, play the `--seq` frames through `MatteSequence frame={...}`.
- 3D set pieces and shatter / tunnel transitions = Blender renders in `public/` (`vid('x.mp4')`), cut in and out with a `WhipCut` or a 1-frame flash on the beat.
- Nothing that fights, cuts, shoots, rains or breaks is drawn with SVG / CSS (F16). `SpeedLines` stays on its soft streak default.

## v2.0 Dual-Engine Note (`gl_engine` + Remotion)

This skill applies to **both** engines:
- **`gl_engine/` (default for concept PVs, rhythm edits, kinetic typography, hybrid RGBA character PVs):** use `tools/motion/curves.py` (`geo`, `launch`, `read_window`, `hermite`, `rescale_q`, `unfold_angles`, `stagger_lag`, **28 named Bezier curves via `named_curve(...)` + `second_diff(...)`**), separate `p.camera()` / `p.at()` / `with p.screen():`, mark cut anchors with `p.track()`, grade via `p.set_lut("pearl"|"brine"|"indigo"|"iris"|"dawn")`, articulate native-res split characters with `PuppetRig`, and verify velocity handoff via `gl_engine tracks` + `tools/motion/handoff.py` (see `.claude/skills/direct-rhythm-pv/`, `compose-graphic-motion/`, and `ice-motion-design/`).
- **`engine/` (Remotion 4, for data-UI panels and existing TSX templates):** use the hooks below (`useBeat`, `Ease.*`, `speedRamp`, `WhipCut`, `CinemaOptics`).

## Self-check before reporting an act

1. Render the frame before, on and after every cut: is the cut on a beat frame, is there a mechanism or an impact, does motion continue across it?
2. Scrub the peak frame of each shot as a still: would it stand as a poster?
3. Search your file for `interpolate(` without easing, `Math.random`, `Date`, `transition:`: there must be none.
