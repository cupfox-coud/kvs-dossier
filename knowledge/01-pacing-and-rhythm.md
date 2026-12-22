# 01 · Pacing and rhythm

How a 15–60 s concept film spends its energy. Nothing here names a subject, a colour or a shape: it is the time grammar every film re-uses. Numbers are starting points with the range they can move in.

## 1. The energy arc (a shape, not a shot list)

| Act | Share of length | Energy | Job | Typical material |
|---|---|---|---|---|
| I Hook | 10–25% | 0.2–0.4 | One strong image wakes up; the world's rules appear | Code-native 3D sculpture, symbol field, one accent hit per bar |
| II Build | 20–30% | 0.5–0.7 | The subject arrives; cuts shorten bar by bar | Sandwich hero shots, TK66 slices with code on top, first lens |
| III Vacuum | 0.5–2 beats, **only if the music has a true vacuum** (§3) | 0.0–0.1 | Take everything away | One held image, bars closing; at most one per film, ≤ 1.5 s |
| IV Drop | 25–40% | 1.0 | Maximum density, maximum change | Impact frames, 5–9 style flash cuts, transitions chained, titles |
| V Landing | the outro, or the last 2.5–3.5 s | 0.3–0.5 | The feeling the film leaves | One of four endings (§7): action + spare title to black, slow afterglow, cut-off strike, or (optional) a dossier card |

A shorter film merges I+II; a longer one repeats II→IV with a bigger second drop. The arc is **read off the music** (`beats.json → drive_by_sec`, `section_by_sec`, §3), never laid over it: the table says what kind of picture fits each level of energy, not which shot comes when. Which modules fill it, and in what order, is decided per film (07).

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
| 1 beat | cut inside a busy act, an action peak, a whip cut, a flash |
| ½ beat | flash-cut run (5–9 cuts), title positive/negative flips |
| ¼ beat | stutter of 2–3 frames just before a drop; never for more than one beat |

- If the BPM gives a non-integer frame count per beat (e.g. 128 BPM at 30 fps = 14.06), cut on the rounded frame of each beat from `beats.json`; do not accumulate a rounded step.
- Off-grid is allowed for exactly one thing: the entrance that *anticipates* a beat (starts 2–4 frames early so its peak lands on the beat).

## 3. The music is the law (energy curve first, every other rule after)

The film is cut to what the music does, second by second. When a design rule and the music disagree, the music wins.

**Read the curve before designing a shot.** `beat_analyzer.py` writes into `beats.json`:

| Field | Meaning |
|---|---|
| `energy_by_sec` | loudness 0–1 |
| `drive_by_sec` | how hard the music pushes: loudness or drum-hit density, whichever is higher. A build with the bass cut and a snare roll is quiet and still drives |
| `section_by_sec`, `segments` | `intro / verse / build / true_vacuum / drop / bridge / outro` |
| `vacuums` | **true** vacuums only: loudness under half of the level before it **and** the drums gone |

The contact sheets print energy, drive and section under every frame; a reviewer who cannot hear the track can still see the picture against the music.

**Red lines**

