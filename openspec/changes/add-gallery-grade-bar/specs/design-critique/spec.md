## ADDED Requirements

### Requirement: Visual-Appeal Area
The critique rubric SHALL include a `visual-appeal` area that looks for picture (a photo or illustration that carries the design, not stock- or generated-looking), light (a clear light and dark, no muddy mid-tones), palette (a lead colour, a support and a small accent), depth (layered image, shape and type) and finish. Outside gallery candidates it SHALL be judged like any other area, with no score.

#### Scenario: Ordinary design
- **WHEN** the critic runs on a user's landing page without the gallery flag
- **THEN** it SHALL return no `appeal` score, and MAY report `visual-appeal` findings

### Requirement: Appeal Score for Gallery Candidates
When `critiqueInput.gallery` is true, the critique SHALL also return `appeal`, a whole number from 1 to 5, and SHALL read the kind's reference board.

#### Scenario: Gallery candidate
- **WHEN** the critic runs with `critiqueInput.gallery` true on a poster
- **THEN** it SHALL return a verdict, at most five findings and an `appeal` score from 1 to 5

### Requirement: Appeal Caps the Verdict for Gallery Candidates
For a gallery candidate, an `appeal` score below 4 SHALL make the verdict at least `polish`, and the findings SHALL include at least one `visual-appeal` fix.

#### Scenario: Dim poster
- **WHEN** a gallery candidate scores `appeal` 3 because it is all mid-grey with no picture
- **THEN** the verdict SHALL be `polish` or `rework`, with a `visual-appeal` finding that says what to change

### Requirement: Appeal in the Critique Record
`metadata.critique` SHALL store `appeal` when present, within the existing 4 KB limit.

#### Scenario: Register with a critique
- **WHEN** the agent registers a gallery candidate with a critique that has `appeal` 4
- **THEN** `metadata.critique.appeal` SHALL be 4
