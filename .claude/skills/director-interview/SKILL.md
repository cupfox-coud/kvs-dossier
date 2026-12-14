---
name: director-interview
description: Opening move of any concept-animation project in Kinetic Vision Studio. Use when the user gives an idea for a film (product launch, brand film, character PV, science visual, MV, personal card...) however vague. Asks 4-6 multiple-choice questions, then writes 3 original proposals for the user to pick from.
---

# Director interview → three proposals

The user is a designer speaking as a client. Ask about the film, never about technology (tools, providers, codecs and resolutions are the director's job).

## Step 1 · Ask 4–6 multiple-choice questions (one round, `AskUserQuestion`)

Pick the questions the brief has not already answered. Every question has 3–4 concrete options and room for free text. Options are written for *this* brief, not copied from the list below.

| Topic | What the answer decides | Option shape |
|---|---|---|
| Purpose & audience | energy arc, how much copy, the landing frame | launch / brand mood / character PV / explainer / MV / personal card |
| Subject on screen | asset roles, ratio gate, figurative vs abstract | a character / a product / a place or phenomenon / pure abstract (the only choice that lifts the image + TK66 floor) |
| World & discipline | motifs, symbols, lexicon | 3 fields that fit the subject, as different from each other as possible |
| Temperature of the look | palette family, print languages | warm print / cold instrument / neon street / monochrome paper ... (described in feeling words, never as a reference film) |
| Energy shape | acts, where the vacuum and drop are | slow burn → one drop / build → vacuum → drop → card / constant high |
| Length & music | frames, BPM grid | 15 / 30 / 60 s; their own track (ask for the file) / a temp track at a BPM |
| Must-have / must-not | hard constraints | logo, product shot, slogan, forbidden colours or motifs |

If the user already answered a topic, do not ask it again. If they say "you decide", decide and say what you decided.

## Step 2 · Three proposals (use the `style-dna-mixer` skill)

Each proposal is half a page:

- **Title + one-sentence logline**
- **3+1 palette** with hex and what each colour stands for
- **Discipline and 5–7 motifs** (true notation of that field)
- **Three media collisions** (which print/screen languages meet which 3D/organic motion)
- **Energy arc** in five lines with seconds
- **Asset plan**: how many Role A cutouts, which TK66 slices, what stays code-native; the two ratios
- **What it deliberately is not** (so it cannot drift into a reference film)

The three must differ in at least two of: palette family, discipline, energy shape. Recommend one and say why in a sentence. Then stop and let the user choose or mix.

## Step 3 · Lock

On the user's choice write, in the film folder: `interview.md` (questions, answers, the three proposals), `director-bible.json`, `src/theme.ts`. Then go to `/beat-sync`.

## Do not

- Ask a technical question, or more than one round of questions.
- Offer a proposal that is a reference film with the colours changed.
- Start generating assets or writing acts before the bible is locked.
