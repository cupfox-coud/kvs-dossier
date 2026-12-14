# Arsenal reference (`import {...} from '@arsenal'`)

Every part is a pure function of props + `useCurrentFrame()`. Colours and fonts come from the film's `Theme` (3+1 palette), so a part re-skins the moment the theme changes. Media inputs are one type everywhere:

```ts
type MediaSource = {kind:'image', src} | {kind:'video', src, startFrom?, playbackRate?} | {kind:'node', node}
img('hero_a.png')   vid('clip_x.mp4', startFromFrames, rate)   node(<jsx/>)      // src is relative to <film>/public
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
| `Media`, `img`, `vid`, `node`, `isMediaSource` | unified media |
| `Shake {hits,amp,onBeat,drift,seed,overscan}`, `shakeAt`, `microDrift` | camera shake on hits / beats; handheld drift |
| `ImpactFrames {at,mode,length}` | 1–3 frame hits: `white black invert primary accent rgb duotone negative-card` (`rgb` = misregistered theme inks, `duotone` = the picture crushed to two flat theme inks, `invert` = the negative printed in the theme's inks; all stay in palette) |
| `punch(frame,at,amount)`, `ChromaSplit {amount,px}` | zoom punch value; plate slip on any DOM: displaced copies in the film's own inks |
| **`SandwichStage`** | the four-layer contract: `back, midBehind, hero, front` (all required, throws if one is missing), `camera{x,y,zoom,rot}`, `depth`, `heroBox{x,y,height,anchor}`, `rim`, `rimFrom` ([1,-0.7] = light from the upper right; without it both sides are outlined like a sticker), `separation`, `breathe`, `drift`, `backFilter` |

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

## three3d/ (inside `<Stage3D camera={{position, lookAt, fov, roll, ortho}} background lights shadows>`)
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

3D look rule: 3D obeys the 2D design. Palette colours, flat or two-step shading, no fog haze, never shown bare (a ground plate, type or HUD always shares the frame).

## motion-ui/
| Part | Props |
|---|---|
| `SandwichText` | `text, start, size(frac of height), x, y, mode: solid|outline|split, color, tracking, driftTracking, hold, rotate, blur, font` |
| `KineticLine` | `text, start, each, size(px), by: char|word, font, weight, color, tracking` |
| `ImpactTitle` | `lines[], flips[], start, sub, kicker, colors[ground,ink], accent, skew, size` |
| `TickerBand` | `text, y, height, speed, rotate, bg, color, reverse, lurch` |
| `Letterbox` | `open(0..1), ratio=2.35, color, beatBreath` |
| `SlantPanels` | `panels[{source, pan, zoom, position, tint}], start, slant, gutter, gutterColor, each, weights` (one entrance, fixed widths; to re-cut or roll panels on the beat copy `act3/slant.ts` + `ShotPanels.tsx`, last table) |
| `Grain`, `Bokeh`, `SpeedLines`, `GroundPlate {mode: grid|dots|lines|plain}` | finishing / never-flat grounds |
| `Halo` | `size, cx, cy, rings, text (null = no text, e.g. when letters stand in front of it), color, accent, start, tilt, spin, fill, ticks` |
| `TacticalHUD` | `color, accent, start, margin, labels[], reticle[x,y], reticleSize, rulerShift, title, dense, plate, values[], note` (`plate` = ground colour behind the read-outs; set it whenever type, beams or drifting glyphs pass below). In a real film always pass `note` and `values[]` (one per label): the defaults print the edit's own BAR / BEAT / BPM and filler numbers |
| `Barcode`, `Chip`, `fitSize(text, family, size, maxWidth, weight, tracking)` | micro furniture; font size that keeps a title inside its column |
| **`RadarDossierCard`** | `hero(MediaSource), title, subtitle, kicker, code, stats[{label,value}], facts[[k,v]], tags[], bleedWord, cjk, sides, start, flips[], heroScale, heroOffset, heroBehind`. Columns: left rail / window / right rail on plates / bleed word; the title is fitted to its rail. It is a stock layout: for a hero card design your own sheet, see `act4/Dossier.tsx` |
| **`StyleFlashCutter`** | `source, cuts[{style, source?, palette?, label?, zoom?, x?, y?, rot?, scale?, ground?}], cutFrames[], fit, showLabels, fill` |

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

## Patterns

```tsx
// beat-locked cuts for a flash run (local frames inside an act that starts at ACT.from)
const beat = useBeat();
const cuts = cutsBetween(beat.sheet, ACT.from + 0, ACT.from + 60, 0.5).map((f) => f - ACT.from);

// TK66 clip with two code enhancements (lens + depth field) and letterbox breathing
<AbsoluteFill>
  <Media source={vid('clip_x.mp4')} />
  <ShaderLayer source={vid('clip_x.mp4')} style="hatch" outside={false}
     lens={{shape:'ellipse', cx: 0.3 + speedRamp(f/90)*0.4, cy:0.5, rx:0.18, ry:0.3, ring:4}} />
  <FormulaField travel={f*0.06} focus={8} depth={[1,5]} count={12} />
  <Letterbox open={prog(f,0,18,Ease.expoOut)} />
</AbsoluteFill>
```
A film registers one composition per act (`Act1`, `Act2`, ...) besides `Film`, so each act renders alone:
`node engine/kvs.mjs frames demos/<film> Act2 10,45,80 demos/<film>/audit/act2` (project root).
