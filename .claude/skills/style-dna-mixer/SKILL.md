---
name: style-dna-mixer
description: Derives an original visual identity for a film by recombining independent style genes, so no project copies a reference 1:1. Use when writing proposals, when locking director-bible.json, or whenever a design starts to resemble a film that was studied. Produces the 3+1 palette, the discipline motifs and the cross-media collision set.
---

# Style DNA mixer

A reference film teaches **structural grammar** (dramatic lighting × print collision, Z-depth occlusion, local style lenses, beat-locked flash cuts, high-density dossier cards). It does not lend its palette, characters, sets or story lore. This skill keeps the **6 Style Invariants** (`knowledge/00-style-invariants.md`) intact while deriving the **4 World-Skin Variables** independently from the *user's theme or character story*.

> **CRITICAL — Character / Story Lore Mode:** When the user gives character backstory, setting, or lore (e.g., *"按照角色故事设定制作PV"*), read `knowledge/06-character-story-pv.md` and build the **Story-to-Visual Translation Table (`故事视觉转译表`)** first. Derive G1–G5 directly from the character's actual world and emotional turning points — NEVER force unrelated science/ocean formulas or mutate away the 6 Style Invariants!

## The genes (choose one per row; rows are orthogonal)

| Gene | Alleles (examples, extend freely) |
|---|---|
| G1 Discipline / notation | mathematics · music notation · cartography · hydroacoustics · botany · typography & printing · astronomy · textile drafts · circuitry · chess · meteorology · anatomy · railway signalling · perfumery · origami crease patterns |
| G2 Document culture | scientific chart · patent drawing · score sheet · tide table · ticket / label · field notebook · arcade UI · customs stamp · seed packet |
| G3 Palette family (the 3) | cold instrument (ink / fog / teal) · warm print (cream / black / vermilion) · night neon (black / violet / cyan) · mineral (slate / bone / ochre) · botanical (ivory / moss / soil) · steel (graphite / silver / blue) · **linear metallic light-core** (deep slate / brushed mid-metal / bright rim / luminous core + 1 accent) |
| G4 The +1 event colour | living light · warning · spark · bloom · signal · rust |
| G5 Illustration language of the hero | graphic-novel ink · cel flat · gouache · technical render · collage / cut paper · woodcut |
| G6 3D form family | blades / fins · ribbons · shells · lattices · voxels · rings |
| G7 Tunnel / window geometry | 3, 4, 5, 6, 7, 8, 12 sides; circle; slit |
| G8 Print languages for flash run | pick 5–9 from knowledge/03 guided by G2 |
| G9 Type voice | condensed poster + didone · grotesque + mono · slab + script ... |
| G10 Energy shape | from the interview |

## Procedure

1. **From the theme or character lore**: three nouns (material, place, emotion) — or the Story-to-Visual Translation Table (`06-character-story-pv.md`) — so G1, G2, G3, G4 follow truthfully from the story world, not from random forced divergence.
2. **Collision set**: choose three pairs that should not belong together while honoring the 6 Style Invariants (e.g. dramatic emotional clip × cold technical drafting, hand ink × instanced 3D, lore calligraphy/seals × halftone).
3. **Invariant-preserving check** against `knowledge/00-style-invariants.md` and `demos/*/director-bible.json → must_not`:
   - **Keep all 6 Style Invariants** (3+1 print discipline, spectacle × sharp graphic print in the track's ratio, Z-sandwich depth, a restrained lens slice or flash storm, nonlinear rhythm that follows the music's energy with no periodic twitch, an ending that fits the mood under one lens). Every proposal names its ending form (`knowledge/01` §7); a dossier card only when the user wants a character panel. Every proposal names its own opening and shot chain: never FATHOM's order.
   - **Swap the 4 World-Skin Variables**: confirm Subject/Cast, 3+1 Palette (`G3`, hue shifted ≥ 30° from studied films, or distinct warm/dark pole), World/Discipline Semiotics (`G1/G2`), and Signature Relic/Geometry are authentically original to this user's theme/character. Never mutate away the core aesthetic just to hit an arbitrary gene-count quota.
4. **Palette**: follow knowledge/02 §1 (derive, tint, survive the negative and the duotone test, accent ≥ 90° from primary and under 5% area).
5. **Motifs**: 5–7 marks that are true in the chosen field + 12–16 symbol strings (`theme.symbols`) + 6–8 lexicon words (`theme.lexicon`).
6. **Write `must_not`**: the forms this film will avoid because a known film owns them (e.g. a specific tunnel + card combination, a specific protagonist type).

## Output (goes into `director-bible.json`)

```json
{"palette": {"base": "#", "ink": "#", "primary": "#", "accent": "#"},
 "palette_roles": {...}, "derivation": "theme nouns -> colours",
 "discipline": "...", "motifs": [...], "symbols": [...], "lexicon": [...],
 "media_collisions": [...3], "art_direction": {"illustration": "...", "hero": "...", "type": "...", "3d": "...", "finish": "..."},
 "genes": {"G1": "...", "...": "..."}, "must_not": [...]}
```

Three proposals = three runs with G1 and G3 forced to differ between runs.

## What a proposal may promise (v0.5)

Pitch pictures the four engines can really make: moving figures with type behind them (clip + GPU matte), rendered metal / glass / shatter set pieces (Blender), a poster flash run (`PosterFlashRun`), an ending by mood. Do not pitch a still figure beside type, drawn bullets or blade lines, flat outlined 3D props, or a data card as the default ending.
