# Greenbin: how kerbside composting works — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A 14-second explainer for Greenbin, our council's food scrap collection: fill the caddy, put the bin out Monday night, we collect Tuesday, it comes back as free compost in spring. Leave room for a narrator; captions on.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Friendly civic: Nunito Black, leaf green on pale mint cards, flat shapes.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: Four numbered steps, one object each, in the order the resident does them.
- Step 1: caddy fills
- Step 2: bin out at night
- Step 3: truck collects
- Step 4: compost returns

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Step 1: caddy fills | 0 | 3.5 | cut | --ease-enter | made |
| Step 2: bin out at night | 3.5 | 3.5 | dip (120 ms fade) | --ease-enter | made |
| Step 3: truck collects | 7 | 3.5 | dip (120 ms fade) | --ease-enter | made |
| Step 4: compost returns | 10.5 | 3.5 | dip (120 ms fade) | --ease-enter | made |

## Materials and sound
Silent (no sound chosen).

Captions are page cues (`data-od-caption`), drawn by the export and written as a `.vtt`:
- 0.28 s for 1.61 s: "Step one: fill your caddy."
- 1.89 s for 1.75 s: "Peelings, leftovers, coffee."
- 3.78 s for 3.22 s: "Put your bin out Monday night."
- 7.14 s for 3.36 s: "We collect it on Tuesday."
- 10.64 s for 1.68 s: "In spring it comes back"
- 12.32 s for 1.54 s: "as free compost."

## Invariants
- One step per 5-second beat
- Captions at most 20 characters a second, inside the bottom safe area
- Silent until a narration file is supplied

## Replaceable inputs
- Narration: supply a voice-over file as <audio src> and keep caption times in step
- Step wording and days
- Council name
- Aspect: 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
