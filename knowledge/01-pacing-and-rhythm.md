# 01 · Pacing and rhythm

How a 15–60 s concept film spends its energy. Nothing here names a subject, a colour or a shape: it is the time grammar every film re-uses. Numbers are starting points with the range they can move in.

## 1. The five-act energy arc

| Act | Share of length | Energy | Job | Typical material |
|---|---|---|---|---|
| I Hook | 10–25% | 0.2–0.4 | One strong image wakes up; the world's rules appear | Code-native 3D sculpture, symbol field, one accent hit per bar |
| II Build | 20–30% | 0.5–0.7 | The subject arrives; cuts shorten bar by bar | Sandwich hero shots, TK66 slices with code on top, first lens |
| III Vacuum | 0.5–2 beats, up to 1 bar | 0.0–0.1 | Take everything away | One held image, bars closing, near silence |
| IV Drop | 25–40% | 1.0 | Maximum density, maximum change | Impact frames, 5–9 style flash cuts, transitions chained, titles |
| V Landing | 12–20% | 0.3–0.5 | One dense frame the eye can finally read | Dossier card / lockup, held ≥ 3 s with micro-drift |

A shorter film merges I+II; a longer one repeats II→III→IV with a bigger second drop. The arc is drawn before any shot is designed (`director-bible.json → energy_arc`) and checked against `beats.json → sections`.

**Do / don't**

| Do | Don't |
|---|---|
| Let Act I be sparse so Act IV can be dense | Open at full density: there is nowhere to go |
| Shorten shots toward the drop (4 beats → 2 → 1 → ½) | Keep every shot the same length (metronome edit) |
| End on a frame that holds still enough to read | End on a flash cut or a fade to nothing |

## 2. The BPM grid

Everything is counted in beats and bars, then converted once: `framesPerBeat = 60 / bpm × fps` (120 BPM at 30 fps = 15 frames; a bar = 60).

- `tools/beat_analyzer.py` writes `beats.json`; the film reads it with `<BeatProvider>` / `useBeat()`. Frame numbers of cuts are computed (`beat.beatFrame(n)`, `cutsBetween(sheet, f0, f1, 0.5)`), never typed by eye.
- **Cut ladder** (what each grid step is for):

| Grid step | Use |
|---|---|
| 4 bars | act boundary |
| 1 bar | shot boundary, lens sweep start, title flip set |
| 1 beat | cut inside a busy act, punch, bar-breath of the letterbox |
| ½ beat | flash-cut run (5–9 cuts), title positive/negative flips |
| ¼ beat | stutter of 2–3 frames just before a drop; never for more than one beat |

- If the BPM gives a non-integer frame count per beat (e.g. 128 BPM at 30 fps = 14.06), cut on the rounded frame of each beat from `beats.json`; do not accumulate a rounded step.
- Off-grid is allowed for exactly one thing: the entrance that *anticipates* a beat (starts 2–4 frames early so its peak lands on the beat).

## 3. The vacuum law (energy drop before the drop)

Loudness is relative. The drop only hits if the half-bar before it is empty.

- Length: 0.5–2 beats (up to a bar in a 60 s film). `beats.json → vacuums` marks where the music does it; if the music has none, make one in picture anyway on the last beat before the drop.
- Picture in the vacuum: one element, almost still, bars closed (`<Letterbox open={1}>`), no new information, accent colour only as a single point.
- First frame after the vacuum: an impact frame (white / inverted / primary), then the densest shot of the film.

| Do | Don't |
|---|---|
| Cut to near-black with one slow ring and micro type | Keep the HUD, grain flicker and camera drift running "so it isn't empty" |
| Close the letterbox during the vacuum, snap it open on the drop | Fade to black (a fade is a linear move and reads as an ending) |

## 4. Extreme easing

No linear motion, anywhere (`interpolate` without `easing` is forbidden; so are CSS transitions). The curve says how heavy the thing is.

| Curve (`Ease.*`) | Feels like | Use for |
|---|---|---|
| `expoOut` | slam, then settle | every entrance, camera arrive, type landing |
| `expoIn` | suck away | exits, pre-cut zoom, shatter start |
| `expoInOut` / `quartInOut` | whip | transitions that cross the frame, cube flips |
| `backOut` | overshoot | chips, small UI; never on giant type |
| `spring({damping: 0.85})` | mass with one small rebound | hero settle, card blocks; lower damping only for playful films |
| `speedRamp(p, {hit, drift})` | slam + never quite stop | **any move that is then held**: camera push, giant type tracking, parallax |
| `timeRamp` | slow–fast–slow | clip time and camera travel across a beat |

Parameters: `hit` 0.12–0.3 (share of time for the fast part), `drift` 0.06–0.35 (share of distance left for the creep). Entrances last 8–18 frames at 30 fps; if it takes longer than a beat it is a camera move, not an entrance.

**Micro-drift**: a held frame is never frozen. `speedRamp` tail on the camera, `microDrift` on the stage, tracking that keeps opening on giant type, rings that keep turning. Amplitude 4–10 px at 1080p: felt, not seen.

## 5. Impact frames, punches, frame breathing

- **Impact frame**: 1–2 frames of pure white / black / primary, or the picture inverted, exactly on a drop or bar. Hard in, hard out. At most one per bar outside the drop; in the drop, one per beat is the ceiling.
- **Punch**: scale jumps 6–20% on the hit and decays exponentially in 4–6 frames (`punch()`); pair it with `Shake` (20–30 px, decaying) and 6–14 px of plate slip (`chroma`: the colour split in the film's own inks) for the first 3 frames.
- **The beat shows the thing, not its start**: an eased pop that begins at 0 on the beat lands two frames late and leaves the strongest moment sparse. Start it 2–3 frames ahead and hide it until the beat (`f < hit ? 0 : backOut((f - hit + 2.6) / 8)`): the hit opens at about 85% size, then overshoots.
- **Frame breathing**: the 2.35:1 bars move. Open them over 12–20 frames on `expoOut`, let them inhale 4–8 px on each beat, close them through the vacuum. Bars that never move are a filter, not a device.
- **On twos**: flash cuts and jitter read crisper when the content steps every 2 frames (`stepped(frame, 2)`) while the camera stays smooth.

## 6. Density budget per second (check on the contact sheet)

| Act energy | Looks per second | Longest held look | New elements per beat |
|---|---|---|---|
| ≤ 0.3 | 0.3–0.6 | 4 s | 1 |
| 0.5–0.7 | 0.8–1.5 | 3 s | 1–2 |
| 1.0 | 2–4 | 1.5 s | 2–4 |
| landing | 0.3 | whole act (with drift) | staged build, then none |

`tools/frame_inspector.py` reports hard cuts per second and the longest unchanged look; over 4 s outside the landing is a defect.
