# Saltwater Swim School: email and web hero loop — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A hero loop for Saltwater Swim School's summer term: email header and homepage banner. Bookings open 1 December. Bright, splashy but calm, headline readable all the time, small file.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Bright seaside: Rubik ExtraBold, deep teal on foam white, coral lane rope and button.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: Waves roll under a still headline: motion that never competes with the words.
- One continuous loop: two wave layers roll opposite ways by half their width; rope bobs

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| One continuous loop: two wave layers roll opposite ways by half their width; rope bobs | 0 | 6 | cut | --ease-enter | made |

## Materials and sound
Silent (no sound chosen).

## Invariants
- Seamless: waves move exactly half their width in 6 s
- Headline never moves and never overlaps the waves
- Export GIF under 1 MB for email (fps 15, width 600)

## Replaceable inputs
- Headline, kicker and button text
- Palette (keep the headline on the light area)
- Aspect: 1200×600. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
