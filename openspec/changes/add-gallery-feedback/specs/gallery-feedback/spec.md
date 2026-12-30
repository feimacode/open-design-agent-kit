## ADDED Requirements

### Requirement: Comments on Gallery Pages
Design and creator pages SHALL offer comments and reactions stored in GitHub Discussions in a separate gallery repository, mapped by the design's or creator's id, and SHALL load nothing from giscus or GitHub until the visitor asks to show comments.

#### Scenario: Opening a design page
- **WHEN** a visitor opens a design page and doesn't choose Show comments
- **THEN** the page SHALL make no request to giscus or GitHub

#### Scenario: Renamed design
- **WHEN** a design's page address changes but its id doesn't
- **THEN** it SHALL keep its discussion

### Requirement: Critique Requests
A creator SHALL be able to ask for critique on a design; its page SHALL say so and its discussion SHALL start with the critic's rubric verdict.

#### Scenario: Asking for critique
- **WHEN** a design with `"critique": true` is listed
- **THEN** its discussion SHALL have a first comment with the critic's verdict and fixes, posted by the gallery's Action
