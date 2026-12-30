## ADDED Requirements

### Requirement: Wanted Page
The gallery SHALL have a Wanted page listing each open issue labelled `gallery designs wanted` as a brief, with the gallery designs that answer it.

#### Scenario: Brief with two takes
- **WHEN** two listed designs have `"answers": 401`
- **THEN** the brief for issue 401 SHALL show both, newest first

#### Scenario: Brief closed
- **WHEN** a maintainer closes a brief's issue
- **THEN** it SHALL move to Past briefs with its takes at the next build

### Requirement: Answering a Brief
A community design MAY name the brief it answers with `answers`; the check SHALL refuse a number that isn't a labelled issue, and its design page SHALL link to the brief.

#### Scenario: Wrong number
- **WHEN** `answers` names an issue without the label
- **THEN** the community check SHALL fail with that reason
