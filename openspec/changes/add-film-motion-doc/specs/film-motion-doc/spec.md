## ADDED Requirements

### Requirement: Motion Document per Film

A motion design MAY have a `MOTION.md` in its folder. It SHALL use OpenMotion's Motion.md sections: Identity and provenance, Brand Kit, Design, Narrative grammar, Visual hierarchy, Timing and motion, Materials and sound, Invariants, Replaceable inputs and Review. Its Design and Brand Kit sections SHALL point at the active design system instead of repeating its values. Motion skills SHALL write it after the first build of a film with three or more beats.

#### Scenario: Launch film
- **WHEN** the agent builds a 20 second launch film with five beats in the Pennyflow design system
- **THEN** the folder SHALL contain a MOTION.md whose Design section names Pennyflow, with no hex values copied from it

### Requirement: Shot Table

The Timing and motion section of MOTION.md SHALL hold a shot table with at least the columns Shot, Start (s), Length (s), Transition and Easing, one row per beat, where Easing names a motion token.

#### Scenario: Five beats
- **WHEN** a film with five `data-duration` frames has a MOTION.md
- **THEN** its shot table SHALL have five rows whose Easing cells name motion tokens such as `--ease-enter`

### Requirement: Motion Document Checks

`check_feima_design_artifact` SHALL read a design's MOTION.md shot table and report `motion-doc-drift` (warning) for each shot whose start or length differs from the matching `data-start`/`data-duration` frame by more than 0.25 seconds, and `motion-doc-missing` (info) for an animated design with three or more beats and no MOTION.md. A shot table that can't be parsed SHALL be reported as `motion-doc-unreadable` with the line number.

#### Scenario: Retimed beat
- **WHEN** MOTION.md says shot 3 starts at 8.0 s and the page's third frame starts at 8.6 s
- **THEN** the check SHALL report `motion-doc-drift` for shot 3 with the 0.6 s difference

### Requirement: Draft From a Reference

`inspect_feima_design_reference_video` SHALL write `MOTION.draft.md` beside `facts.json`, with one shot row per detected cut, the measured starts and lengths, and every row marked as observed. The brief for that `referenceId` SHALL tell the agent to complete the draft (transitions, invariants, replaceable inputs) and save it as the film's MOTION.md before building.

#### Scenario: Three-shot reference
- **WHEN** a reference with cuts at 4.0 s and 9.5 s and a length of 15 s is inspected
- **THEN** MOTION.draft.md SHALL list three shots starting at 0, 4.0 and 9.5 seconds, each marked observed

### Requirement: Motion Document in Remixes and Briefs

When an example or design with a MOTION.md is remixed or edited, `prepare_feima_design_brief` SHALL include it, list its Invariants as rules to keep, and list its Replaceable inputs as what to change or ask for. Video export results SHALL name the MOTION.md when one exists.

#### Scenario: Remix a motion example
- **WHEN** a motion example whose MOTION.md lists "keep the final 2 second logo hold" is remixed for another brand
- **THEN** the brief SHALL state that rule and list the example's replaceable inputs
