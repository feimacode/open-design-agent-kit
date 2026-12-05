## ADDED Requirements

### Requirement: Derived Readable Pairs

Resolving a design system's tokens SHALL append `--success-on`, `--warn-on` and `--danger-on`, each with at least 4.5:1 contrast on its fill, and `--accent-text`, `--success-text`, `--warn-text` and `--danger-text`, each with at least 4.5:1 contrast on both `--bg` and `--surface`. A declared name SHALL keep its value when it meets the bar. Vendored token files and the token schema SHALL NOT change.

#### Scenario: Yellow warning used as text
- **WHEN** a system's `--warn` has 1.9:1 contrast on its white `--bg`
- **THEN** `--warn-text` SHALL have the same hue and at least 4.5:1 on `--bg` and `--surface`, and `--warn` SHALL be unchanged

### Requirement: Hue-Preserving Adjustment

A derived or replaced colour SHALL be the original adjusted in OKLCH lightness, keeping its hue, or white or near-black when either is closer to the original while meeting the bar.

#### Scenario: Blue link on white
- **WHEN** a system's accent is a light blue with 2.8:1 on white
- **THEN** `--accent-text` SHALL be a darker blue of the same hue at 4.5:1 or more

### Requirement: Failing Accent Pair Replaced

When a system's `--accent-on` has less than 4.5:1 contrast on `--accent`, the resolved `--accent-on` SHALL be replaced by a colour that reaches 4.5:1, the declared value SHALL be kept as `--accent-on-declared`, and the result SHALL list `--accent-on` as adjusted. A passing `--accent-on` SHALL be kept as declared.

#### Scenario: White on a pale accent
- **WHEN** a system declares `--accent: #7dd3fc` and `--accent-on: #ffffff`
- **THEN** the resolved `--accent-on` SHALL reach 4.5:1 on the accent, `--accent-on-declared` SHALL be `#ffffff`, and the design-system preview SHALL mark the swatch as adjusted

#### Scenario: Every bundled system
- **WHEN** the tokens of all bundled systems are resolved
- **THEN** every pair SHALL reach 4.5:1 in light values, and in dark values when present

### Requirement: Dark Values

Token parsing SHALL read a dark block declared as `@media (prefers-color-scheme: dark)`, `[data-theme="dark"]`, `[data-mode="dark"]` or `.dark`, without changing the light values. When a system has no dark block, dark colour roles SHALL be derived by mirroring the lightness of the background, surface and foreground in OKLCH, and adjusting the accent and status colours to at least 3:1 against the dark background; every readable pair SHALL then be derived again against the dark values.

#### Scenario: System with its own dark block
- **WHEN** a system's `tokens.css` declares `[data-theme="dark"] { --bg: #0b0b0c; }`
- **THEN** the dark `--bg` SHALL be `#0b0b0c` and the light `--bg` SHALL be unchanged

### Requirement: Dark Mode Only When Asked

The token CSS written for a design SHALL include a dark block only when the brief or the design system asks for dark mode or a theme switch, or the system's `DESIGN.md` describes a dark look; otherwise it SHALL contain light values only.

#### Scenario: Ordinary landing page
- **WHEN** a landing page is briefed with no mention of dark mode on a light system
- **THEN** its token CSS SHALL have no dark block

### Requirement: Pairs In The Brief And Exports

The brief's colour section SHALL name the pair to use for text on the accent and on status fills, and the colour for status text and links. `export_feima_design_design_system`, the Claude Design build and the design-system preview SHALL include the pairs and, when present, the dark values.

#### Scenario: Export a system with derived dark values
- **WHEN** a system with derived dark values is exported
- **THEN** the export SHALL include both the light and the dark colour roles and every pair
