# Marrow Coffee Roasters: brand film template — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A short brand film for Marrow Coffee Roasters: we roast small batches on Thursdays and deliver by Saturday. Warm and crafted, five beats, ends on our line "Roasted Thursday. Yours by Saturday."
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Warm craft: Playfair Display with italic accents, Work Sans labels, roast browns and copper.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: Five chapters, each one line and one picture, from the farm to the promise.
- 01 Origin
- 02 Roast
- 03 Cup
- 04 People
- Promise line and name

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| 01 Origin | 0 | 3.6 | cut | --ease-enter | made |
| 02 Roast | 3.6 | 3.6 | dip (120 ms fade) | --ease-enter | made |
| 03 Cup | 7.2 | 3.6 | dip (120 ms fade) | --ease-enter | made |
| 04 People | 10.8 | 3.6 | dip (120 ms fade) | --ease-enter | made |
| Promise line and name | 14.4 | 3.6 | dip (120 ms fade) | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: soft-bed at 0 s, whoosh at 14.4 s. No supplied files.

## Invariants
- Five beats of 3.6 s
- Text left, picture right in beats 1 to 4
- Closing line centred and held

## Replaceable inputs
- Each line (one sentence, one italic phrase)
- Image slots: swap each art panel for a photo with the same crop
- Closing line and brand name
- Palette (keep one copper accent)
- Aspect: 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
