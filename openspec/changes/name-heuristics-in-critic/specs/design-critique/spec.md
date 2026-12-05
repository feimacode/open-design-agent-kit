## ADDED Requirements

### Requirement: Named Heuristics In The Rubric

The critique rubric SHALL list, for each area, the usability heuristics the critic looks for, drawn from Nielsen's ten heuristics and the Laws of UX, and every host's critic SHALL receive the same rubric text.

#### Scenario: Rubric sync
- **WHEN** the rubric source changes and the sync script runs
- **THEN** every host's critic agent and critique skill SHALL contain the heuristics list

### Requirement: Heuristics For Hierarchy, Layout And Copy

The rubric SHALL name, under purpose and hierarchy, aesthetic and minimalist design, Hick's law, the Von Restorff effect and recognition rather than recall; under layout and rhythm, proximity and common region; under copy, match between the system and the real world.

#### Scenario: Competing actions
- **WHEN** a first screen offers five equally styled buttons
- **THEN** the critic's finding SHALL be under `purpose-hierarchy` and MAY name Hick's law

### Requirement: Heuristics For States, Task And Fit

The rubric SHALL name, under states, visibility of system status and helping users recognise and recover from errors; under task, user control and freedom, error prevention and Fitts's law; under fit, consistency and standards.

#### Scenario: Missing way back
- **WHEN** a checkout flow's confirmation screen has no back or cancel control
- **THEN** the critic's finding SHALL be under `task` and MAY name user control and freedom

### Requirement: Heuristic On Findings

A critique finding MAY include a `heuristic` naming one heuristic from the rubric; the critique record SHALL keep it when present and drop any value not in the rubric's list. Plain-words second opinions SHALL NOT show heuristic names.

#### Scenario: Unknown heuristic
- **WHEN** the critic returns a finding with `heuristic: "vibes"`
- **THEN** the stored critique SHALL keep the finding without the `heuristic` field
