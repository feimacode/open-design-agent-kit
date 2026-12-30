## ADDED Requirements

### Requirement: Try It Panel
A design page SHALL show a Try it panel for designs with template slots, letting a visitor change the slotted words, colours and photo and see the design change in the page, without uploading anything.

#### Scenario: Changing the headline
- **WHEN** a visitor types a new headline in the panel
- **THEN** the design on the page SHALL show it at once and no request SHALL carry it

#### Scenario: No slots
- **WHEN** a design has no slots
- **THEN** the page SHALL show no panel

### Requirement: Carrying Changes On
Open in Claude and Remix SHALL carry the visitor's changed words and colours, and the remix SHALL start with them applied.

#### Scenario: Remix after trying
- **WHEN** a visitor changes the headline and chooses Remix
- **THEN** the remixed design SHALL have the new headline
