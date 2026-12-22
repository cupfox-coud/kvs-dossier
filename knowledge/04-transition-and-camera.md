# 04 · Transitions and camera

A transition here is a *mechanism*: the outgoing picture is physically replaced by something (shards, cubes, a lens, a tunnel, a silhouette). Cross-dissolves and fades are not in the vocabulary. Each entry lists what it is, what drives it, the arsenal part, the parameters worth turning, and when it fails.

Timing rule for all of them: the mechanism's **peak** (maximum coverage / speed) sits on the beat; it starts 4–10 frames before and resolves within 6–12 frames after. Progress curves are `expoIn` for leaving, `expoOut` for arriving, `expoInOut` for wipes.

## A. Transitions (24)

| # | Name | Mechanism | Part | Key parameters | Fails when |
|---|---|---|---|---|---|
| 1 | Local style lens wipe | A lens grows until the styled picture is the whole frame, then the style is the next shot | `ShaderLayer` lens rx/ry → 1 | shape, ring, style | lens grows linearly |
| 2 | Scan-band wipe | A slanted band sweeps; behind it the next shot | `ShaderLayer` `band` + mask | angle 0.2–0.5 rad, width 0.15–0.35 | band is horizontal and slow (reads as a loading bar) |
| 3 | 3D symbol voxel cloud | The picture bursts into voxels that re-form as a word/symbol (or the reverse) | `SymbolVoxelCloud` assemble/explode | cols 60–120, spread, depth | too few voxels (blocky) |
| 4 | Kaleidoscope fold | The frame is mirrored into N wedges that rotate and collapse to the centre | `PolygonTunnel` mirror rings + `ShaderLayer` view.rot | N 6–12, roll speed | held longer than 1 beat |
| 5 | Voronoi shattered mirror | The frame breaks into shards flying past the camera; next shot is behind | `VoronoiShatter` (texture = outgoing frame or flat colours) | cells 40–120, impact point, force | shards all the same size / speed |
| 6 | Isometric cube page flip | A wall of cubes turns in a wave and re-tiles into the next ground colour | `IsoCubeFlip` | cols/rows 24–40, wave 0.25–0.5, direction | wave covers the frame evenly (no front) |
| 7 | Infinite polygon tunnel | Camera dives into a tunnel of N-gon rings; exit is white/primary = next shot | `PolygonTunnel` travel + impact frame | sides 3–12, twist, spacing | constant speed |
| 8 | Silhouette inversion | The subject becomes a flat silhouette; the silhouette's fill becomes the next shot's ground | `ShaderLayer` `silhouette` + palette swap | which role fills | silhouette has no readable outline |
| 9 | Impact-frame cut | 1–2 frames white/inverted on the beat between two shots | `ImpactFrames` | mode, length 1–2 | used on every cut |
| 10 | Whip pan | Outgoing shot smears sideways (radial/zoom blur + translate), incoming arrives from the same direction | `ShaderLayer` radial + view.x on `expoIn`/`expoOut` | direction, blur 0.4–0.9 | directions don't match |
| 11 | Zoom-through | Punch zoom into a dark or bright detail until it fills the frame; that tone is the next ground | view.zoom on `expoIn` + `radial` | target point | target isn't a flat tone |
| 12 | Letterbox guillotine | 2.35 bars slam shut to full black on the beat, open on the next shot | `Letterbox` open → beyond 1 | close 4–6 frames | bars ease slowly |
| 13 | Slanted panel slam | Panels of the next shots slam in from alternating sides | `SlantPanels` | slant 8–16°, stagger 2–4 f | all from one side |
| 14 | Positive/negative flip | Same layout, ground and ink swap on the beat; on the third flip the content changes | `ImpactTitle`, `RadarDossierCard` flips | flip frames | swap without a hard cut |
| 15 | Ticker band wipe | A rotated text band crosses and carries the cut under it | `TickerBand` + mask | rotate −4…−12°, height | band too thin to hide the cut |
| 16 | Glitch tear | 3–6 frames of block displacement and channel split bridging two shots | `ShaderLayer` `glitch` amount 0→1→0 | scale, amount | longer than 8 frames |
| 17 | Halo iris | A ring scale (astrolabe) contracts to a point / expands from one, clipping the picture | `Halo` + circular mask | ring count, tilt | perfectly centred every time |
| 18 | Formula-field fly-through | Foreground symbols rush the camera until one blurred glyph fills the frame | `FormulaField` travel on `expoIn`, focus far | aperture, count | glyphs too small to cover |
| 19 | Sculpture bloom | A parametric sculpture opens to fill the frame; its largest blade colour is the next ground | `ParametricSculpture` open + camera push | form, count, blade | camera static |
| 20 | Speed-streak burst | Soft radial streaks of light fade in from the subject outwards, 4–8 frames, screened over the picture | `SpeedLines` (default `mode="streak"`) | count, inner radius | held (becomes a background); hard ink wedges over footage or painted art (`mode="ink"`, fail F16) |
| 21 | Match cut on shape | A circle/ring/line in shot A is the same shape at the same place in shot B | layout discipline | — | shapes only roughly align |
| 22 | Depth swap | The Z-Mid-Behind giant type scales up through the hero and becomes the next shot's ground | `SandwichText` size on `expoIn` | — | type colour ≠ next ground |

