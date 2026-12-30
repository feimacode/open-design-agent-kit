<!-- Kit craft doc (openspec add-motion-vocabulary). The MOTION.md section follows the Motion.md format of OpenMotion (nexu-io/openmotion, docs/motion-md.md @ ce1962a, Apache-2.0; openspec add-film-motion-doc). Adapted from upstream open-design's `skills/motion-design/SKILL.md` (nexu-io/open-design @ 0701042f3d2957fe485bb8508652e40ec6dae832, Apache-2.0), with the parts about upstream's own app, player and export route replaced by this kit's tools. Attached to video and motion skills through craft-requires.json. -->
# Motion film craft

A short film (a launch reel, an explainer, a showreel, an animated post) is
judged by whether viewers understand and remember one idea while wanting to
watch it move. These rules cover films. For motion inside a UI (hover, state
changes, page transitions) follow `animation-discipline` instead.

## Resolve the brief without stalling

Use the user's assets, script, references and earlier decisions first.
Settle: message and audience, where it will play (and so the aspect),
duration, exact copy, must-show assets, visual direction, sound, and output.
Ask only when a missing answer would change the story or make the film
misleading; otherwise pick a coherent direction and state the assumption in
one line.

For an unconstrained short film, start from 12 to 18 seconds, 16:9 at
1920×1080, 30 fps, no invented voiceover. A portrait social brief is 9:16.
The brand, platform, timing and copy the user gives override these. Never
invent product claims, metrics, testimonials or assets.

## Write a beat map first

Before any code, write one line per beat:

`time → viewer takeaway → focal object → transformation → copy/sound → exit`

The time budget includes entrances, reading holds and exits. Choose one
recurring object, shape, line or typographic motif that connects the beats.
Each movement should change the meaning; four unrelated title cards lose the
mechanism.

## Art direction before movement

Make one strong representative still before animating every scene. Decide
the hierarchy, crop, type, palette, texture and focal object. A weak still is
not rescued by particles, camera shake or effects.

- Use a specific visual premise tied to the subject. "Premium", "cinematic"
  and "modern" are not art directions.
- Type is a graphic object: scale, alignment, line breaks, negative space.
  Wait for fonts to load before the first frame matters.
- Keep a small palette with intentional contrast, from the active design
  system. No default neon gradient, glass cards or glowing orb.
- Choose one material logic (editorial ink, precise instrument, paper,
  collage, vector geometry, painterly field) and keep its lighting and edges
  through the film.
- Supplied screens and logos keep their proportions and content. Crop
  deliberately; never stretch. Keep chart axes, units and values correct for
  the whole animation.

## Choreograph attention

Choose the lead action and let supporting motion answer it. Three possible
layers, not three required effects: the primary action carries the idea, a
secondary action shows weight or cause, and ambient motion only when a scene
needs life. Reading holds may be completely still.

Starting ranges for films (not UI limits):

| Job | Range | Shape |
| --- | --- | --- |
| Small accent | 120–220 ms | decisive snap, then settle |
| Main element arriving | 350–650 ms | quick travel, controlled landing |
| Shape transformation | 600–1200 ms | readable setup and resolution |
| Large reveal or camera move | 900–1800 ms | sustained, clear destination |

Take the actual values from the Motion section of the brief when it has one
(`--motion-slow` for arrivals, `--motion-scene` for transformations,
`--ease-enter` for arrivals, `--ease-exit` for exits). Ease out on arrival,
ease in on a motivated exit, accelerate and decelerate smoothly for a camera.
Constant speed is for conveyors, clocks, scans and deliberate mechanics.
Playful material may overshoot; precise instruments shouldn't bounce.

- Give fast actions a tiny anticipation and recovery, so nothing teleports.
- Move on arcs for physical motion, straight lines for precision.
- Transition for a reason: a match cut on a shared shape, tracking an object
  into the next scene, a meaningful mask, or a clean cut.
- Keep velocity and direction across hand-offs.
- Alternate action and rest. Save the strongest transformation for the
  central idea.
- End on purpose: resolve the motif and hold the final message. A loop needs
  the same start and end state and speed, with no doubled pause.

## Make it exportable

`export_feima_design_artifact` renders films on a virtual clock, one frame at
a time, so a film must survive seeking:

- No scene state from `Date.now()`, no unseeded randomness, no simulation
  that only works when played from zero.
- Drive everything from one master timeline (CSS animations, the Web
  Animations API, or one GSAP timeline). Don't run a second clock.
- Never make visible content depend on timeline callbacks; define positions
  and reveals as functions of time.
- For a storyboard, put `data-duration` (ms) on each frame so the export
  finds the length.
- Keep any player controls outside the exported frame.
- With reduced motion, show a useful still poster and let the viewer start
  playback.

## Sound

Decide voice, music and effects separately, in the beat map. Sound is the
user's choice: their own file, or sound you make in code. When the brief asks
for sound and there is no file, ask once which they want, and write the answer
under Materials and sound in MOTION.md. Never download music or invent an
asset URL.

