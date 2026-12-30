## ADDED Requirements

### Requirement: Source Values Kept

Every import route SHALL write the source values of each element it rebuilds (box, font asked for, stand-in used, size, letter-spacing, line height, alignment, colour) and each page's reference picture to `import-source.json` beside the design. Values measured from a picture SHALL be marked as estimates.

#### Scenario: Canva poster
- **WHEN** a Canva poster whose headline uses a Canva-only font is imported
- **THEN** `import-source.json` records the headline's box, the font name from Canva, the stand-in the kit chose, and its size, letter-spacing and colour

#### Scenario: Picture import
- **WHEN** a PNG poster is rebuilt through the picture route
- **THEN** each element's values in `import-source.json` are marked as estimates

### Requirement: Import Review Tool

The kit SHALL offer `review_feima_design_import`, which renders an imported design, measures each element in the browser and returns every difference from the source values and the reference picture: element, property, original value, rebuilt value, drift and fingerprint. It SHALL write a side-by-side picture per page (original, rebuild, heatmap with numbered marks) to `.checks/`. It SHALL NOT accept any difference unless the call passes a decision for it.

#### Scenario: Letter-spacing drift
- **WHEN** a headline was 0.12em letter-spacing in the source and renders at 0.08em
- **THEN** the review lists the headline, letter-spacing, 0.12em, 0.08em and its fingerprint

#### Scenario: Host without a preview
- **WHEN** the review runs in a chat with no preview
- **THEN** the reply links the side-by-side pictures so the person can see each numbered difference

### Requirement: Original Overlay

Previews SHALL offer an Original overlay for designs with an import origin and a reference picture, with side by side, onion skin with an opacity slider, swipe, and a heatmap with outlines and numbered marks on elements that drifted. The overlay SHALL NOT change the design.

#### Scenario: Onion skin
- **WHEN** the person opens the Original overlay on an imported flyer and moves the slider to 50%
- **THEN** the original shows through the rebuild at half opacity, and the design file is unchanged

### Requirement: Decisions Per Difference

Each difference SHALL offer Accept, Snap to the source value (for position, size, letter-spacing, line height, alignment and colour), and Fix as a comment to the agent; a font stand-in SHALL also offer Use the real font, which adds the supplied font file and reviews again. Decisions SHALL be kept by fingerprint and SHALL reopen when the element changes.

#### Scenario: Snap alignment
- **WHEN** a caption was centred in the source but renders left-aligned and the person picks Snap
- **THEN** the caption is centred and the difference is gone on the next review

#### Scenario: Accepted difference reopens
- **WHEN** the person accepts a 2 px offset on a logo and later the logo is moved
- **THEN** the next review shows the logo's offset again as open

#### Scenario: Real font
- **WHEN** the person supplies the brand's font file for a headline that used a stand-in
- **THEN** the design loads the supplied font, the stand-in is removed, and the font difference closes on the next review

### Requirement: Strictness Profiles

The review SHALL apply a `loose` or `strict` profile with thresholds for offset, size, letter-spacing, line height and colour difference, and whether a font stand-in counts as a difference. Print kinds and designs marked as brand work SHALL default to `strict`; others SHALL default to `loose`. Under `strict`, print exports (print presets, proof PDF, shop hand-off) SHALL wait until every open difference is snapped, fixed or accepted, and SHALL list what is open.

#### Scenario: Print export waits
- **WHEN** a strict-profile A3 poster has one open font stand-in and the agent asks for a print-ready PDF
- **THEN** the export does not run and the reply names the open difference

#### Scenario: Loose social post
- **WHEN** a loose-profile Instagram post has a 3 px offset within the loose threshold
- **THEN** the review does not list it as open and exports run

### Requirement: Review Record

The kit SHALL keep `metadata.importReview` with the profile, the review time and every difference with its decision, and export hand-offs and design history SHALL list accepted differences.

#### Scenario: Hand-off lists sign-off
- **WHEN** a reviewed poster is exported for a print house
- **THEN** the hand-off lists the differences the person accepted

### Requirement: Honest Import Replies

Every import reply SHALL call the result a reconstruction, list font stand-ins first, and point to the review. A picture import reviewed under `strict` SHALL say that values are estimates and that the source file is a better start. Agents SHALL ask the person about open differences in `strict` and SHALL NOT accept them on the person's behalf.

#### Scenario: Stand-ins named first
- **WHEN** a PDF import used two stand-in fonts
- **THEN** the reply names both stand-ins before anything else and offers the review
