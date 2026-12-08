## ADDED Requirements

### Requirement: Proof Step

The kit SHALL offer a proof step for print designs that returns preflight findings grouped by page and side, each with its location, a plain-language reason and a proposed fix. The proof step SHALL NOT change the design itself.

#### Scenario: Text in the bleed
- **WHEN** a poster's phone number sits 1 mm from the trim and the proof runs
- **THEN** the finding names the element, says it may be cut, and proposes moving it inside the safe area

### Requirement: Proof View

Previews SHALL show proof findings as numbered marks on the page with print guides on. Each finding SHALL offer Fix, which sends the fix to the agent as a comment, and Ignore, which records the decision so the same finding is not shown again while the element is unchanged.

#### Scenario: Ignored finding stays ignored
- **WHEN** the person ignores a small-type finding on a footnote and the proof runs again with the footnote unchanged
- **THEN** that finding is not shown

### Requirement: Proofreading Flags

The proof SHALL flag names, dates, emails, phone numbers, URLs and handles that disagree with the brief, the brand facts or each other, as information for a person to confirm, and SHALL NOT change them.

#### Scenario: Wrong weekday
- **WHEN** a flyer says "Thursday 12 March 2027", which is a Friday
- **THEN** an info finding asks the person to confirm the date, and the text is not changed

### Requirement: Proof PDF

The kit SHALL export a proof PDF with every page and side at 100% scale where it fits on A4 or Letter, with crop marks, a proof watermark outside the trim, a page and side label and a list of open findings. Pieces too large SHALL be tiled or scaled, with the scale printed.

#### Scenario: A5 flyer proof
- **WHEN** the agent exports a proof of a double-sided A5 flyer
- **THEN** the PDF has two A4 pages labelled front and back, each flyer at 100% with crop marks

### Requirement: Proof Approval

Accepting a proof SHALL record the design's revision. A later print export SHALL say whether the proof was approved for the current revision or the design changed since.

#### Scenario: Changed after approval
- **WHEN** the person accepts the proof, the agent then edits the headline and a print export runs
- **THEN** the export result says the design changed since the approved proof

