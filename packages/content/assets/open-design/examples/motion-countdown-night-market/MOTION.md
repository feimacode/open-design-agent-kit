# Harbourside Night Market: countdown in three sizes — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A countdown for the Harbourside Night Market, Friday 7 November from 5 pm at Wharf 3. Story, square post and landscape screen versions from one design. Festive, string lights, three days to go.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Festive night: Bricolage Grotesque, ink violet, bulb yellow and coral.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: The number drops a day at each beat until the date lands.
- 3 days
- 2 days
- 1 day, then date and place

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| 3 days | 0 | 2.6 | cut | --ease-enter | made |
| 2 days | 2.6 | 2.2 | cut | --ease-enter | made |
| 1 day, then date and place | 4.8 | 4.2 | cut | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: tick at 0.2 s, tick at 2.6 s, hit at 4.8 s. No supplied files.

## Invariants
- One design for 9:16, 1:1 and 16:9 (export with preset or width and height)
- The number is the largest thing in every size
- Date holds for at least 3 s

## Replaceable inputs
- Event name, date, time and place
- Start number (one beat per day)
- Palette
- Aspect: 1080×1920; also 1080×1080, 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
