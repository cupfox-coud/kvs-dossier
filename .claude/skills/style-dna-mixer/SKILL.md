---
name: style-dna-mixer
description: Derives an original visual identity for a film by recombining independent style genes, so no project copies a reference 1:1. Use when writing proposals, when locking director-bible.json, or whenever a design starts to resemble a film that was studied. Produces the 3+1 palette, the discipline motifs and the cross-media collision set.
---

# Style DNA mixer

A reference film teaches grammar (layers, rhythm, lenses, cards). It does not lend its palette, characters, sets or compositions. This skill makes the identity come from the *user's theme* by choosing one allele per gene, independently.

## The genes (choose one per row; rows are orthogonal)

| Gene | Alleles (examples, extend freely) |
|---|---|
| G1 Discipline / notation | mathematics · music notation · cartography · hydroacoustics · botany · typography & printing · astronomy · textile drafts · circuitry · chess · meteorology · anatomy · railway signalling · perfumery · origami crease patterns |
| G2 Document culture | scientific chart · patent drawing · score sheet · tide table · ticket / label · field notebook · arcade UI · customs stamp · seed packet |
| G3 Palette family (the 3) | cold instrument (ink / fog / teal) · warm print (cream / black / vermilion) · night neon (black / violet / cyan) · mineral (slate / bone / ochre) · botanical (ivory / moss / soil) · steel (graphite / silver / blue) |
| G4 The +1 event colour | living light · warning · spark · bloom · signal · rust |
| G5 Illustration language of the hero | graphic-novel ink · cel flat · gouache · technical render · collage / cut paper · woodcut |
| G6 3D form family | blades / fins · ribbons · shells · lattices · voxels · rings |
| G7 Tunnel / window geometry | 3, 4, 5, 6, 7, 8, 12 sides; circle; slit |
| G8 Print languages for flash run | pick 5–9 from knowledge/03 guided by G2 |
| G9 Type voice | condensed poster + didone · grotesque + mono · slab + script ... |
| G10 Energy shape | from the interview |

## Procedure

1. **From the theme**: three nouns (material, place, emotion) → G1, G2, G3, G4 follow from them, not from taste.
2. **Collision set**: choose three pairs that should not belong together (organic motion × technical drawing, hand ink × instanced 3D, chart typography × halftone).
3. **Distance check** against every film studied for this environment (their palettes and motifs are noted in `demos/*/director-bible.json → must_not` and in the breakdown notes): the new identity must differ in **at least 6 of the 9 genes G1–G9**, and G3 must differ outright (primary hue ≥ 30° away and a different base/ink family). If not, re-roll the closest genes.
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
