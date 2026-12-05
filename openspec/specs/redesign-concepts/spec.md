# redesign-concepts Specification

## Purpose

TBD - created by archiving change add-redesign-concepts. Update Purpose after archive.

## Requirements

### Requirement: Redesign Input On Explorations

`prepare_feima_design_exploration` SHALL accept `redesign: { site, owned }`. With it, each direction's instructions SHALL include the redesign section the brief builds: the site's own words from `content.json`, the copy-edit rule, the audit problems to fix when an audit exists, and the concept ribbon unless `owned` is true.

#### Scenario: Real content in every concept
- **WHEN** an exploration of a restaurant site runs with `redesign`
- **THEN** every direction's instructions list the site's hours, menu items and phone number from `content.json`

#### Scenario: No content inventory
- **WHEN** `redesign` names a site with no `content.json`
- **THEN** the call is refused with a message to run extraction with `content: true` first

### Requirement: Pitch Range

With `redesign` and no `directionIds` or custom directions, the exploration SHALL plan the directions `keep`, `refresh` and `bold` (or `keep` and `bold` when `count` is 2), each with its defined scope of change.

#### Scenario: Default three concepts
- **WHEN** the agent prepares a redesign exploration with no directions named
- **THEN** the plan holds `keep`, `refresh` and `bold`

### Requirement: Concepts Are Redesigns

Each concept SHALL register as a redesign of the site, so the redesign checks and the before/after page apply to it. `compare_feima_design_exploration` SHALL report `concepts-too-similar` when `keep` and `bold` differ in colour only, and `concept-audit-open` for each concept that leaves an audit error unfixed.

#### Scenario: Bold that only recolours
- **WHEN** the `bold` concept keeps the `keep` layout and changes only colours
- **THEN** the comparison reports `concepts-too-similar`
