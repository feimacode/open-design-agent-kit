## ADDED Requirements

### Requirement: Gallery Preview Skill
The kit SHALL have a skill that, when someone asks how a design will look in the gallery or whether it is ready to share, runs the design check and the critic and shows the Gallery view. The share skill SHALL run it before it asks to open a pull request.

#### Scenario: Asking before sharing
- **WHEN** a designer asks "is this ready for the gallery?"
- **THEN** the agent SHALL show the Gallery view and the readiness list, and offer to fix what failed

#### Scenario: Sharing straight away
- **WHEN** a designer asks to share a design that has never been previewed
- **THEN** the agent SHALL show the Gallery view first and ask before opening the pull request

### Requirement: Gallery View
The Gallery view SHALL show the design's card with its type label and community badge, its design page, the creator's page with the design added, the badge the creator would earn, and what Share gives for each app. The card SHALL use the same type labels as the gallery's grid, from one shared list.

#### Scenario: Same labels as the site
- **WHEN** a poster is previewed
- **THEN** its card SHALL carry the Community badge and the label the gallery's grid gives posters

### Requirement: Readiness List
The view SHALL list each rule of "Create for the gallery" as passed, failed or not checked here, with the fix for each failure. A design with a failed rule SHALL NOT be called ready.

#### Scenario: Picture without a source
- **WHEN** a design has a picture that IMAGES.md doesn't list
- **THEN** the list SHALL show that rule as failed and name the picture

### Requirement: Preview Without an Assistant
The gallery SHALL have a page where a visitor drops a design's folder and sees its card, its page and the rules the browser can check, without uploading anything. Each pull request that changes a community design SHALL get one comment with the readiness list for each changed design, updated on each push, posted by a workflow that never runs the submission's code.

#### Scenario: Dropping a folder
- **WHEN** a visitor drops a design folder on the try page
- **THEN** the page SHALL show the card, the page and the readiness list, and the design SHALL load nothing from another site

#### Scenario: Pull request
- **WHEN** a pull request adds a community design
- **THEN** it SHALL get a comment listing each rule for that design, passed, failed with its fix, or for the author and the reviewer
