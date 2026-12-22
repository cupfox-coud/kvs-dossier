---
name: visual-qa-critic
description: Scoring sheet and cheapness checklist for reviewing a rendered concept film from contact sheets. Used by the visual-qa-critic sub-agent on every assembly and by /visual-audit. Also useful to any builder as a self-check before reporting.
---

# Cinema-grade PV review sheet

Evidence: `<audit>/contact_*.jpg` (picked frames, each with the picture measurements and the music at that frame), `<audit>/strip_*.jpg` (every 4th frame of the film in order, with drive and section), `<audit>/frames/`, `<audit>/audit.json`. The picture and the music decide; measurements and machine flags only point at frames worth opening. A film can pass every number and every rule and still be ugly: then it fails.

## Automatic fails (any one = FAIL, whatever the score)

| Code | Finding |
|---|---|
| F1 | A generated 16:9 picture or clip shown full-frame with only text / grain / vignette on it |
| F2 | A clip on screen longer than 3.5 s with no cut, no time-ramp and no optical fusion (grade, breathing bars, type behind the figure, foreground depth, impact) |
| F3 | Figurative subject with fewer than 2 different hero cutout poses, or the subject drawn as crude code shapes, or the ratio outside its track (`character`: organic 45–65%, code 35–55%; `dossier`: code 50–70%, organic 25–45%) |
| F4 | A hero shot without four depth layers, or whose mid-behind type/halo is not partly covered by the hero |
| F5 | Missing inventory: no sandwich giant type; neither a well-placed lens slice nor a 5–9 flash run; no kinetic type passage (a dossier card counts as one, but **a film is never failed or marked down for having no card**) |
| F6 | A shot that reads as a known film re-skinned (same composition + motif + palette role) |
| F7 | **Fatal broken render:** blank or black glitch frame that is not a designed vacuum or impact, missing texture, clipped title, giant cutout halo, or cropped limb/face. *(Minor polish — e.g. tiny hair-gap grey pixels or a 1–2 frame thin-prop overlap during fast motion — deducts **2–4 points**, NOT an automatic FAIL.)* |
| **F8** | **Face covered / art polluted by decoration.** A lens disc, stripes, dots, tag, text or line on an eye, a pupil or the middle of a face. Or, on a good illustration or clip: flat solid note cards, jagged clip-art clouds or shapes, thick slanted lines or cords across the figure, a dense wall of repeated or cut-off text round it |
| **F9** | **Toy 3D beside refined art.** Flat, unlit, thick-outlined 3D objects, jagged voxel blocks, or a bare wireframe "screensaver" tunnel in a film whose character art is painted or filmed: the quality gap is visible |
| **F10** | **Picture cut against the music.** An empty or near-empty screen while the music is at high drive or in a `drop` / `build` (see the MUSIC line and `checks.empty_screens`); or the picture frozen for seconds through a climax |
| **F11** | **FATHOM re-skin / replayed material.** The shot chain follows the FATHOM demo's order (dial → voxel word → tunnel → hero standing in a sandwich → vacuum → flash run → slant panels / flips → radar card); or the same 3D sculpture, emblem or tunnel is shown twice in the film, re-coloured or not (`story.reused_3d_parts`, `checks.repeats`, and your own eyes on the strips) |
| **F12** | **Stretched past its assets.** Two or more empty-screen vacuums; a film longer than `11 + 4 × clips + 4 × cutouts + 2 × plates` seconds (`ratio_gate.length_ok`); filler passages that exist only to reach a length |
| **F13** | **Cheap periodic beat twitch.** A still or nearly still picture shakes, zoom-pumps or "breathes" in place on beat after beat with no physical impact behind it (look at neighbouring strip frames: same picture, slightly shifted or scaled, again and again; `audit.json → film_checks.beat_twitch`). One or two short shakes on real impacts are fine |
| **F14** | **Paper-doll slide.** One still cutout PNG stands on a plain or simple ground beside type for more than 1.0 s while the figure itself does not move (no hair, cloth, limb motion between strip frames; a slow push or drift on a still does not count as motion). `story_checks.still_cutout_over_0_8s` and `film_checks.low_motion` point at candidates |
| **F15** | **Data card forced on the ending.** The film ends on a polygon window / radar / attribute-bar / table card although nobody asked for a character panel and the mood does not call for one (a 10–25 s action film, a lyrical ending), or the card takes more than 15% of the film, or it is held while the music is still in a drop. `story_checks.ending` shows whether a reason was written |
| **F16** | **Cheap code-drawn combat or physics.** A fight, a blade stroke, a gunshot, rain, a splash, breaking glass or a blast drawn with SVG / CSS / Canvas shapes: a thin straight line for a blade's light, flat paper bullets or props sliding across the frame, hard white or ink triangles as speed lines over footage or painted art, doodle clouds, a static film-strip page, white note cards. Combat motion, blade light, rain bursts and shatter come from footage (TK66, lifted with `matte-video`) or from a Blender render; code only lights, grades, frames and cuts them |
| **F17** | **Zero-art plastic / programmer-geometry sterility.** A concept, showcase, or rhythm PV ≥ 15 s (excluding pure user-requested data dashboards) built with zero custom illustrated/photographic art plates or footage (**> 25% bare geometric primitives `rect/disc/ring/ticks` + text**), a monotonous flat black-plus-neon programmer palette (lacking light×dark tonal polarity), or single-font repetition across the film. **Architectural FAIL:** Round 1 MUST direct the director to dispatch `asset-producer` for an Art-Plate Foundation (6–10 unified plates/cutouts/split cels) rather than tweaking code/camera on an empty canvas |
| **F18** | **Software-manual meta-copy / outdated 2012 C4D extruded-text trap.** Screen hero copy prints production specs or engine internals (`FPS`, `SHUTTER`, `cubic-bezier`, `CYCLES`, `OPTIX`, `HALFTONE LPI`, `LAUNCH r=...`, terminal prompt `> ...`) as main content instead of poetic/story typography; OR uses glossy extruded 3D block text standing on a dark reflective floor with neon light bars as a hero shot |

