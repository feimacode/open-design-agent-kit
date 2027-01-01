# Night Shift: documentary title sequence — MOTION.md

## Identity and provenance
- Version 1.0, made 2027-01-01 as a gallery example. No reference film: every shot is original (made).

## Brand Kit
The opening titles for Night Shift, a made-up six-part documentary about the people who keep a city going while it sleeps. One apartment building at night. We look in on a baker, a nurse and a radio host, then pull back until the lit windows spell the title. Warm windows on deep blue, drawn and friendly, not gloomy. 16:9, 15 seconds. Familjen Grotesk.
The brand and words are made up for this example.

## Design
Design system: none; deep blue wall, warm rooms, flat drawn people. Motion: a slow push inside each room, quick even moves between them, one long pull-back.

## Narrative grammar
Hook: One window flickers on in a dark wall.

## Visual hierarchy
One lit room at a time, with its clock time and one line. At the end the title is the building itself.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| The whole film, one continuous shot | 0 | 15.5 | none | see the moments below | made |

Moments inside the shot:
- 0 to 3.1 s: 1.10 am: the baker. Arrives by cut; easing: slow constant push.
- 3.1 to 6.1 s: 3.25 am: the nurse. Arrives by camera move across the wall; easing: ease in and out.
- 6.1 to 9 s: 4.40 am: the radio host. Arrives by camera move across the wall; easing: ease in and out.
- 9 to 11.4 s: Pull back to the whole building as more windows light. Arrives by continuous; easing: even zoom.
- 11.5 to 12.6 s: Windows switch over from left to right and spell the title. Arrives by continuous; easing: staggered switches.
- 12.6 to 15.5 s: Hold on the title and the broadcast day. Arrives by continuous; easing: hold.

## Materials and sound
Sound made in code from the cue library: a soft bed under the film and a tick for each of the three lights and the final switch-over. No supplied files.

## Invariants
- The title is made only of windows in the same 26 by 13 grid
- The three rooms stay lit, and sit inside the letters of the title
- Each room is on screen for at least two seconds after the camera arrives

## Replaceable inputs
- The three people, times and lines
- The title: two five-letter words, from the letter patterns in `GL`
- Broadcast day

## Review
Checked at the start, middle and end of each shot with `check_feima_design_artifact` (`at`). `preview.mp4` is a small render for the gallery; export your own at full size.
