# Fernhouse: repot-day social short — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A 12-second vertical short for Fernhouse, our plant shop, announcing free repotting this Saturday 10 to 2. Earthy and warm, captions for the voice-over, ends on the address.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Earthy editorial: Fraunces display, terracotta and leaf green on paper.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: A pot fills with soil and a leaf unfurls: the viewer's own plant problem, solved on screen.
- Hook: the outgrown pot
- Offer: free repotting, Saturday 10 to 2
- Reassure: soil and pots on us
- Address and logo

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Hook: the outgrown pot | 0 | 3 | cut | --ease-enter | made |
| Offer: free repotting, Saturday 10 to 2 | 3 | 3.5 | dip (120 ms fade) | --ease-enter | made |
| Reassure: soil and pots on us | 6.5 | 2.5 | dip (120 ms fade) | --ease-enter | made |
| Address and logo | 9 | 3 | dip (120 ms fade) | --ease-enter | made |

## Materials and sound
Sound made in code from the cue library: soft-bed at 0 s, pop at 1.6 s, pop at 4.3 s, whoosh at 9 s. No supplied files.

Captions are page cues (`data-od-caption`), drawn by the export and written as a `.vtt`:
- 0.3 s for 2.9 s: "Has your plant outgrown its pot?"
- 3.2 s for 3.4 s: "Free repotting this Saturday, 10 to 2."
- 6.6 s for 2.5 s: "We bring soil, pots and coffee."
- 9.1 s for 2.9 s: "Fernhouse, 14 Mercer Lane."

## Invariants
- One pot, one leaf motif through the film
- Captions inside the bottom safe area
- Ends on the address for 3 s

## Replaceable inputs
- Shop name and address
- Date and hours
- Caption text (keep at most 20 characters a second)
- Aspect: 1080×1920. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
