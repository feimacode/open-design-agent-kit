# Tidewater Film Festival: animated poster loop — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
An animated poster for the Tidewater Film Festival, 12 to 15 June at the Pier Cinema. A seamless loop for Instagram and the lobby screen. Calm, coastal, a little retro.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Retro coastal poster: DM Serif Display, deep sea blue, apricot sun.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: The sun sinks into banded sea and rises again: a lobby-screen loop that never jumps.
- One continuous loop: sun sinks to mid-sea and returns; bands sway

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| One continuous loop: sun sinks to mid-sea and returns; bands sway | 0 | 8 | cut | --ease-enter | made |

## Materials and sound
Silent (no sound chosen).

## Invariants
- Start and end frames identical (seamless loop)
- Title and dates never move
- Ease in and out on the sun, no doubled pause

## Replaceable inputs
- Festival name, dates and venue
- Palette (keep the sun as the one warm colour)
- Aspect: 1080×1350. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
