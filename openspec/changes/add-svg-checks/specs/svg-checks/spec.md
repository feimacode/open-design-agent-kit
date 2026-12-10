## ADDED Requirements

### Requirement: SVG File Checks

The check SHALL report for every SVG design and every SVG export: `svg-unsafe` and `svg-no-viewbox` as errors; `svg-no-title`, `svg-raster-embedded`, `svg-size` and `svg-nodes` as warnings; `svg-precision` as information.

#### Scenario: Linked font
- **WHEN** an SVG design links an outside stylesheet for its font
- **THEN** the check reports `svg-unsafe` naming the link

#### Scenario: Heavy web logo
- **WHEN** a logo exported with the `web` profile is 350 KB
- **THEN** the export returns `svg-size` with the size and the 200 KB guide

### Requirement: Small-Size Legibility

Logos, marks and icons SHALL be rendered at 16 and 32 px and compared with a large render scaled down, and the check SHALL report `svg-small-detail` when strokes or gaps fall under 1 px at 16 px or details merge.

#### Scenario: Thin wordmark as favicon
- **WHEN** the favicon holds a wordmark with 0.4 px strokes at 16 px
- **THEN** the check reports `svg-small-detail` and suggests the symbol-only mark

### Requirement: Target Profile Checks

An SVG export SHALL be checked against its profile and report `svg-profile-text`, `svg-profile-paint` and `svg-profile-style` for features the target drops or wants changed.

#### Scenario: Gradient for Canva
- **WHEN** a logo with a gradient is exported with the `canva` profile
- **THEN** the export returns `svg-profile-paint` naming the gradient

### Requirement: Logo Pack Checks

The check SHALL report `logo-one-colour` when the one-colour version uses more than one colour, `logo-reversed-contrast` when the reversed version falls under 4.5:1 on its ground, and `logo-mark-shape` when the mark is not square within 10%.

#### Scenario: Reversed version too faint
- **WHEN** the reversed logo is mid-grey on a dark ground at 3:1
- **THEN** the check reports `logo-reversed-contrast` with the measured ratio

### Requirement: Icon Set Checks

The check SHALL report `icon-stroke-mismatch` for icons off the set's stroke width or cap, `icon-off-grid` for coordinates off the half-unit grid, and `icon-optical-size` for icons whose ink area falls outside the set's keyline range.

#### Scenario: One icon too bold
- **WHEN** one icon in a 1.5-stroke set uses 2
- **THEN** the check reports `icon-stroke-mismatch` naming that icon

### Requirement: SVG Rules in the Catalogue

Every SVG check code SHALL have a quality rule entry with its principle, severity and fix, and the critic SHALL judge SVG designs from the stage's small-size render as well as the large one.

#### Scenario: Rule listed
- **WHEN** the quality rules are listed
- **THEN** each `svg-*`, `logo-*` and `icon-*` code appears with its fix
