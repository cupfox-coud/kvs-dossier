# `gl_engine` Arsenal Reference (KVS v2.2 Optical Printer)

Clean-room linear-light **Python + OpenGL 4.3 (`moderngl`)** rendering engine built for concept PVs, kinetic typography, rhythm edits, metallic light-core 3D, live halftone/engraving print plates, and **GPU-matted RGBA character fusion** with real temporal shutter motion blur.

## Film Module Contract (`<film>/src/film.py`)

```python
CONFIG = {
    "fps": 60,
    "frames": 240,
    "width": 1920,
    "height": 1080,
    "focal": 1750.0,
    "shutter": 0.5,   # 0.42 for crisp shards, 0.55 for whip-pans
    "samples": 24,    # temporal supersampling count in linear light
}

def draw(p: OpticalPrinter, f: float) -> None:
    ...

# Optional hooks:
def shot_name(f: float) -> str: ...
def shutter(f: float) -> float: ...
def samples(f: float, base_n: int) -> int: ...
def cuts() -> list[tuple[str, str, int, str, str, int]]:
    # (exit_shot, out_anchor, last_frame, enter_shot, in_anchor, first_frame)
    ...
def draw_cover(p: OpticalPrinter, ratio_label: str) -> None: ...
```

## CLI Commands

```powershell
# Quick multi-frame contact sheet (draft scale)
uv run --project tools python -m gl_engine stills projects/<slug>/src/film.py --frames 0,30,60 -o projects/<slug>/out/stills.jpg --scale 0.5 --samples 8 --cols 4

# Record projected screen anchors for cut-seam handoff metrics
uv run --project tools python -m gl_engine tracks projects/<slug>/src/film.py -o projects/<slug>/checks/paths.csv --cuts-out projects/<slug>/checks/cuts.csv

# Full 1080p60 / 4K60 master render (multi-process, NVENC default, two-pass loudnorm -15 LUFS)
uv run --project tools python -m gl_engine render projects/<slug>/src/film.py -o projects/<slug>/out/final_1080p60.mp4 --scale 1.0 --samples 24 --jobs 3 --audio projects/<slug>/public/bgm.wav --loudnorm

# Targeted frame-range draft check (1-2s edit verification without full re-render)
uv run --project tools python -m gl_engine render projects/<slug>/src/film.py --range 120:210 --scale 0.5 --samples 12 -o projects/<slug>/out/check_s2.mp4

# Multi-aspect-ratio cover proofs (16:9, 4:3, 9:16, 1:1)
uv run --project tools python -m gl_engine covers projects/<slug>/src/film.py --ratios 16:9,4:3,9:16 --scale 1.0 --samples 16 -o projects/<slug>/out/covers
```

## Three Coordinate Spaces (`OpticalPrinter`)

| Space | API | Use for |
|---|---|---|
| World Camera Rail | `p.camera(cam(x, y, zoom, roll, pitch, yaw, z, ox, oy))` | Shared travel across shots & match cuts |
| Local Object / Hinge | `p.at(T(...) @ R(...) @ S(...))` | Pivots, child stagger, rotating instruments, shards |
| Screen-Pinned Overlay | `with p.screen(): ...` | Fixed titles, crop marks, legal micro-type, safe ticks |

## Primitives, Typography & Surface Fills

- Primitives: `rect`, `disc`, `ring`, `arc`, `ticks`, `ruler`, `poly`, `gear`, `ngon`, `reg`, `wave`, `line`, `fill_bg`, `text`, `ctext`, **`vtext`** (vertical CJK/Mincho columns with dash rotation & punctuation nudge).
- **12 Font Roles (`gl_engine/fonts.py`):** `display` (`Anton`), `sans`, `sans_light`, `sans_heavy` (`Poppins-ExtraBold`), `sans_italic` (`Poppins-ExtraBoldItalic`), `serif` (`BodoniModa [48,700]`), `serif_display` (`Cormorant`), `serif_italic` (`Cormorant-Italic 600`), `serif_italic_light` (`Cormorant-Italic 400`), `serif_zh` (`NotoSerifSC`), `sans_zh` (`NotoSansSC`), `mono` (`CascadiaMono`).
- **Editorial Helpers (`gl_engine/editorial.py`):**
  - `draw_mixed_line(p, runs, x, y, an=0.5, gap=0.0, rot=0.0)` — mixed-face baseline-aligned headline runs.
  - `draw_editorial_thread(p, ctrl_pts, w=2.2, c=..., progress=1.0, glow_c=..., glow_w=0.0)` — smooth centripetal Catmull-Rom spline thread with arc-length draw-on & optional screen glow.
  - `draw_folio_mark(p, code, title, x, y, ink, accent, sub="", align="left", vertical=False, rule_len=140.0, alpha=0.85)` — quiet museum folio plate mark.
