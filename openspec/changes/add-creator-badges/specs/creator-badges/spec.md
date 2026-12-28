## ADDED Requirements

### Requirement: Earned Badges
A creator SHALL have these badges, worked out at each build from the community designs the gallery lists: **First design** with one or more designs, **10 designs** with ten or more, **Featured** with a featured design, and **Remixed** when a listed design by another creator has one of theirs in its chain. Link-only and removed designs SHALL count for nothing.

#### Scenario: Ten designs, one of them link-only
- **WHEN** a creator has nine listed designs and one link-only design
- **THEN** they SHALL have First design and not 10 designs

#### Scenario: Remixing your own design
- **WHEN** the only remix of a creator's design is by the same creator
- **THEN** they SHALL NOT have Remixed

### Requirement: Badges on the Creator's Page
A creator's page SHALL show their badges under their details, and nothing in their place without any. Choosing one SHALL open a panel with its picture, name and how it is earned. `profile.json` SHALL list the same badges.

#### Scenario: Creator with one design
- **WHEN** a visitor opens the page of a creator with one listed design
- **THEN** it SHALL show First design, and choosing it SHALL say how it was earned

### Requirement: Badges on GitHub
Each badge's panel SHALL have a **Copy for GitHub** button that copies one line of Markdown: a picture with the badge's name, linked to the creator's page. The picture SHALL load no font, script or other file, and SHALL be readable on light and dark pages. A badge picture's address SHALL NOT change once published.

#### Scenario: Pasting it in a profile
- **WHEN** a creator pastes the line into their profile's README
- **THEN** the README SHALL show the badge with its name, and choosing it SHALL open their page
