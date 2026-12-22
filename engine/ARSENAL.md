# Arsenal reference (`import {...} from '@arsenal'`)

Every part is a pure function of props + `useCurrentFrame()`. Colours and fonts come from the film's `Theme` (3+1 palette), so a part re-skins the moment the theme changes. Media inputs are one type everywhere:

```ts
type MediaSource = {kind:'image', src} | {kind:'video', src, startFrom?, playbackRate?} | {kind:'node', node}
img('hero_a.png')   vid('clip_x.mp4', startFromFrames, rate)   matte('clip_x_fg.webm', startFromFrames, rate)   node(<jsx/>)      // src is relative to <film>/public
```
`node` means DOM/React for `SandwichStage`, `Media`, `SlantPanels`, `RadarDossierCard`; it means an R3F scene graph for `ShaderLayer` / `StyleFlashCutter` (rendered off-screen, then styled).

## core/
| Export | Use |
|---|---|
| `Ease.{expoOut,expoIn,expoInOut,quartOut,quartIn,quartInOut,quintOut,circOut,backOut,backIn}` | the only curves allowed |
| `spring(tSeconds,{damping,freq})` | analytic damped spring 0→1 (0.85 = high damping) |
| `prog(frame,start,dur,ease)` / `tween(frame,start,dur,from,to,ease)` | eased progress / value (easing is mandatory) |
| `speedRamp(p,{hit,drift})` | slam in `hit` share of time, then creep: use for every held move |
| `timeRamp(p,punch,sharp)` | slow-fast-slow remap for clip time / camera travel |
| `stagger(frame,i,start,each,dur,ease)`, `stepped(frame,hold)` | per-item delays; on-twos stepping |
| `rng(seed)`, `hash`, `hash2`, `noise1`, `drift1`, `range`, `pick` | all randomness (never `Math.random`) |
| `Theme`, `ThemeProvider`, `useTheme`, `defaultFonts`, `rgba`, `mix`, `hexToRgb` | 3+1 palette + fonts + symbols + lexicon |
| `BeatProvider`, `useBeat()` | `{frame(abs), beat, beatPhase, bar, barPhase, pulse, kick, tick, dropPulse, framesSinceDrop, inVacuum, energy, beatFrame(n), barFrame(n), sheet}` |
| `ratchet(beat, rate, notch)` | anything that turns or travels for a whole shot (rings, reels, conveyors): `rate` per frame on average, but each beat slams and creeps, plus a click of `notch` with overshoot. Replaces `frame * k`, which is linear motion |
| `beatStateAt(sheet,frame)`, `cutsBetween(sheet,f0,f1,every)`, `gridSheet(bpm,fps,frames)` | planning helpers; `every=0.5` = half-beats |
| `Media`, `img`, `vid`, `matte`, `node`, `isMediaSource` | unified media. `matte()` = a clip's moving foreground with alpha (`asset_prep.py matte-video` → `<name>_fg.webm`) |
| `MatteSequence {dir, count, frame, ext, fit}` | the same foreground as numbered stills (`matte-video --seq`), for a machine that cannot decode alpha video |
| `Shake {hits,amp,length,drop,drift,seed,overscan}`, `shakeAt`, `microDrift` | shake for **one or two physical impacts per film** (`hits`, 6 frames each); handheld drift. No per-beat shake: `onBeat` is ignored |
| `ImpactFrames {at,mode,length}` | 1–3 frame hits: `white black invert primary accent rgb duotone negative-card` (`rgb` = misregistered theme inks, `duotone` = the picture crushed to two flat theme inks, `invert` = the negative printed in the theme's inks; all stay in palette) |
| `punch(frame,at,amount)`, `ChromaSplit {amount,px}` | zoom punch for the entrance of a new picture or a physical impact (never every beat on a held picture); plate slip on any DOM: displaced copies in the film's own inks |
| **`SandwichStage`** | the four-layer contract: `back, midBehind, hero, front` (all required, throws if one is missing), `camera{x,y,zoom,rot}`, `depth`, `heroBox{x,y,height,anchor}`, `heroLock` (the hero is the matte of the `back` clip: it fills the frame and moves with the back layer pixel on pixel, while `midBehind` slides between them), `rim`, `rimFrom` ([1,-0.7] = light from the upper right; without it both sides are outlined like a sticker), `separation`, `breathe` (beat pulse on the hero, default 0: leave it), `drift`, `backFilter` |

## shaders/ (GLSL, one master program)
`ShaderLayer {source, style, lens?, scale?, amount?, gain?, gamma?, palette?, view{x,y,zoom,rot}, fit, radial, center, chroma, outside, fill, opacity, seed, sceneCamera}`
- `style`: `none benday ascii blueprint hatch stencil glitch crt pixel film thermal lineart riso silhouette`
- `lens`: `{shape:'ellipse'|'rect', cx,cy,rx,ry, angle?, feather?, ring?, ringColor?, invert?}` or `{shape:'band', pos, width, angle?, ring?}`; omit for full frame. Fractions of the frame, y down. `outside:false` leaves the area outside the lens transparent (stack it over the untouched picture).
- `gain` / `gamma` = exposure of the source before the print. Dark or mid-tone art dies in `benday` and `ascii`; start at `gain={2} gamma={0.8}`. The picture outside a lens keeps its own exposure.
- `view`: +x moves the picture right, +y moves it down; `zoom` about the frame centre.
- Every `ShaderLayer` and `Stage3D` is one WebGL canvas and Chrome keeps only 16 alive. Mount a layer only on the frames that show it (`{f >= a && f < b ? <ShaderLayer/> : null}`) and stay under ~12 at once.
- `fill` lets the style paint an opaque ground where a PNG is transparent; without it the cutout keeps its alpha (use inside `SandwichStage.hero`).
- Each style compiles as its own small program (first use of a style costs a moment, then nothing). Keep it that way: never put a new style's branch behind a runtime uniform only; test on `uStyle` so the constant can prune it.
- `radial` 0..1 zoom blur, `chroma` px plate slip (the "RGB split" move, printed in primary / base so no foreign red or purple appears): drive with `beat.pulse` or an impact envelope.
- `palette` swaps colour roles for this layer (`{ink: base, base: ink}` = negative).
- `StyleLens` = `ShaderLayer` with a required lens. `useImageTexture(src)` gives a texture for 3D parts.

## three3d/ · cinema-grade (inside `<CineStage3D>`, file `cine.tsx`)

Use these whenever 3D shares a film with painted or filmed character art. Physically based materials lit by a studio of light panels, filmic tone curve, bloom on everything brighter than white, real depth of field.

`CineStage3D {camera, background('#030305'), env{key, rim, fill, room, gain}, exposure, bloom{strength, radius, threshold}, dof{focus, aperture, maxblur}, haze, style}`. Opaque by design: it is a shot, or the back of a sandwich; to lay it over a 2D plate give `style={{mixBlendMode:'screen'}}` on a black background. `dof.focus` is the sharp distance from the camera in world units; `aperture` 0.002 soft … 0.006 macro. Emissive colours above 1 bloom: keep type and signs near 1.2, light cores 3–5. One canvas each, like `Stage3D` (mount only on the frames that show it).

| Part | Props |
|---|---|
| **`LightCoreAstrolabe`** | a machined instrument round a core of light: bezel, brushed scale ring with inlaid ticks, three gimbal rings that swing out of the plate, faceted pointers, hub, light shafts. `radius, metal, metal2, dark, core, open(0..1 deploys it in order), spin, needle, scale (radians), coreGain (0 dark, 1 lit, 2+ flare: drive with the beat), rays, rayTurn, ticks, roughness, seed`. Opening O1 in `knowledge/07`. Give `metal` / `core` from the film's palette; re-shape it to the story's relic by changing rings, ticks and pointers in a copy when the default reads as a compass |
| **`GlassGlyphRain`** | slabs of glass, each engraved with one glowing sign of the film's own notation, falling through a deep field. `symbols[], count, area[w,h,depth], fall (wraps), tumble, burst(0..1 throws them out past the camera), origin, size, tint, glow, glowGain, font, weight, seed`. Needs `dof`: two slabs sharp, the rest discs of light. Opening O3; far out of focus it is also a foreground layer over a clip |
| **`MirrorLightTunnel`** | polished metal panels with seams of light, flown through toward a bright end; the panels mirror the seams. `sides, rings, spacing, radius, travel (wraps), twist, roll, metal, lights[], lightGain, core, coreGain, roughness`. Camera near z = 0 looking down -Z; use `haze` 0.03. A transition or a dive, shown once |

Gallery: `node engine/kvs.mjs frames engine/gallery Cine 50,95,150 <out dir>`.

## three3d/ · flat print look (inside `<Stage3D camera={{position, lookAt, fov, roll, ortho}} background lights shadows>`)

For dossier-track films whose whole design is flat print. **Of `StarDial`, `VoxelWord` and `PolygonTunnel` a film uses at most one, often none**; they are not a default opening trio, and none is shown twice. Beside refined character art they read as toys (review fail F9): use the cinema-grade parts. `VoxelWord` never carries cords, straps or pasted decoration.

| Part | Props |
|---|---|
| **`StarDial`** | a drawn instrument: orders of folded two-tone points stacked over a printed dial, round a raised hub with a lamp (compass rose, badge star, clock). `orders[{n, turn, len, wid, shoulder, crease, z, light, dark, open, fold}]` longest first, `dial{r, color, turn, scale, numerals}, hub{r, h, color}, lamp, letters[], spin(deg), ink, accent, shade, paper, line, keyLight`. `compassOrders({paper, primary, ink}, open[4], len)` = 4 + 4 + 8 + 16 points; give each order its own beat with `Ease.backOut` and the points double on every beat, swinging out from under the last order. `lampPulse(f, hits)`. Use `<Stage3D shadows lights={false}>`. Reference use: `demos/fathom/src/acts/Act1.tsx` (wide + macro) |
| **`VaneArray`** | a drawn body for turbines, apertures, crowns: rings of folded, straight-edged vanes with ink contours, flat cel tones, hard cast shadows and engraved linework. `colors[] (one per ring, core → rim), ink, accent, shade, rings, vanes, pattern[] (length rhythm), radius, core, length, overlap, shoulder, open, spin, counter, pitch, curl, crease, lift, line, lamp`. Use `<Stage3D shadows lights={false}>`; it brings its own lights. Many vanes of similar length read as a flower: when the thing must be an instrument, use `StarDial` |
| `ParametricSculpture` | `form: bloom|knot|gyro|helix|shell`, `count, open(0..1), spin, twist, colors[], blade[w,l,t], radius, rings, flat, shape: bar|fin, curl, crease, colorMode: random|layer, jitter(0 ordered..1 wild), finish: matte|satin` |
| `SymbolVoxelCloud` | `text, font (family only), weight, cols, size, depth, assemble(0..1), explode(0..1), spread, colors[]` (any installed font: CJK, formulas) |
| `VoxelWord` (in a film: `demos/fathom/src/acts/act1/VoxelWord.tsx`, copy it) | a title that must carry the frame: every cell is a pillar (`body` = 12–15 cells tall) with a stepped relief on top, hard shadows, ink hull, one accent contour line running through the whole word; `raise={{r, soft}}` is a wave front that shoots the pillars up, `relief={{tide, ripples}}` moves the line on the beat and sends a ring through the letters. Stand the camera 15–35° off its axis, on a new station every beat, or the height does not show. Keep `rise` ≤ 0.8 and `terrace` ≥ 1.4, give Latin capitals ~25 cells each and only light tints, or thin strokes fill up. Use it instead of `SymbolVoxelCloud` for names and headlines; plain white cubes look unfinished |
| `PolygonTunnel` | `sides, rings, spacing, radius, thickness, travel, twist, roll, colors[], fade, mirror, clear, position` (`clear` = length at the near end kept free, so no beam crosses a word standing in the tunnel; animate it to 0 for the dive) |
| `VoronoiShatter` | `progress(0 intact → 1 gone), cells, map (texture) | colors[], impact[x,y], height, force` |
| `IsoCubeFlip` | `progress, cols, rows, size, faces[top,left,right], direction, turns, wave` (use `camera.ortho`) |
| `FormulaField` (DOM, not inside Stage3D) | `symbols[], count, travel, focus, aperture, pan[x,y], depth[near,far], spread, size (glyph px at the focus distance), color, accent, font, rotation`. It flies forward and its glyphs may overlap; for a field that rises or must stay off the type use `Rise` (last table) |

Sculpture rule: random colours + random sizes + flat light = a pom-pom, and spiralled soft petals = a stock dahlia. What fixes it is design, not polish: a hierarchy of lengths (first order clearly longer than the second; equal lengths always read as petals), straight edges, an ink contour, one hard key light with real shadows, a visible base it turns on, a motif from the film's own discipline. Use `StarDial`; let every beat open one more order so the mechanism explains itself. `ParametricSculpture` is for looser filler bodies (if it must carry a frame: `shape="fin" colorMode="layer" jitter≈0.1 finish="satin"`, lit by hand).

3D look rule: 3D matches the art beside it. In a flat print film: palette colours, flat or two-step shading, no fog haze, never shown bare (a ground plate, type or HUD always shares the frame). Beside painted or filmed art: cinema-grade parts, with type kept in the margins. Either way a set piece is shown once and never to fill time.

## motion-ui/
| Part | Props |
|---|---|
| `SandwichText` | `text, start, size(frac of height), x, y, mode: solid|outline|split, color, tracking, driftTracking, hold, rotate, blur, font` |
| `KineticLine` | `text, start, each, size(px), by: char|word, font, weight, color, tracking` |
| `ImpactTitle` | `lines[], flips[], start, sub, kicker, colors[ground,ink], accent, skew, size` |
| `TickerBand` | `text, y, height, speed, rotate, bg, color, reverse, lurch` |
| `Letterbox` | `open(0..1), ratio=2.35, color` (`beatBreath` pumps the bars on every beat: default 0, leave it) |
| **`CinemaOptics`** | one lens over everything inside it: `bloom, bloomRadius, threshold` (glow of what is brighter than the threshold), `halation, halationColor` (red-orange bleed round highlights), `flare, flareColor, flareLength, flareThreshold` (horizontal anamorphic streak through the hottest points), `vignette`. Amounts 0..1, animatable (swell `flare` for 3 frames on a blade flash). Wrap a shot or the whole film; content must cover the frame. Colours from the palette; keep `threshold` high enough that skin and paper stay clean |
| **`WhipCut`** | `from, to, at, span(3–5), dir: left|right|up|down|in|out, strength, copies, ease`: around frame `at` both shots travel as one strip under a directional motion blur as long as the speed; `in`/`out` push through with a zoom blur (the shot is drawn `copies` times for those frames: keep WebGL out or lower it). Outside the span only one shot is mounted |
| `SlantPanels` | `panels[{source, pan, zoom, position, tint}], start, slant, gutter, gutterColor, each, weights` (one entrance, fixed widths; to re-cut or roll panels on the beat copy `act3/slant.ts` + `ShotPanels.tsx`, last table) |
| `Grain`, `Bokeh`, `SpeedLines {mode: streak|ink}`, `GroundPlate {mode: grid|dots|lines|plain}` | finishing / never-flat grounds. `SpeedLines` draws soft light streaks by default; `mode="ink"` (hard wedges) only in an all-print passage with no figure art (fail F16 otherwise) |
| `Halo` | `size, cx, cy, rings, text (null = no text, e.g. when letters stand in front of it), color, accent, start, tilt, spin, fill, ticks` |
| `TacticalHUD` | `color, accent, start, margin, labels[], reticle[x,y], reticleSize, rulerShift, title, dense, plate, values[], note` (`plate` = ground colour behind the read-outs; set it whenever type, beams or drifting glyphs pass below). `note` = the story's own bottom-right line; nothing is printed without it. In a real film always pass `values[]` (one per label): the default numbers are filler. Never put a reticle on a face |
| `Barcode`, `Chip`, `fitSize(text, family, size, maxWidth, weight, tracking)` | micro furniture; font size that keeps a title inside its column |
| **`RadarDossierCard`** | `hero(MediaSource), title, subtitle, kicker, code, stats[{label,value}], facts[[k,v]], tags[], bleedWord, cjk, sides, start, flips[], heroScale, heroOffset, heroBehind`. Columns: left rail / window / right rail on plates / bleed word; the title is fitted to its rail. It is a stock layout: for a hero card design your own sheet, see `act4/Dossier.tsx` |
| `StyleFlashCutter` (a shader on a flat ground; dossier-track texture passes only, not for a character's flash run) | `source, cuts[{style, source?, palette?, label?, zoom?, x?, y?, rot?, scale?, ground?}], cutFrames[], fit, showLabels, fill` |
| **`PosterFlashRun`** (file `PosterFlash.tsx`) | `arts[{hero, scene?, focus{x,y}}], cutFrames[], order?: PosterName[], copy{title, cjk, sub, code, lines[]}, copies?[], inks?[], seed`. `inks[i]` = palette overrides for cut i: several sheets flood their ground with the accent, so let one do it and hand the others `{accent: <a quiet ink>}`. **The default flash run.** Each cut is a finished poster in the film's 3+1 palette with its own ground, colour layers, type and furniture, and a readable face: `magazine_collage`, `blueprint_plate`, `film_contact`, `halftone_marquee`, `tactical_hud_nv`, `pixel_rpg_boss`, `editorial_poster`, `prism_fragment`. `hero` = a cutout PNG, `scene` = a full-frame still (a clip's frame), `focus` = where the face is inside the cutout (fractions). `arts` alternate per cut: give two poses. `PosterFlash {name, t, ...art, copy}` shows one poster. Proof: `demos/poster-flash-test` |

## Parts in the FATHOM demo worth copying
They are film code, not exports: copy the file into your act folder and restyle it. When a second film needs one, move it into `engine/src/arsenal/` and delete its row here.

| Part (`demos/fathom/src/acts/…`) | What it gives you |
|---|---|
| `act3/fx.tsx` `LitHero` | a hero cutout relit by its own lamp (accent printed as a halftone second plate), thin rim on the key side, hoses and ribbons that sway, small 2.5D swing |
| `act3/fx.tsx` `ClipFx` | a TK66 clip in the film's inks; `mode="key"` returns only its bright bodies with alpha, so giant type can stand **between** the layers of a clip; `mode="ascii" local` keeps a small face readable |
| `act3/kit.tsx` `aim`, `land` / `act2/track.ts` | put a landmark of the picture on a chosen point of the frame, and find it again: tags, lenses and camera stay on moving footage |
| `act3/kit.tsx` `Big`, `BigClip`, `widthAt` | a word fitted to a rectangle to the pixel by its ink bounds; the same word as a clip shape |
| `act3/kit.tsx` `dotPath`, `rays`, `SheetEdge`, `Reg`, `InkBar`, `Callout` | print furniture that makes a run of posters one family |
| `act3/slant.ts` | slanted reel: shot A rolls out column by column while shot B rolls in, fastest exactly on the cut |
| `act2/Field.tsx` `Rise`, `Negative` | depth-of-field glyphs in lanes that never touch each other or the type; one layout that prints positive and negative |
| `act2/Plunge.tsx` | one clip as five strips, five prints, five moments of the same fall, then re-cut on the beat |
| `act1/Chart.tsx` | chart furniture: tinted depth chart with one coast, isobath lines, soundings, depth tape, tide table, sonar pings, neat-line |
| `Act1.tsx` `stations`, `Plate` | a camera that takes a new station on every beat (slam, then creeps toward the next); ruled title blocks for read-outs that stand on a busy picture |
| `act1/Shaft.tsx` | numbers painted on the rings of a `PolygonTunnel`, sound rings in a 3D plane: notation that turns with the camera |
| `act4/Dossier.tsx` | an end card designed as a printed data sheet that assembles from the title |

## Rendered set pieces (Blender 5.3, outside the engine)

Not React parts: MP4s (or alpha frames) rendered headless by `tools/blender_render.py` into `<film>/public/`, then used as `vid('<name>.mp4')`. Path-traced on the GPU with depth of field, motion blur, haze, bloom and dispersion. Usage, options and timing: `knowledge/04` §C.

| Scene (`tools/blender_scenes/`) | Arguments beyond the palette |
|---|---|
| `metallic_astrolabe` | `--symbols`, `--seconds`, `--seed` |
| `glass_shard_swarm` | `--symbols`, `--seconds`, `--seed` |
| `prism_shatter_tunnel` | `--mode tunnel` \| `--mode shatter --image <still>`; `--core 0.2–1` dims the light core |

Prefer these to the R3F `cine.tsx` parts when the set piece only has to play (no frame-by-frame link to the composition): they look a class better. The R3F parts stay for pieces that must pass behind a matte or follow the cut live.

## Patterns

```tsx
// Type behind a figure that is really moving (no paper doll). One clip, cut once by the tool:
//   uv run --project tools python tools/asset_prep.py matte-video raw/clip_x.mp4 public/x --start 0.6 --dur 2.8 --bg
<CinemaOptics flareColor={P.primary} halationColor={P.accent}>
  <SandwichStage
    back={vid('x_bg.mp4')} hero={matte('x_fg.webm')} heroLock
    midBehind={<SandwichText text="刹那" size={0.62} />}
    front={<Bokeh />}
    camera={{x: speedRamp(f / 80) * 60, zoom: 1 + speedRamp(f / 80) * 0.06}}
  />
</CinemaOptics>
```

```tsx
// beat-locked cuts for a flash run (local frames inside an act that starts at ACT.from)
const beat = useBeat();
const cuts = cutsBetween(beat.sheet, ACT.from + 0, ACT.from + 60, 0.5).map((f) => f - ACT.from);

// A clip fused with the film: graded, breathing bars, a restrained lens slice off the face, out-of-focus foreground
<AbsoluteFill>
  <Media source={vid('clip_x.mp4')} />
  {/* the slice stays on the hand / prop in the lower third: never on an eye or the middle of a face */}
  <ShaderLayer source={vid('clip_x.mp4')} style="hatch" outside={false}
     lens={{shape:'band', pos: 0.78 + speedRamp(f/90)*0.1, width: 0.12, angle: 0.2, ring:3}} />
  <Bokeh />
  <Letterbox open={prog(f,0,18,Ease.expoOut)} />
</AbsoluteFill>
```
A film registers one composition per act (`Act1`, `Act2`, ...) besides `Film`, so each act renders alone:
`node engine/kvs.mjs frames demos/<film> Act2 10,45,80 demos/<film>/audit/act2` (project root).