Confirm every machine flag on the picture before you cite it, and look for the same faults where the machine was silent: it cannot see a striped disc on an eye or a cord across a body. You can.

## Score (100)

| Block | Points | Full marks when |
|---|---|---|
| Layering & depth | 20 | every hero shot shows four layers and parallax between two frames; clips are fused with the film by light, lens and frame, and nothing covers what is beautiful in them |
| Graphic design | 20 | 3+1 palette held (accent < ~5%); giant vs micro type; grid with one diagonal break; a quiet zone per dense frame; no flat fills |
| Media collision | 15 | ≥ 2 looks of the same subject; lens slice or flash run reads clearly and flatters the art; AI art, 3D and type feel like one family (one drawing style, one tone ramp, one level of finish) |
| Rhythm with the music (MUSIC lines + audit.json) | 15 | cuts on beat frames; density and motion rise and fall with the music's drive; the opening matches the intro's weight; an empty screen only in a true vacuum, once; the drop is the densest passage; the card arrives with the outro |
| Motion evidence (from the strips) | 10 | figures really move (hair, cloth, limbs change between strip frames) wherever they are on screen over a second; cuts carry motion blur, a flash or a change of space; nothing frozen, nothing linear-looking, nothing twitching on the beat |
| Asset quality | 10 | cutouts clean on both light and dark grounds, lit and grounded (rim, separation); clips alive and on-model |
| Finish & micro-detail | 10 | layers share one lens (glow on highlights, depth, soft corners) instead of sitting dry on a flat web-page ground; grain/halftone texture, ticks and read-outs, legible micro type, contrast ≥ 0.4 on non-vacuum frames |

Taste overrides arithmetic: a film that is ugly to watch (cluttered faces, cheap objects, mechanical order) cannot score 80, whatever the blocks add up to. Take the points off where the damage is.

PASS = no automatic fail **and** score ≥ 80.

## Cheapness landmines (name them when seen)

- **Animated slides**: paper-doll cutout beside big type on a plain ground; page-turn hard cuts with no blur and no light; a twitch on every beat; a data card bolted on the end.

