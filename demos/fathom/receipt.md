# FATHOM · 测深者 — 制片团队分工回执 (Production Team Division-of-Labour Receipt)

Final film: `demos/fathom/out/FATHOM_final_1080p.mp4` · 1920×1080 · 30 fps · 33.0 s · 2026-12-14
Status: passed the independent review, **88/100**. The music is a temp track.

## 1. Who did what

| Role | Instances | Produced | Rounds |
|---|---|---|---|
| **Chief director** (main agent) | 1 | Interview and 3 proposals (answered as the client's stand-in, because this is the baseline demo; see `interview.md`). Locked `director-bible.json`, `theme.ts`, `beats.json`, `storyboard.json`. `Film.tsx` assembly, sampling, export. Act 1 rebuilt: the pom-pom became an engraved compass rose (`StarDial`), the title a standing model of seabed pillars. Second versions of both heroes, the plate and two clips (twice the resolution, one palette, one face). All fixes after the reviews | 8 full drafts: first assembly, then r0–r6 |
| **asset-producer** | 1 | 2 hero cutouts in different poses, 1 trench plate, 2 first frames, 4 TK66 clips, conformed to 1080p30 | 1 |
| **act-builder #1** | 1 | Act 1 · SOUNDING, first version (`acts/Act1.tsx`, `acts/act1/`) | 1, then rebuilt by the director |
| **act-builder #2** | 1 | Act 2 · DESCENT (`acts/Act2.tsx`, `acts/act2/`) | 1, in parallel with #3 |
| **act-builder #3** | 1 | Act 3 · CONTACT and Act 4 · DOSSIER (`acts/Act3.tsx`, `acts/Act4.tsx`, `acts/act3/`, `acts/act4/`) | 1, plus a clearer second pass on the eight-poster run |
| **visual-qa-critic** | 3 | Independent read-only reviews | no verdict (cut off by the quota) → FAIL 80 → **PASS 88** |

## 2. What is AI art and what is code

| | Share of running time | What |
|---|---|---|
| TK66 organic motion | 30.7 % (gate 25–45 %) | head-first descent, the eye behind the visor, jellyfish bloom, trench glide |
| Code-native, sandwich, shader | 69.3 % (gate 50–70 %) | 3D compass and seabed title, strips, 8 print styles, giant type, read-outs, transitions, data card |

Ratio gate: **PASS** both ways. Hero cutouts: 2 poses. No clip runs without at least two code enhancements.

## 3. Routing and credits

| Item | Channel | Result |
|---|---|---|
| `hero_a`, `plate_trench`, `hero_b`, `frame_descent` | A · codex image | 4 of 4 at the first attempt, no failover |
| `frame_visor` | none (crop of `hero_b`) | 0 |
| — | B · image API | balance 0.0, not called |
| `clip_descent` 4 s · `clip_visor` 4 s · `clip_trench` 4 s · `clip_bloom` 5 s | TK66 · MiniMax H3 1080p | 4 tasks (622490, 622486, 622457, 622466), each submitted once. **0.7854 credits expected** from the live price at order time; the platform does not return the amount actually charged |

Nothing was generated or resubmitted in the finishing sessions. The clips were cut from the originals already on the PC, and the second versions were rebuilt there from the same originals.

| Clip in the film | Taken from the original | Length | File |
|---|---|---|---|
| `clip_descent.mp4` | 0.10–2.10 s | 2.00 s | 3840×2160, version 2: the face of `hero_b` in the helmet |
| `clip_visor.mp4` | 1.70–3.35 s | 1.60 s | 3840×2160, version 2: no interpolation, so no seam between the eyes |
| `clip_bloom.mp4` | 1.20–4.20 s | 3.00 s | 1920×1080 |
| `clip_trench.mp4` | 1.30–4.39 s | 3.07 s | 1920×1080 |

First versions are kept in `raw/_v1_public/`, the untouched originals in `raw/`.

Music: procedural temp track (`tools/bgm_synth.py`, 120 BPM, 66 beats). No licensed music is used.

## 4. Review history

| Round | Draft | Verdict | Score | What came of it |
|---|---|---|---|---|
| 1 | r2 | none | – | The reviewer was cut off by the 5-hour quota before it returned a verdict. Not counted |
| 2 | r3 | **FAIL** | 80 | Automatic fail: pale halo round the diver in the title shot. 13 items, all fixed. Report: `audit/review_r3_FAIL.md` |
| 3 | r6 | **PASS** | 88 | No automatic fail. 13 of 13 earlier items confirmed resolved, 8 small ones open (section 6). Report: `audit/review_r6_PASS.md` |

| Block | Max | Round 2 | Round 3 |
|---|---|---|---|
| Layering and depth | 20 | 17 | 18 |
| Graphic design | 20 | 16 | 17 |
| Media collision | 15 | 13 | 14 |
| Rhythm | 15 | 13 | 14 |
| Motion | 10 | 8 | 9 |
| Assets | 10 | 5 | 8 |
| Finish | 10 | 8 | 8 |
| **Total** | **100** | **80** | **88** |

## 5. Render facts

- The final file is byte for byte draft r6, the one the reviewer passed (SHA-256 starts `8D387D6C8330FFDD`).
- H.264 High, yuv420p, bt709, 1920×1080, 30 fps, 990 frames, 33.0 s, 23.4 Mbit/s, 97.8 MB. Sound: AAC stereo, 48 kHz, 317 kbit/s.
- Loudness −14.1 LUFS, true peak −1.1 dBFS. Decodes without errors.
- 51 hard cuts; longest look 2.5 s (the end card, from f915); share of still frames 5.7 %.
- Rendered on the PC with Remotion 4.0.549 in 81 s: `node engine/kvs.mjs render demos/fathom Film <out.mp4>`.
- The first attempt at r6 stopped at frame 406 because drive C: was full of temporary folders left by the render tool. The tool now works on the project's drive and cleans up after itself.

## 6. Open points (the reviewer's list; none blocks the PASS)

1. f244–f254: two digits of the depth counter cross the lower edge of the helmet glass.
2. Act 2: her face in the falling clip is one still drawing that moves with the helmet; it does not blink or turn.
3. f781–f786, f834–f838: the jellyfish clip does not quite fill its slanted panel while the panels move.
4. f243: the body is motion-blurred, the helmet is not.
5. f690–f764: the figures of 10 994 fade in a smooth gradient; everywhere else the film uses halftone.
6. Act 1: the longitude labels along the top are cut by the frame edge while the camera shakes; at f188 a read-out box touches the tip of 深.
7. f405–f406: the first drawing of the closed eyes is doubled.
8. Read-outs: DEPTH and SONAR show two values at once in shot 1B, REC is hard to read on its tag, and a corner prints the edit's own bar and beat.
