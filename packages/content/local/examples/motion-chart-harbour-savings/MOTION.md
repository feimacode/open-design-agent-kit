# Harbour Credit Union: savings growth chart — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A 7-second animated chart for Harbour Credit Union's annual members report: member savings from 2022 to 2026 (41, 48, 56, 63 and 72 million dollars). Clear, trustworthy, axis must stay correct.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Report-grade: IBM Plex Serif headline, Plex Sans numbers, teal on warm paper.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: Each year's bar rises in turn, and the newest one lands with weight.
- Title, axis, five bars grow in order, values, +76% callout, source

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Title, axis, five bars grow in order, values, +76% callout, source | 0 | 7 | cut | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: tick at 0.63 s, tick at 1.05 s, tick at 1.47 s, tick at 1.89 s, hit at 2.31 s. No supplied files.

## Invariants
- Axis from $0, labels never move
- Bars grow from the baseline only
- Latest bar is the only accent-coloured one

## Replaceable inputs
- Values and years (bar heights are value ÷ axis maximum)
- Headline and callout
- Source line
- Aspect: 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
