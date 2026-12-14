## ADDED Requirements

### Requirement: Line Length Check

The page preflight SHALL report a `line-length` warning, once per page with a count, when a paragraph of running text of at least two lines averages more than 90 characters per line at the desktop viewport. It SHALL run on pages, app screens, sites and dashboards.

#### Scenario: Full-width paragraph
- **WHEN** a landing page's body paragraph runs 130 characters per line at 1440 px wide
- **THEN** the check SHALL report one `line-length` warning for the page

### Requirement: Leading Check

The page preflight SHALL report a `leading` warning when body text has a line height below 1.3 or above 1.9 times its font size, or a heading above 32 px has a line height above 1.4 times its size.

#### Scenario: Cramped body text
- **WHEN** 16 px body text has an 18 px line height
- **THEN** the check SHALL report a `leading` warning naming the element

### Requirement: Spacing Scale Check

When a page declares `--space-*` tokens, the page preflight SHALL report a `spacing-scale` warning, once per page, when section or component padding, margin or gap values are more than 2 px from every step, naming the three most common off-scale values and their nearest steps. Pages without `--space-*` tokens SHALL get no such finding.

#### Scenario: Off-scale padding
- **WHEN** a page declares `--space-4: 16px` and `--space-6: 24px` and its cards use 19 px padding
- **THEN** the check SHALL report a `spacing-scale` warning naming 19 px and its nearest step

#### Scenario: Page without spacing tokens
- **WHEN** a page declares no `--space-*` tokens
- **THEN** no `spacing-scale` finding SHALL be reported

### Requirement: Accent Count Check

The page preflight SHALL report an `accent-count` warning when more than three separate elements in one viewport-high band are filled or bordered with the `--accent` colour.

#### Scenario: Accent everywhere
- **WHEN** the first screen has five buttons and badges filled with the accent
- **THEN** the check SHALL report an `accent-count` warning for that band

### Requirement: Card And Heading Taste Tells

The page preflight SHALL report, as warnings with named thresholds: `gradient-text` (heading text painted with `background-clip: text`), `nested-cards` (a card-like box directly inside another), `icon-tile-stack` (an icon in a tinted rounded tile above a heading, three or more times in a section), `hero-eyebrow-chip` (a pill label directly above the first-screen heading) and `kicker-above-heading` (a small uppercase letter-spaced line above a heading in three or more sections).

#### Scenario: Gradient headline
- **WHEN** a hero `h1` uses `background-clip: text` with a linear gradient
- **THEN** the check SHALL report a `gradient-text` warning naming the heading

### Requirement: Shadow And Spacing Taste Tells

The page preflight SHALL report `hard-offset-shadow` when three or more elements have a zero-blur shadow with a non-zero offset, and `monotonous-spacing` when five or more sections share identical vertical padding.

#### Scenario: Same padding everywhere
- **WHEN** a page has six sections, each with 96 px top and bottom padding
- **THEN** the check SHALL report one `monotonous-spacing` warning

### Requirement: Colour And Type Taste Tells

The page preflight SHALL report these warnings: `gray-on-color` (grey text on a saturated background), `italic-serif-display` (the first-screen heading in an italic serif), `overused-font` (display or body font is Inter, Roboto, Arial, Open Sans or the system UI stack) and `cream-palette` (page background with high lightness, low chroma and hue 60 to 100 degrees).

#### Scenario: Font from the design system
- **WHEN** the chosen design system's `--font-body` is Inter and the page uses it
- **THEN** no `overused-font` finding SHALL be reported

### Requirement: Token Choices Exempt Font And Background Tells

`overused-font` and `cream-palette` SHALL NOT fire when the font or background comes from a token: the chosen design system's, or one the page declares on `:root`.

#### Scenario: Cream set in place
- **WHEN** a page sets `body{background:#f6f1e7}` with no background token of that value
- **THEN** the check SHALL report `cream-palette`

### Requirement: Copy Taste Tells

The page preflight SHALL report `em-dash-overuse` when English body copy has more than one em dash per 100 words, and `marketing-buzzword` when headings and buttons contain two or more phrases from a fixed English list (for example "seamless", "unlock", "supercharge", "revolutionize"). Both SHALL be skipped on pages whose language is not English.

#### Scenario: Non-English page
- **WHEN** a page's `lang` is `zh`
- **THEN** `em-dash-overuse` and `marketing-buzzword` SHALL NOT run

### Requirement: Tells Follow Existing Taste Rules

The new tells and rhythm checks SHALL never fail an export or a registration, SHALL be suppressed by `data-od-allow` listing their code, and SHALL be dropped by the agent when the brief or design system asks for the look.

#### Scenario: Editorial brief
- **WHEN** the brief asks for an italic serif headline and the page carries `data-od-allow="italic-serif-display"` on the heading
- **THEN** no `italic-serif-display` finding SHALL be reported

### Requirement: Live Sites Report Notes Until Calibrated

In `audit_feima_design_site`, the new taste tells and the rhythm checks SHALL be reported as notes, not findings, until a taste calibration run that includes them has been recorded and they flag at most 5% of the hand-made calibration sites.

#### Scenario: Before calibration
- **WHEN** a live site uses a gradient headline and no calibration includes `gradient-text`
- **THEN** the audit report SHALL list it as a note and not among the top findings

### Requirement: Steering Reads Rhythm Findings

The `polish` verb's direction check SHALL count fewer `spacing-scale` or `leading` findings in the edited part as movement in the asked direction, and the `quieter` verb SHALL count fewer `accent-count` findings the same way.

#### Scenario: Polish fixes spacing
- **WHEN** a section had two off-scale spacing values and after `polish` has none, with no other visible change
- **THEN** the edit SHALL NOT be reported as `edit-no-effect`
