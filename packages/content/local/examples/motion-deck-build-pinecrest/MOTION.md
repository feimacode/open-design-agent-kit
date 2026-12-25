# Pinecrest Health: board update slide build — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
Animate the key slide of Pinecrest Health's Q3 board update for the recorded version: wait times down from 18 to 11 days, 2,140 more patients seen, satisfaction up to 91%. Builds one at a time, calm.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Board-room clear: Source Serif headline, Source Sans figures, one steel-blue accent on white.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: One result at a time, in the order the speaker talks through them.
- Headline, then three result cards build every 2 s, then the trend line draws

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Headline, then three result cards build every 2 s, then the trend line draws | 0 | 12 | cut | --ease-enter | made |

## Materials and sound
Silent (no sound chosen).

## Invariants
- Builds match the talk: one card at a time
- Numbers in the cards are the only large type
- No sound (it sits under a speaker)

## Replaceable inputs
- Headline and the three results
- Trend values (path points are evenly spaced months)
- Footer source
- Aspect: 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
