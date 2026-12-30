# Tally: UI micro-interaction set — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
Show the four signature micro-interactions of Tally, our habit app, for the design case study: checking off a habit, the streak counter, the reminders toggle, the save button. Square, clean, show the timing.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Friendly product UI: Outfit, violet accent, mint for success, soft white cards.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: Four cards, one interaction each, played in turn so each is seen alone.
- Check off (0.9 s)
- Streak (2.6 s)
- Toggle (4.6 s)
- Save press (6.4 s)

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Check off (0.9 s) | 0 | 9 | cut | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: pop at 0.9 s, tick at 2.6 s, tick at 4.6 s, pop at 6.4 s. No supplied files.

## Invariants
- Each interaction plays alone, 2 s apart
- Timing written on every card
- Durations match the product (under 400 ms)

## Replaceable inputs
- The four interactions and their labels
- Timings (label each with its real duration)
- Aspect: 1080×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