- **PPT**: flat ground + centred mid-sized text; a "title slide".
- **Sticker**: cutout with no rim, no shadow, no overlap with anything; hero beside the type instead of in front of it.
- **Filter**: one style over the whole clip for seconds (no lens edge, no cut).
- **Screensaver 3D**: bare render pushing forward, default lighting, nothing 2D sharing the frame; a wireframe tunnel; outlined flat toys next to painted art.
- **Vandal**: decoration pasted over a good picture: disc on an eye, cords on a body, note cards, clip-art, text wall.
- **Deaf edit**: empty screen or frozen still on loud music; slow list under a choir; a second vacuum.
- **Re-skin**: FATHOM's chain with new colours; the opening played again later.
- **Padding**: a film longer than its pictures; the same two cutouts everywhere.
- **Uniform noise**: density everywhere, no quiet zone; or HUD thick and centred.
- **Rainbow**: more than 3+1 colours; AI art in full natural colour inside a limited palette.
- **Timid type**: everything 40–80 px; nothing giant, nothing micro.
- **Template**: the same transition three times; every shot the same length.
- **Fog**: low contrast, grey-on-grey, haze over 3D.
- **Dead hold**: two samples of a held shot are pixel-identical.
- **Leaked scaffolding**: the edit's own data on screen (bar, beat, BPM), one label with two different values in a frame, labels sliced by the frame edge, type or a mask that slips over the head it should sit behind.
- **Programmer-geometry sterility (F17)**: flat `#07080C` black + neon green/blue with bare circles/lines and zero illustrated plates or paper tooth; one condensed font repeating two words for half a minute.
- **Software manual / 2012 C4D intro (F18)**: putting `FPS / SHUTTER / cubic-bezier / CYCLES OPTIX / > prompt` in giant type, or glossy extruded 3D English letters parked on a black mirror floor with neon strips.

## Reading the measurement line on a contact cell

**Music line**: `E` loudness 0–1 · `drive` = loudness or drum density, whichever is higher (≥ 0.65 = high energy, printed red with `HIGH`) · section label. A quiet `E` with a high `drive` is a build with a roll: not a vacuum.

`detail` share of edge pixels (designed frames 0.08–0.30) · `flat` share of dead-flat pixels (over 0.8 on a non-vacuum frame = empty) · `empty` share of blank blocks (quiet zone 0.1–0.4 is healthy; 0 = uniform noise; over 0.7 = empty) · `contrast` p95–p05 luma · `pal` share of pixels near the 3+1 palette (designed frames ≥ 0.6; AI art lowers it, which is fine if it stays in family).

## Motion-design judgment checks (add to every review)

- **Thumbnail first-eye hierarchy:** shrink peak frames to ~360 px width; verify the eye lands immediately on the focal mass and title (not four competing corners).
- **Real-speed text reading window:** ensure required titles and numbers hold readable contrast long enough inside a low-speed plateau (`read_window`) before exiting.
- **3-value silhouette separation:** check `<film>/checks/01_value_study.png` (Dark / Mid / Light balance, clear axis, quiet zone, accent discipline).
- **Cut-seam velocity continuity (`gl_engine` films):** read `<film>/checks/metrics/joins.json` — continuous joins should target `speed_ratio` in `0.70–1.35` and `|turn_deg| <= 18°` (intentional drum-impact breaks excepted).
- **Final MP4 audit:** check `<film>/checks/audit/motion_audit.md` — no unexpected frozen runs (≥3 frames), rolling flash rate **≤ 3/s**, exact frame count/fps/audio sync.

## Convergence policy (`MAX_REVIEW_ROUNDS = 3`)

- Review rounds iterate at **draft resolution** (`scale=0.5`) or targeted `--range` clips; export the full `1080p60` / `4K60` master **once** at final delivery.
- Maximum **3 independent review rounds**. After Round 3 (or once score ≥ 80 with zero fatal automatic fails), ship the best cut and place microscopic polish notes into `receipt.md`'s optional refinement list — never spin endlessly on single-pixel hair specks.

## Output

Use the exact report structure in `.claude/agents/visual-qa-critic.md`: VERDICT, SCORE, AUTOMATIC FAILS (F1–F18), PICTURE AGAINST MUSIC, PER ACT, RECTIFICATION CHECKLIST (frame-numbered, each item checkable on the next sheet), INVENTORY, WHAT IS GOOD.
