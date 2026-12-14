## ADDED Requirements

### Requirement: Dark Pass When A Dark Scheme Is Declared

`check_feima_design_artifact` SHALL render each page a second time in dark, at the desktop and narrowest phone widths, when the page declares a dark scheme. Pages with no dark scheme SHALL NOT get a second render.

#### Scenario: Light-only landing page
- **WHEN** a page with no dark rules is checked
- **THEN** the check SHALL render it in light only and report no dark findings

#### Scenario: Page with a data-theme dark block
- **WHEN** a page whose tokens include `[data-theme="dark"] { --bg: #111; --fg: #eee; }` is checked
- **THEN** the check SHALL run the dark pass at desktop and phone widths

#### Scenario: Dark rule that changes nothing
- **WHEN** the dark render's background and text colours equal the light render's
- **THEN** the dark pass SHALL report nothing

### Requirement: Dark Scheme Detection And Triggers

A page SHALL count as declaring a dark scheme when a `prefers-color-scheme: dark` media rule, or a `[data-theme="dark"]`, `[data-mode="dark"]` or `.dark` rule, sets a colour or custom property. The dark render SHALL emulate `prefers-color-scheme: dark` and set `data-theme="dark"`, `data-mode="dark"` and the `dark` class on the root element.

#### Scenario: Media query only
- **WHEN** a page's only dark rule is `@media (prefers-color-scheme: dark) { :root { --bg: #111; } }`
- **THEN** the dark render SHALL show `--bg` as `#111`

### Requirement: Colour Checks In Dark

The dark pass SHALL run text contrast, state contrast and chart series contrast, and non-text contrast where available, against the dark render. Its findings SHALL keep their usual codes and carry `scheme: "dark"`.

#### Scenario: Muted text too dim in dark
- **WHEN** a dark block sets `--muted` to a colour with 3:1 on the dark background
- **THEN** the check SHALL report a `contrast` finding with `scheme: "dark"` naming the element

### Requirement: Dark-Only Findings

The dark pass SHALL report `dark-hardcoded-surface` when an element covering at least 10% of the viewport keeps an opaque background with luminance above 0.6 while the page background's luminance is below 0.2. It SHALL report `dark-invisible-asset` when an image or inline SVG of at least 24px has a dominant colour under 1.5:1 against the colour behind it. Both SHALL be warnings.

#### Scenario: Hard-coded white card
- **WHEN** a card sets `background: #ffffff` directly and the page turns dark
- **THEN** the check SHALL report `dark-hardcoded-surface` for the card

#### Scenario: Black logo on dark header
- **WHEN** a black SVG logo sits on a header whose dark background is `#121212`
- **THEN** the check SHALL report `dark-invisible-asset` for the logo

### Requirement: Dark Mode Asked For But Missing

When the design's brief asked for dark mode or a theme switch and the page declares no dark scheme, the check SHALL add an info finding `dark-mode-missing`. Without such a request, no finding SHALL be added.

#### Scenario: Brief asked for a theme switch
- **WHEN** a dashboard briefed "with a dark mode toggle" has no dark rules
- **THEN** the check SHALL report `dark-mode-missing` as info

### Requirement: Dark Screenshots

When the dark pass runs, the check SHALL attach the dark desktop screenshot labelled as dark, and the critic input SHALL include its path.

#### Scenario: Critic sees both schemes
- **WHEN** a design with a dark scheme is critiqued
- **THEN** the critique input SHALL list the light and the dark desktop screenshots

### Requirement: Dark Pass In Site Audit

`audit_feima_design_site` SHALL run the dark pass on audited pages whose site was detected to have a dark theme, and report its findings with `scheme: "dark"`.

#### Scenario: Site with prefers-color-scheme dark
- **WHEN** a site that switches to dark under `prefers-color-scheme: dark` is audited
- **THEN** the report SHALL include any dark-scheme contrast problems, labelled as dark