| 23 | Prism shatter (rendered) | The outgoing picture is printed on a sheet of glass prisms that cracks from an impact point and flies apart, light behind | `tools/blender_render.py prism_shatter_tunnel --mode shatter --image <frame.jpg>` → MP4, played over the cut | impact point, seconds | drawing the break with clip-paths over a moving shot |
| 24 | Mirror tunnel dive (rendered) | A flight through mirror panels with seams of light into a bright core, motion-blurred; the white-out is the cut | `tools/blender_render.py prism_shatter_tunnel --mode tunnel` → MP4 | seconds, seed | replaying it later in the film |

Chain rule for the drop: use three *different families* in a row (e.g. impact cut → shatter → cube flip). The same transition twice in a film is a motif; three times is a template.

## B. Camera moves

All camera values are plain numbers computed from the frame. In DOM shots the camera is the `camera` prop of `SandwichStage` (px offsets; layers move by depth). In 3D it is `Stage3D camera`.

| Move | Recipe | Parameters |
|---|---|---|
| Slam-and-drift push | `zoom = 1 + speedRamp(f/dur) × 0.06–0.14` | hit 0.15–0.25, drift 0.1–0.3 |
| Parallax truck | `x = lerp(−a, a, speedRamp(f/dur))`; layer depths 0.3 / 0.6 / 1 / 1.9 | a = 40–140 px |
| Dolly-separation | zoom grows faster on near layers (built into `SandwichStage`) | zoom 1.04–1.12 |
| Orbit (3D) | camera on a circle, angle on `quartInOut` | 20–90° per bar |
| Stations (3D) | a new yaw, pitch, distance and roll on every beat: slam there in ~12 f, then creep 15% toward the next one | 10–30° and 10–25% of distance per beat; aim a little toward the near end so the object stays centred |
| Dive | 3D camera z on `expoInOut` through tunnel / field | pairs with FOV 40→70 |
| Dutch settle | roll from 6–10° to 0 on `spring` | damping 0.8–0.9 |
| Whip / push cut | `WhipCut {at, span 3–5, dir}`: both shots travel as one strip under a directional blur; `dir="in"/"out"` pushes through with a zoom blur | `at` on a beat; direction follows the action |
| ~~Beat kick~~ | removed: no shake, pump or breathing on every beat (`01` §5, fail F13) | — |
| Hit shake | `Shake hits` 20–30 px, 4–6 frames | one or two physical impacts per film, nothing else |
| Micro-drift | `microDrift` 4–10 px, period 90–120 f | always on, except the vacuum |
| Rack focus | blur the back layer down / mid layer up over 8–12 f (`backFilter`, `SandwichText blur`) | 0–8 px |
| Clip time-ramp | `playbackRate` or `startFrom` driven through `timeRamp` so the clip's fastest motion lands on the beat | punch 0.4–0.6 |

**Do / don't**

