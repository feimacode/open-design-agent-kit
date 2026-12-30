Roadmap area: Design systems

## Why

A motion design in the kit has its colours, type and motion tokens from the design system, but nothing records how one film is built: its hook, shot order, holds, transitions and sound cues, or what must stay when the content changes. Without that, "make another one like this for our new product" means the agent reads the HTML and guesses. OpenMotion (nexu-io/openmotion, Apache 2.0) writes this down as Motion.md, a Markdown file per film, and ships 300+ of them as recreation guides. Iven chose (doc comment, 25 December 2026) to follow OpenMotion's format for now, so a kit film's `MOTION.md` can be read by OpenMotion and the other way round.

From the motion gap study (25 December 2026), recommendation 1.

### What the kit already has (checked 25 December 2026, on dev)

| Existing piece | What it does | Reuse here |
|---|---|---|
| Motion vocabulary (`generation/motionVocabulary.ts`) | Derived durations and easings per design system | MOTION.md names tokens, never raw values |
| HyperFrames markup (`data-start`, `data-duration` frames) | Beat timing inside the page | The shot list is read from and checked against it |
| `inspect_feima_design_reference_video` | Cuts, frames, contact sheet, audio of a supplied file | Fills a first MOTION.md draft for a reference |
| `prepare_feima_design_brief` Motion section | Vocabulary and rules for animating skills | Includes the film's MOTION.md when one exists |
| `check_feima_design_artifact` with `referenceId` | Timing drift against reference cuts | Same drift check against the shots in MOTION.md |

## What Changes

- **`MOTION.md` beside each motion design**, in OpenMotion's Motion.md sections: Identity and provenance, Design (a link to the active design system, not copied values), Narrative grammar, Visual hierarchy, Timing and motion (one row per shot with start, hold, transition and easing token), Materials and sound, Invariants, Replaceable inputs, Review. Observations from a reference, inferred choices and deliberate changes are marked apart, as OpenMotion asks.
- **Brand facts stay in the design system.** Where OpenMotion keeps a Brand Kit section, the kit writes a short Brand Kit section that points at the design system's `DESIGN.md` and the product facts the user gave. Colours and fonts are not repeated.
- **Written by the agent, kept in step by the kit.** Motion skills write it after the first build. `check_feima_design_artifact` reads its shot table and warns `motion-doc-drift` when a shot's start or length differs from the page's `data-start`/`data-duration` by more than 0.25 s, and `motion-doc-missing` (info) for a film with three or more beats and no MOTION.md.
- **Draft from a reference.** `inspect_feima_design_reference_video` writes `.open-design/.references/<id>/MOTION.draft.md` with one shot per detected cut, marked as observed; the brief tells the agent to finish it before building.
- **Read on remix.** Remixing an example or an earlier film that has a MOTION.md puts it in the brief, with its Invariants as rules and its Replaceable inputs as the list of things to ask for or change.
- **Carried by exports.** Video exports list MOTION.md in the result; the hand-off ZIP in add-video-editor-handoff includes it.

Not in this change: a MotionHub-format look file (MotionHub's MOTION.md describes a reusable look, not one film; a later option is to write one from each design system), automatic import of OpenMotion's hosted library, the Motion Package v0.2 manifest.

## Capabilities

### New Capabilities
- `film-motion-doc`: a per-film MOTION.md in OpenMotion's format, written by motion skills, checked against the page, drafted from a reference and read on remix.

### Modified Capabilities
- None. The reference-video tool gains a draft file, described in the new capability.

## Impact

- Core: `generation/motionDoc.ts` (parse the shot table, write a draft), brief composition, `export/motion/filmChecks.ts` (two findings), reference inspection.
- Skills: the HyperFrames recipe, the main skill's motion lines, the film craft doc (a MOTION.md template); NOTICE credit for OpenMotion's format.
- Docs: tools reference, CHANGELOG, ROADMAP.
