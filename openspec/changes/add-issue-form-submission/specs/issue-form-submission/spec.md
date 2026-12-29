## ADDED Requirements

### Requirement: Submit by Issue Form
The repository SHALL have an issue form where a person attaches a design as a zip and fills in its details, and an Action that turns a valid submission into a pull request credited to the issue's author.

#### Scenario: Valid submission
- **WHEN** a person submits the form with a design that passes the community check
- **THEN** a pull request SHALL be opened with the design under `community/designs/`, a creator file for their GitHub id, and a `Co-authored-by` line for them, and the issue SHALL link to it

#### Scenario: Failed check
- **WHEN** the design fails the community check
- **THEN** the issue SHALL get a comment listing each failure and its fix, and no pull request SHALL be opened

### Requirement: Safe Unpacking
The Action SHALL refuse a zip with paths outside the design folder, links, or more than the size limits, before writing any file.

#### Scenario: Path outside the folder
- **WHEN** the zip holds `../../.github/workflows/x.yml`
- **THEN** the Action SHALL refuse it and write nothing

### Requirement: Retry
Editing the issue, or a `/retry` comment by its author or a maintainer, SHALL run the Action again and update the same pull request.

#### Scenario: Fixed zip
- **WHEN** the author attaches a fixed zip and comments `/retry`
- **THEN** the existing pull request SHALL be updated rather than a new one opened