Made sound uses the cue library, placed on beats from the beat map:
`<audio-cue data-cue="whoosh" data-start="4.2"></audio-cue>` (whoosh, tick,
pop, hit, riser, soft-bed, pulse-bed; `data-volume`, `data-duration`,
`data-pan`), or a `<script type="text/od-sound" data-od-sound>` block that
schedules Web Audio nodes on `ctx` into `out`. Use few cues: one accent per
key transformation and at most one bed. Silence is better than a bed under a
film that has speech, and better than a cue on every cut. A supplied file
must be one the user may use.
Declare the decision with `<meta name="od-motion-audio" content="required">`
or `content="none"`, and place each track as
`<audio src="assets/music.wav" data-start="0" data-duration="15" data-volume="0.3"></audio>`
with local files inside the design's folder. Keep music under speech and put
accents on beats from the beat map, not guessed times. A silent film is fine
when that is the choice; say so.

Spoken words and on-screen speech need captions: pass an SRT or WebVTT file
as `captions` to the export, or mark cues in the page with
`data-od-caption data-start data-duration` (seconds). Keep each cue at or
under 20 characters a second; the export draws them inside the safe area
and writes a `.vtt` beside the video.

## Screen recordings and footage as clips

Put a recording in a frame as
`<video data-od-clip src="assets/demo.mp4" data-in="3" data-out="13" data-rate="2">`
(seconds in the source; `muted` drops its sound). The file must be in the
design's folder: MP4, MOV or WebM, at most 12 clips and 60 s of each source,
never a link. Give the frame `data-duration` equal to
`(data-out − data-in) / data-rate` in ms, or the check warns
`clip-timing-mismatch`. The export shows the clip frame by frame on the
virtual clock, so style the `<video>` like an image (size, `object-fit`,
radius); it is swapped for an image while filming.

Treatments, each timed with motion tokens:

- **Device frame:** wrap the clip in the kit's device shell or a simple
  bezel (`border-radius`, a dark ring, a soft shadow) sized to the screen.
- **Zoom to a region:** scale and translate the clip's wrapper to the
  region over `--motion-slow` with `--ease-standard`, hold while it is read,
  then zoom out the same way. Animate the wrapper, not the video.
- **Cursor highlight:** a soft ring (accent at low opacity) that follows a
  keyframed path on the clip and pulses on each click over `--motion-fast`.
- **Callouts:** a short label in the system's type, with a line to the
  point it names, entering with `--ease-enter` after the zoom lands and
  leaving before the next move. Mark the part viewers must see with
  `data-od-focus` so captions don't cover it.

## Hand off to a video editor

When the user will finish the film in an editor (Descript, CapCut, Premiere
Pro, DaVinci Resolve, Final Cut Pro), mark the parts they may want on their
own track with `data-od-layer="logo"`, `data-od-layer="lower-third"` and
so on, and export `format: "video-package"`. The ZIP holds the MP4, the
captions as `.vtt` and `.srt`, one WAV stem per sound track, one clear MOV
per layer, MOTION.md and a README with a timecoded cue list and import
steps. Tell the user which file to open first; don't offer to send it to
Canva.

## Write MOTION.md

After the first build of a film with three or more beats, write `MOTION.md`
in its folder. It records how this film is built so the next one like it
keeps its structure, in OpenMotion's Motion.md sections (OpenMotion can read
it, and the kit reads theirs). Mark what was observed in a reference, what
you inferred and what you changed on purpose. Name the design system and its
motion tokens; never copy hex values, fonts or raw curves into it.

```markdown
# <Film name> — MOTION.md

## Identity and provenance
- Version 0.1, made <date> with Feima Design. Reference: <file or none> (observed / inferred).

## Brand Kit
Product facts and approved assets the user gave. Colours, type and logo: see the design system.

## Design
Design system: <name> (its DESIGN.md and tokens.css). Motion tokens from the brief's Motion section.

## Narrative grammar
Audience, hook, reveal order, proof and closing beat, one line per shot.

## Visual hierarchy
The focal point of each hold; type scale and negative space.

## Timing and motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Hook | 0 | 3 | cut | --ease-enter | inferred |
| Proof | 3 | 5 | match cut on the card | --ease-standard | inferred |

## Materials and sound
Supplied files, sound made in code, or silent (the user's choice); sync points.

## Invariants
- What must survive a content change (the rhythm, the final 2 second logo hold…).

## Replaceable inputs
- Copy, product, logo, screenshots, aspect; what happens when copy runs long.

## Review
The moments checked (`at`), what still differs, the export used.
```

One row per `data-duration` frame, in page order. The check reports
`motion-doc-drift` when a row's start or length is more than 0.25 s off the
page, so update the table whenever you retime a beat. A reference video's
`MOTION.draft.md` (from `inspect_feima_design_reference_video`) is a first
draft of this file: finish it and save it as `MOTION.md`.

## Check the key moments

A file that plays is not proof the film works. Check the opening, the key
transformation, a transition, a text hold and the ending at the real size
with `check_feima_design_artifact` and `at` (or `filmstrip: true`). Fix the
biggest visible problem, then re-check only the moments it touched. Say what
you looked at; don't claim measurements you didn't make.