1. **Density follows drive.** Looks per second, motion and layer count rise and fall with `drive_by_sec` (§6). Drive ≥ 0.65 is high energy: no empty screen, no frozen still, no slow list.
2. **A vacuum only where the music has one.** An empty screen is allowed only inside a `true_vacuum` segment. If the music has none, the film has none. The quiet before a drop that still carries a roll or a riser is a *build*: tighten it (closing bars, one hard close-up, a ¼-beat stutter, the frame held on the hero's eyes), never empty it.
3. **One vacuum per film, ≤ 1.5 s.** Never two: the second one cuts the film into pieces.
4. **The opening matches the intro.** A choir, a swell or a hit at 0:00 wants scale and light in the first second, not a counter ticking through a list.
5. **The ending follows the music's last gesture** (§7). A track that stops dead gets a cut-off or an action landing with a title to black; a tail that fades gets an afterglow; a dossier card is optional, comes only with an outro, and is never held while the music is still in a drop.
6. **Never the same picture twice.** A passage that returns in the music gets a new picture, not the opening replayed.

Picture inside the one true vacuum: one element, almost still, bars closed (`<Letterbox open={1}>`), no new information, accent colour only as a single point. First frame after it: an impact frame, then the densest shot of the film.

| Do | Don't |
|---|---|
| Put the vacuum where `section_by_sec` says `true_vacuum` | Put it "on the last beat before the drop" because a rule said so |
| On a build with no hole: close the bars, hold one close-up, stutter | Cut to an empty ivory screen with a circle while the drums roll |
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

## 5. Landing a beat: four cinema ways, and shake almost never

**Forbidden: the periodic twitch.** A still or nearly still picture that shakes, zoom-pumps or "breathes" in place on every beat is one-click template editing (review fail F13). That covers `Shake` per beat, `punch()` fed with every beat, a hero scale pulse, bars pumping on the beat. `Shake onBeat` no longer does anything; `SandwichStage breathe` and `Letterbox beatBreath` default to 0.

**Shake budget:** one or two moments in a whole film, each with a physical cause (a blade lands, a blast, the first frame of the strongest drop), 4–6 frames, then nothing.

Every other beat lands in one of four ways:

| Way | What happens on the beat | Part |
|---|---|---|
| **Action-peak ramp** | the clip runs slow through the wind-up, then its fastest motion (blade leaving the sheath, head turn, hair whipping) falls on the beat frame at about 3× speed | `timeRamp` on `startFrom` / `playbackRate`, `speedRamp` |
| **Whip / push cut** | the camera throws itself to the next shot: both pictures travel as one strip under a directional blur, or the lens pushes through with a zoom blur; the fastest frame is the beat | `WhipCut`, `ShaderLayer radial` |
| **Light hit** | 1–2 frames of flash, inversion or a duotone crush; a flare that swells for 3 frames | `ImpactFrames`, `CinemaOptics flare` |
| **Change of space** | the beat is a cut to a different depth, lens or medium: plate → 3D, wide → macro, paint → print | a new shot, `PosterFlashRun` |

- **Impact frame**: 1–2 frames of pure white / black / primary, or the picture inverted, exactly on a drop or bar. Hard in, hard out. At most one per bar outside the drop; in the drop, one per beat is the ceiling.
- **Punch**: scale jumps 6–20% on the hit and decays in 4–6 frames (`punch()`), with 6–14 px of plate slip (`chroma`) for the first 3 frames. For the entrance of a new picture on a cut (the cut hides it) and for the one or two physical impacts. Never on a picture that is already standing there, beat after beat.
- **The beat shows the thing, not its start**: an eased pop that begins at 0 on the beat lands two frames late and leaves the strongest moment sparse. Start it 2–3 frames ahead and hide it until the beat (`f < hit ? 0 : backOut((f - hit + 2.6) / 8)`): the hit opens at about 85% size, then overshoots.
- **Frame breathing**: the 2.35:1 bars move with the film's phrases, not its beats. Open them over 12–20 frames on `expoOut`, close them through the true vacuum or the last beats of a build. Bars that never move are a filter; bars that pump on every beat are a twitch.
- **On twos**: flash cuts and jitter read crisper when the content steps every 2 frames (`stepped(frame, 2)`) while the camera stays smooth.

## 6. Density budget per second (check on the contact sheet)

| Music drive (`drive_by_sec`) | Looks per second | Longest held look | New elements per beat |
|---|---|---|---|
| ≤ 0.3 | 0.3–0.6 | 3.5 s | 1 |
| 0.3–0.65 | 0.8–1.5 | 2.5 s | 1–2 |
| ≥ 0.65 (high) | 2–4 | 1.5 s | 2–4 |
| outro / landing | 0.3 | 2.5–3.5 s (with drift) | staged build, then none |

`tools/frame_inspector.py` reports hard cuts per second, the longest unchanged look, every empty-screen hold with the music under it, pictures that come back more than 10 s later, and how well motion per second follows drive per second (`motion_vs_drive_correlation`; under 0.15 the picture ignores the music).

## 7. Four endings (pick by mood; none is the default)

| Ending | What it is | Fits |
|---|---|---|
| **E1 · Action lands, spare title, cut to black** | the last action completes (the blade clicks home, a look back freezes) → 1.5–2 s of a finely set title that breathes on a dark or graded ground → black, hard | 10–25 s high-energy films; a track that stops dead |
| **E2 · Afterglow** | the most beautiful moving shot slows down, focus falls away, a small title surfaces inside the picture | lyrical films; a tail that fades |
| **E3 · Cut-off** | a strike of light or a blade on the strongest hit, a freeze of 2–4 frames, black; the title may be those frames | a film that should leave the room silent |
| **E4 · Dossier card** (optional) | a dense printed sheet, 2.5–3.5 s, with the outro, at most 15% of the film | only when the user asks for a character panel / collectible card / spec sheet, or the subject is an archive |

Write the choice in `storyboard.json → ending` (`action_title` / `afterglow` / `cutoff` / `dossier_card`); `dossier_card` also needs `ending_reason` (who asked for it, or why the subject is an archive). A card with no reason, on a short action film or a lyrical one, is review fail F15. No film loses points for having no card.
