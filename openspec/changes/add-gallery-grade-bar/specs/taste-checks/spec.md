## ADDED Requirements

### Requirement: Light Range Check
The page and card checks SHALL report `value-range` when, on the desktop screenshot (or the card), the spread of CIE L* between the 5th and 95th percentile of visible pixels is below a named constant (initially 45). The finding SHALL give the measured spread and suggest a lighter light or a darker dark from the design system.

#### Scenario: All mid-tones
- **WHEN** a poster's pixels span L* 30 to 62 between the 5th and 95th percentile
- **THEN** the check SHALL report `value-range` with the spread 32

#### Scenario: Deliberately low-key design
- **WHEN** the root element has `data-od-allow="value-range"`
- **THEN** the check SHALL NOT report `value-range`

### Requirement: Palette Harmony Check
When a design system is active, the checks SHALL report `palette-harmony` for each rendered colour that covers at least 2% of the viewport or card, has a chroma of 10 or more, and is more than 20° of hue from every hue in the design system's colour tokens. The finding SHALL name the colour, its area and the nearest design-system colour.

#### Scenario: Off-palette panel
- **WHEN** a landing page on a warm design system has a teal panel covering 8% of the viewport and no teal token
- **THEN** the check SHALL report `palette-harmony` naming the teal, 8%, and the nearest token

#### Scenario: Neutral greys
- **WHEN** a page uses greys with chroma under 10 that aren't tokens
- **THEN** the check SHALL NOT report `palette-harmony` for them

### Requirement: Missing Imagery Check
For posters, social posts, landing pages, prototypes and menus, the checks SHALL report `missing-imagery` when no `img`, `picture`, CSS background image or inline SVG illustration covers at least 15% of the first viewport or the card.

#### Scenario: Text-only poster
- **WHEN** a poster has only type and a gradient fill
- **THEN** the check SHALL report `missing-imagery`

#### Scenario: Document
- **WHEN** an RFC page has no image
- **THEN** the check SHALL NOT report `missing-imagery`

### Requirement: New Taste Codes Are Warnings
`value-range`, `palette-harmony` and `missing-imagery` SHALL have severity `warning`, SHALL never fail an export or registration, SHALL honour `data-od-allow`, and SHALL appear in the quality-rule catalogue tagged `taste`. On live sites in the site audit they SHALL be notes until a calibration run shows they rarely fire on hand-made sites.

#### Scenario: Export with a taste warning
- **WHEN** a poster with a `missing-imagery` warning is exported to PDF
- **THEN** the export SHALL succeed
