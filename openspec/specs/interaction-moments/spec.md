# interaction-moments Specification

## Purpose

TBD - created by archiving change add-interaction-moments. Update Purpose after archive.

## Requirements

### Requirement: Moments On A Design

`register_feima_design_artifact` SHALL accept a `moments` list and store it in the manifest as `metadata.moments`. Each moment SHALL have an `id`, a `title`, a `viewport` of `desktop` or `phone`, and 1 to 12 steps, each with an `action` of `click`, `hover`, `type`, `scroll`, `wait`, `resize` or `navigate`, a `target` (a `data-od-id` value or a CSS selector) where the action needs one, and an optional `value`. A design SHALL have at most 8 moments. A moment MAY have `fromTask` naming a flow plan task, in which case its steps SHALL be the clicks along that task's shortest path.

#### Scenario: Moment stored
- **WHEN** the agent registers a booking screen with a moment "Book a table" of two clicks and one typed value
- **THEN** the manifest holds the moment under `metadata.moments`

#### Scenario: Too many moments
- **WHEN** the agent passes 9 moments
- **THEN** the register call is refused with a message to keep the main ones

#### Scenario: Moment from a task
- **WHEN** a flow plan has the task "Change plan to Team" and a moment has `fromTask: "Change plan to Team"`
- **THEN** the moment's steps are the clicks along the task's shortest path, and they follow the path when the flow changes

### Requirement: Moment Check

`check_feima_design_artifact` SHALL replay every moment at its viewport and report `moment-target-missing` (error) when a step's target is not on the page, `moment-no-effect` (warning) when a step changes nothing visible and causes no navigation, `moment-console-error` (error) when the page logs an error during the moment, and `moment-expect-failed` (error) when the moment's `expect` does not hold at the end. Each finding SHALL name the moment and the step.

#### Scenario: Dead button in a moment
- **WHEN** a moment clicks "Show menu" and nothing on the page changes
- **THEN** the check reports `moment-no-effect` for that moment's first step

#### Scenario: Renamed element
- **WHEN** an edit removed the element a moment targets
- **THEN** the check reports `moment-target-missing` naming the moment and step

### Requirement: Recorded Moment Clips

`export_feima_design_artifact` with a motion format (`mp4`, `webm` or `gif`) SHALL accept `moment` (one id) or `moments: "all"`, record each moment in real time at its viewport with a visible pointer and a highlight on each target, and write one clip per moment under `exports/moments/` plus a PNG key frame of the moment's last state. Clips SHALL respect the existing 60-second cap and size budget. A moment that fails the moment check SHALL NOT be recorded, and the reply SHALL say why.

#### Scenario: All moments recorded
- **WHEN** a design has 3 passing moments and the export asks for `moments: "all"` as GIF
- **THEN** three GIFs and three key frames are written under `exports/moments/`

#### Scenario: Failing moment skipped
- **WHEN** one of the moments fails with `moment-target-missing`
- **THEN** that moment is not recorded and the reply names it and the finding
