# How big is a blue whale? Museum film — MOTION.md

## Identity and provenance
- Version 1.0, made 2027-01-01 as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A film for the entrance screen of a whale exhibition at Point Merrin Sea Museum, a made-up museum. Make people feel the size of a blue whale with one camera move, not with a list of numbers. Everything must be drawn to the same scale: the diver, the whale and the buses. Bright turquoise water, an orange diver, yellow for measurements. 16:9. Bricolage Grotesque.
The brand and words are made up for this example.

## Design
Design system: none; turquoise to deep blue water, flat shapes with a little skin texture, orange and yellow for everything human. Motion: one camera, slow in the close-ups and one long even pull-back.

## Narrative grammar
Hook: A diver waves at you. Then an eye, far too close.

## Visual hierarchy
The subject fills the frame, with one short line top left. Yellow marks measurements only.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| The whole film, one continuous shot | 0 | 15 | none | see the moments below | made |

Moments inside the shot:
- 0 to 2.6 s: Mia, the diver, life-size in a 4-metre view. Arrives by cut; easing: slow drift.
- 2.6 to 6 s: The camera slides along skin to an eye, which blinks as Mia swims up to it. Arrives by continuous; easing: ease in and out.
- 6 to 9.2 s: Pull back until the whole whale fits. Arrives by continuous; easing: even zoom.
- 9.2 to 10.5 s: A 30-metre line draws under the whale. Arrives by continuous; easing: ease in and out.
- 10.5 to 15 s: Two and a half 12-metre buses roll in, then the exhibition details. Arrives by continuous; easing: ease out, then hold.

## Materials and sound
Sound made in code from the cue library: a soft bed, a riser under the pull-back and a low hit when the whale fits. No supplied files.

## Invariants
- Everything is drawn at 1 unit to 1 centimetre: diver 1.7 m, whale 30 m, buses 12 m
- The diver stays in the picture after the pull-back
- Yellow is for Mia’s gear and for measurements

## Replaceable inputs
- The animal and its real length
- Lines of text
- Museum, exhibition name and date

## Review
Checked at the start, middle and end of each shot with `check_feima_design_artifact` (`at`). `preview.mp4` is a small render for the gallery; export your own at full size.
