# Northbeam: logo sting with a clear background — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A 4-second logo sting for Northbeam, our navigation app, to put over video intros. Clear background, crisp, one swoosh sound.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Crisp app brand: Manrope ExtraBold, ink navy, signal blue and beam yellow.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: A beam sweeps across and the compass needle snaps in behind it.
- Beam sweep, compass ring and needle, wordmark slides out and holds

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Beam sweep, compass ring and needle, wordmark slides out and holds | 0 | 4 | cut | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: whoosh at 0.1 s. No supplied files.

## Invariants
- Clear background: export mov or webm with transparent
- Holds the final lockup for at least 1.5 s
- One whoosh on the sweep

## Replaceable inputs
- Mark paths and wordmark
- Colours (keep a light beam that reads over footage)
- Aspect: 1920×1080. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
