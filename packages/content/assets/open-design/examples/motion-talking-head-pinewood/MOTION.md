# Pinewood Clinic: talking-head caption layout — MOTION.md

## Identity and provenance
- Version 1.0, made 2026-12-25 with Feima Design as a gallery example. No reference film: every shot is original (made).

## Brand Kit
A vertical template for our clinicians' short videos at Pinewood Clinic. Dr Ana Ruiz first, on why a flu shot in autumn matters. Room for her camera clip, her name and role, big readable captions.
The brand, people and words are made up for this example.

## Design
Design system: none; the page's own tokens in `:root` (Calm clinical: Plus Jakarta Sans, deep navy, mint accent, white caption boxes.). Motion tokens: `--ease-enter`, `--motion-slow` and `--motion-scene` in the same block.

## Narrative grammar
Hook: The clinician's face and name arrive first; captions carry the message for viewers with the sound off.
- One layout: clip slot, topic tag, name lower third, captions over the UI-safe band

## Visual hierarchy
One focal element per hold; the largest type is the one thing to remember in each beat.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| One layout: clip slot, topic tag, name lower third, captions over the UI-safe band | 0 | 10 | cut | --ease-enter | made |

## Materials and sound
Silent (no sound chosen).

Captions are page cues (`data-od-caption`), drawn by the export and written as a `.vtt`:
- 0.4 s for 2.5 s: "Autumn is the best time"
- 2.9 s for 2.4 s: "to get your flu shot."
- 5.3 s for 2.4 s: "It takes two weeks"
- 7.7 s for 2.2 s: "to protect you."

## Invariants
- Bottom 14% kept clear for platform buttons
- Captions boxed for contrast over any footage
- Lower third enters once and stays

## Replaceable inputs
- Camera footage: put it in the frame as <video data-od-clip>
- Name, role and topic tag
- Captions: from the clip's transcript (pass captions as a file for word-timed styles)
- Aspect: 1080×1920. Long copy wraps; shorten a line rather than shrink its type.

## Review
Checked at every beat start with `check_feima_design_artifact` (`at`). The preview (`preview.mp4`) is a small render for the gallery; export your own at full size.
