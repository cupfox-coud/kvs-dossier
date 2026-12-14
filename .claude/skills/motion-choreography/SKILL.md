---
name: motion-choreography
description: Beat-synced motion design for Remotion acts - converting any BPM to a frame grid, placing cuts and hits on beats.json, extreme easing and speed ramps, impact frames, shake, letterbox breathing. Use when writing or reviewing any act code, a storyboard's beat column, or when motion feels cheap, floaty or off the music.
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
- Punch: `scale *= punch(f, hits, 0.08–0.2)`; shake: `<Shake hits={hits} amp={24} />`; colour split (slips in the film's own inks, never hardware RGB): `chroma={k * 12}` with `k = Math.exp(-0.5 * (f - hit))`.
- Beat pulse (`beat.pulse`, 1 → 0 each beat): bar breathing, ring notch, rim glow, 1–2% hero breathing. Keep it small; the big moves are on bars.

## The vacuum

Half a beat to a bar before the drop: one element, bars closed, no HUD chatter, no shake, accent as a single point. First frame after: impact frame, densest shot.

## Never dead, never floaty

- Held frames carry micro-drift (4–10 px) and a creeping `speedRamp` tail.
- Nothing moves at constant speed; nothing eases for longer than a beat unless it is the camera.
- Stagger groups by 2–3 frames; reading order = arrival order.
- On twos for jitter and flash content (`stepped(frame, 2)`), smooth for the camera.

## Self-check before reporting an act

1. Render the frame before, on and after every cut: is the cut on a beat frame, is there a mechanism or an impact, does motion continue across it?
2. Scrub the peak frame of each shot as a still: would it stand as a poster?
3. Search your file for `interpolate(` without easing, `Math.random`, `Date`, `transition:`: there must be none.