| Do | Don't |
|---|---|
| Let different depths move at different speeds in every hero shot | Scale one flattened picture ("Ken Burns") |
| Start a move before the cut and continue it after (the cut hides inside the motion) | Start every shot from rest |
| Keep a slow drift on held frames | Freeze, or wiggle visibly |
| Put 3D under or inside 2D design (plates, type, HUD share the frame) | Show a bare 3D render pushing forward |
| Match 3D to the art beside it. Beside flat print design: ink contour, flat tones, one hard key light (`StarDial`; at most one flat part per film). Beside painted or filmed character art: cinema-grade (`CineStage3D`: PBR metal, light core, depth of field, bloom) | Put a flat outlined 3D toy, a jagged voxel word or a wire tunnel next to refined character art: the quality gap reads at once |
| Keep beams, rings and shards behind a word for as long as it must be read; let them rush past in front once the camera dives (`PolygonTunnel clear`) | Let a moving bar cross a name during its hold |
| Give a 3D word a body (pillars 12–15 cells tall) and stand the camera off its axis, so walls and height show | A flat word seen head on: it is a texture, whatever its shading; or tall relief steps on thin strokes, which break the letter apart |
| Open a transition wall 5–10 f before the beat, round the next subject, on a frozen first frame of the next shot | Start opening on the beat: the first frames of the new shot are lost behind the wall |
| Give a held shot something that *happens* on each beat inside the object (a ring clicks, a contour line moves to the next level, a ripple crosses the letters) | Rely on camera drift alone for more than a beat or two: the hold looks frozen on a contact sheet |

## C. Rendered set pieces (Blender 5.3, headless)

A hard-surface or optical set piece that has to look expensive is rendered, not drawn: path-traced on the GPU (Cycles, OptiX), with depth of field, motion blur, volumetric haze, bloom and lens dispersion baked in. One command, the film's own palette and symbols, an MP4 in the film's `public/` folder:

```
uv run --project tools python tools/blender_render.py metallic_astrolabe --out <film>/public/astrolabe --base <hex> --ink <hex> --primary <hex> --accent <hex> --seconds 3 --symbols "A,B,C"
uv run --project tools python tools/blender_render.py glass_shard_swarm  --out <film>/public/shards  ... --symbols "..."
uv run --project tools python tools/blender_render.py prism_shatter_tunnel --mode tunnel|shatter [--image <still>] --out <film>/public/tunnel ...
```

| Scene | What it is | Good for |
|---|---|---|
| `metallic_astrolabe` | machined rings, gear teeth, inlaid ticks and the film's signs round a core of light; blades open, gimbals swing, the camera dollies in | an opening (O1), a reveal |
| `glass_shard_swarm` | bevelled slabs of glass, each with one glowing sign inside, bursting from a point through deep bokeh | a build (O3), a passage between two clips |
| `prism_shatter_tunnel` | `tunnel`: mirror panels and seams of light flown through; `shatter`: a still of the film breaking into glass prisms | transitions 23 and 24 |

Options: `--frames 10,45` renders stills for a look first (`<out>_stills/`); `--transparent` keeps alpha frames for a foreground layer; `--core 0.2–1` dims the light core of the shatter and the tunnel, `--glare` the bloom (lower both when the centre of the frame burns out to a white haze); `--samples`, `--size`, `--fps`, `--seed`. About 4–9 s per 1080p frame on an RTX 4070 Ti class card: a 3-second piece takes 6–13 minutes, so render stills first, then the clip once. In the film it is a `vid('astrolabe.mp4')` in Z-back or a full-frame shot under `CinemaOptics`, shown once.

Three habits from use (setsuna v4):
- **Use the sharp part only.** A burst or a dive is readable for its first one or two beats; after that it is haze. Cut away on the beat instead of playing the render out.
- **A burst played backwards is a build.** Keep the frames (`--keep-frames`) and show them last to first: the field hangs, then collapses into one point on the drop. Move the lens across the field while it hangs, or it reads as a held picture.
- **A clip that follows a render is re-cut, not played.** Under a full drop one clip gets a new framing on every beat (wide, face, blade, hands), each composed for the bars; overlapping the action by a few frames across a cut is invisible.
- **Slow a break down at render time, not in the edit.** A shatter rendered at stock speed is over in six frames and leaves a haze; render it three times longer (`--seconds`) and take the frames of the break itself with `--frames a..b`.
- **A matte is only as good as its edge.** Where nothing stands behind the figure (the clip's own macro, a fast stroke of cloth), give the footage itself as the hero layer and keep plate and figure in one grade: darkening or blurring the plate behind a rough matte draws its edge as a fringe or as blocks.
- **Two clips do not carry fifteen seconds of a full drop.** setsuna v4 (2 clips, 2 cutouts, three renders) stopped at 66–72 in five independent reviews: the second clip was off-model against the first and calmer than the music. Re-cutting and renders raise the floor, not the ceiling; order the clips the budget formula asks for, or shorten the film.

