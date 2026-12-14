# FATHOM · asset order (director → asset-producer)

Film folder: `demos/fathom` (relative to repo root). fps 30, 1920×1080.
Art direction: see `director-bible.json` → `art_direction` (copy the `illustration` and `hero` sentences into every image prompt).

Routing state at order time: channel B (image API) balance is 0 credits → `route_ledger.py pick` routes to channel A (codex image), cap 4 images. This order is therefore exactly 4 images. If B gains credit, nothing changes for this order.

## Images (4)

| id | role | spec |
|---|---|---|
| `hero_a` | A HERO_CUTOUT | THE SOUNDER full body, floating upright, arms slightly open, lantern lowered in the left hand, hoses and ribbon fins streaming upward (sinking pose). Portrait 2:3. Whole figure inside the frame with margin on all sides, nothing cropped. Flat, even, pure magenta (#FF00FF) background, no gradient, no shadow on the ground, no magenta reflections on the suit or glass. |
| `hero_b` | A HERO_CUTOUT | Same character and same drawing style, different pose: three-quarter view, leaning forward, right arm thrust toward the viewer holding the sounding lantern high (foreshortened), ribbons whipping behind. Portrait 2:3, whole figure in frame with margin, flat pure magenta background, same rules. Use `hero_a` raw as the style/character reference image. |
| `plate_trench` | B PLATE_OR_TEX | Empty abyssal trench, no character, no creature: towering basalt walls falling away into darkness, a pale shaft of light from far above, drifting marine snow, isobath-like strata lines on the rock. 16:9. Same ink-illustration style and palette. Leave the centre third calm and dark (a hero and giant type will sit there). |
| `frame_descent` | C first frame | 16:9 high-tension first frame for TK66: THE SOUNDER seen from slightly below, falling head-first into the dark water column, umbilical hoses and ribbon fins stretched upward in violent arcs, a trail of bubbles, light shaft behind. Same style. Use `hero_a` raw as the character reference. Subject in the upper-middle; the lower third darker (type and HUD will go there). |

Cutouts: `hero_a`, `hero_b` → `asset_prep.py cutout` → `public/hero_a.png`, `public/hero_b.png` (QC PASS required, look at them).
Plate → `public/plate_trench.jpg`.

## TK66 clips (4), first frame → TK66 → conformed slice

| id | first frame | motion prompt (motion + camera only) | slice needed |
|---|---|---|---|
| `clip_descent` | `frame_descent` | the diver plunges downward fast, hoses and ribbon fins whip and billow violently in the current, bubbles streak upward, camera falls with the diver and slowly rotates | 3.0 s (90 frames) |
| `clip_visor` | 16:9 crop of the helmet from `hero_b` raw (crop on the PC, upscale to at least 1920 wide) | extreme macro, slow push-in on the glass visor, the eye behind the glass opens and blinks once, caustic light ripples and reflections flow across the glass, tiny bubbles cross the lens | 1.6 s (48 frames) |
| `clip_bloom` | `plate_trench` | from the darkness below, a huge swarm of bioluminescent jellyfish and glowing plankton blooms upward like a slow explosion of living light, tendrils trailing, particles swirling, camera drifts forward | 3.0 s (90 frames) |
| `clip_trench` | `plate_trench` | camera glides forward and downward through the trench, marine snow rushing past, light shafts sweeping, silhouettes of giant rays gliding across far below | 3.0 s (90 frames) |

Conform each with `asset_prep.py video ... --fps 30 --size 1920x1080` choosing the most alive slice; keep the full conformed source too (`public/clip_x_full.mp4` is not needed; keep raws in `raw/`).

Budget: TK66 live price × 4 clips (report the figure); images on the ChatGPT plan. Report credits after.
Return: `demos/fathom/assets.json` + routing log, as described in your agent file.
