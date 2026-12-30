# Sola: smart kettle product launch — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A 10-second launch film for the Sola kettle: holds water at the exact temperature you set in the app, boils in 3 minutes, quiet. Launches 3 March at $129. Use a slot for our app screen recording.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Dark product stage: Sora, warm steel white, one ember-orange accent.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: The kettle draws itself in one line, then glows on.
- Line-drawn reveal and name
- App sets 80° (screen recording slot)
- Three features
- Name, date and price

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Line-drawn reveal and name | 0 | 2.667 | cut | --ease-enter | made |
| App sets 80° (screen recording slot) | 2.667 | 2.667 | dip (120 ms fade) | --ease-enter | made |
| Three features | 5.334 | 2.333 | dip (120 ms fade) | --ease-enter | made |
| Name, date and price | 7.667 | 2.333 | dip (120 ms fade) | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: riser at 0.27 s, hit at 1.13 s, tick at 3.2 s, pop at 5.33 s, pop at 5.57 s, pop at 5.8 s, whoosh at 7.6 s. No supplied files.

## Invariants
- One accent colour
- Each feature figure is one number and one line
- End card holds 3 s

## Replaceable inputs
- Product name, features and figures
- App screen: put the recording in the slot as <video data-od-clip>
- Date and price
- Aspect: 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