- `p.clip("c", x, y, r)` / `p.clip("r", x, y, w, h, rot)` / `p.clip("p", pts)` (`inv=True` to punch holes); `p.clip(None)` to clear.
- `p.mode("normal" | "add" | "multiply" | "screen")` (shorthands `"n"|"a"|"m"|"s"`).
- **Cotton Paper Emulsion (`POST_FS`):** `p.fx["paper"] = 0.0..1.0` (default `0.0`), `p.fx["paper_scale"] = 1.0` — luminance-gated loom streaks, plate tooth, ripple, and pulp fibres (protects midtone faces/crystals).
- Offscreen layers: `p.layer(0|1|2, CLEAR)` for resampling (`f=(6, layer_idx, ...)` or `f=(16, layer_idx, ...)` or refractive glass `f=(20, layer_idx, refr_px, disp)`), `p.layer(3, ...)` for main linear print sheet.
- Raymarched 3D centerpiece: `p.chrome(rings, core, glow, blades, blade_len, blade_open, spin, accent_light, core_tint, floor_tint)` writes HDR color (`CH`) + depth (`CZ`). Set `p.depth_test = 1.0` on subsequent 2D/ribbon/text draws to physically weave behind and in front of 3D geometry.
- Surface `f` fill tuples: `0` solid · `1` paper fiber · `2` halftone · `3` engraving · `4` grid · `5` guilloché · `6/16` offscreen layer resample (optional dot screen `q[3]`) · `7` hatch · `8` rings · `9` gradient · `10` ink erosion · `11` brushed sheen · **`17` crystalline rime / fern-frost growth** `(17, age, freq=0.022, glint=0.85)` · **`18` faceted crystal & Jacobian caustic shimmer** `(18, phase, density=0.012, dispersion=0.32)` · **`19` Risograph / 3-stop duotone media** (via `style="duotone"`) · **`20` offscreen refractive / frosted glass lens** `(20, lid, refr_px=18, disp=0.35), q=(frost, rim_pow, 0, 0)`.

## Hybrid Media Fusion (`MediaBank` + `fx3d`)

- `seq = p.media.load_sequence("public/hero_fg_seq", fps=30)` → `p.sequence(seq, t_sec, x, y, w, h, style="direct"|"halftone"|"engraving"|"silhouette"|"duotone")`
- `vid = p.media.load_video("public/clip.mp4")` → `p.video(vid, t_sec, x, y, w, h, ...)`
- `p.image("public/hero.png", x, y, w, h, style="duotone", tint=ink, c2=primary, preserve=0.4, highlight=0.86)` — harmonize illustrated/painted plates into the film's ink ramp (`preserve=0.0` for pure Risograph duotone).
- `p.image("public/hero.png", x, y, w, h, style="halftone", c2=paper, pitch=6.0, angle=0.6)` — turns a transparent cutout into a live moving halftone print cutout with zero rectangular box.
- `sandwich(p, back_fn, mid_behind_fn, hero_fn, front_fn)` — Z-axis four-layer occlusion pattern.
- `voronoi_cells(w, h, count=28, seed=7)` — shatter any offscreen poster `L0` into tumbling 3D Voronoi shards.
- `draw_ribbon_3d(p, radius, band_h, start_deg, span_deg, label=..., depth_test=True)` — depth-sorted curved typography ribbon.

## v2.1 Filmic 3D LUTs & Split-Part `PuppetRig`

- **33³ `.cube` 3D LUT Grading (`gl_engine/lut.py`):**
  ```python
  p.set_lut("brine", strength=0.9)          # built-ins: pearl | brine | indigo | iris | dawn
  p.set_lut("path/to/custom.cube", 0.75)    # any Adobe / DaVinci Resolve .cube file
  p.clear_lut()                             # back to ungraded BT.709/sRGB
  ```
  Pass `persistent=True` when configuring a global film LUT outside `draw(p, f)`. Built-in looks live in `.claude/skills/ice-motion-design/libraries/looks/` (attributed in `NOTICE.md`).

- **Split-Part High-Resolution Character Rig (`gl_engine/puppet.py`):**
  Eliminates blurry upscaled portraits by animating native-resolution transparent character layers (`positions.json` with `rect`, `pivot`, `asset` — Cryogenic-compatible):
  ```python
  rig = PuppetRig.from_positions("public/hero_parts/positions.json")
  rig.draw(
      p, x=0, y=40, scale=0.85,
      anim={"cloak": {"rot": sway * 5.0}, "scarf": {"rot": -sway * 8.0}},
      split_after="cloak",
      mid_fn=lambda: p.ring(0, 0, 320, 4.0, ACCENT),  # weaves BEHIND body/head, IN FRONT of cloak!
  )
  ```

- **28 Named Bezier Curves (`tools/motion/curves.py`):**
  ```python
  from tools.motion.curves import named_curve, bezier, second_diff
  y = named_curve("knot", u)  # loads .claude/skills/ice-motion-design/libraries/curves.json
  ```
  CLI: `uv run --project tools python tools/motion/curves.py --list-curves` or `bezier --name knot --frames 30`.

## Scale & Aspect-Ratio Discipline

Write coordinates in design units (`-width/2..+width/2`, `-height/2..+height/2`). `scale=0.5` renders fast drafts, `scale=1.0` renders 1080p, `scale=2.0` renders crisp 4K — typography automatically selects higher glyph atlas buckets (`72 / 240 / 640 / 960`) from `size * scale`. For `draw_cover(p, ratio_label)`, adapt layout from `p.width, p.height` rather than blind center-cropping.
