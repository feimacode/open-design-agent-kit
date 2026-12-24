## ADDED Requirements

### Requirement: Read DESIGN.md Spec Tokens
The kit SHALL read design tokens from a `DESIGN.md` written to Google's DESIGN.md spec: a YAML front matter block and any fenced `yaml` code blocks whose top-level keys are spec keys (`version`, `name`, `description`, `colors`, `typography`, `rounded`, `spacing`, `motion`, `components`, `omitted`), merged into one tree, with nested groups flattened and `{path.to.token}` references resolved.

#### Scenario: Front matter file
- **WHEN** a user design system has only awesome-design-md's Stripe `DESIGN.md` (front matter with `colors.primary: "#533afd"`, `colors.canvas: "#ffffff"`, `colors.ink: "#0d253d"`)
- **THEN** the resolved tokens SHALL have `--accent` `#533afd`, `--bg` `#ffffff` and `--fg` `#0d253d`, and a body font from its `body` typography entry

#### Scenario: Interleaved blocks
- **WHEN** a `DESIGN.md` has `name` in front matter and `colors` and `typography` in fenced `yaml` blocks under their sections
- **THEN** all three SHALL be read as one token tree

#### Scenario: Reference
- **WHEN** `components.button-primary.backgroundColor` is `{colors.primary}`
- **THEN** the button recipe SHALL carry the value of `colors.primary`

### Requirement: Spec Problems Reported
The reader SHALL return problems instead of failing: invalid YAML, a top-level key defined in more than one block, a reference to a missing token, and a value that isn't a valid colour or dimension. With invalid YAML the resolver SHALL fall back to the prose parse and the problem SHALL be reported by `get_feima_design_design_system_files`.

#### Scenario: Invalid YAML
- **WHEN** the front matter has an unquoted description containing `: `
- **THEN** the files result SHALL report `design-md-yaml-invalid` with the line, and the system SHALL still resolve from its prose

### Requirement: Mapping To The Token Contract
Spec tokens SHALL map to the kit's token contract through a fixed name table, including `primary` to `--accent`, `on-primary` to `--accent-on`, `background`, `canvas` or `surface` to `--bg`, `on-surface`, `ink` or `text` to `--fg`, `body` or `body-md` typography to `--font-body` and `--text-base`, `rounded` levels to `--radius-*` and `spacing` levels to `--space-*`.

#### Scenario: Common names
- **WHEN** a file has `colors.canvas: "#ffffff"` and `rounded.full: 9999px`
- **THEN** `--bg` SHALL be `#ffffff` and `--radius-pill` SHALL be `9999px`

### Requirement: Unmapped Colours Kept
Colour names not in the name table SHALL be kept as `--color-<name>` custom properties and listed as unmapped.

#### Scenario: Unknown colour name
- **WHEN** a file has `colors.canvas-cream: "#f5e9d4"`
- **THEN** the tokens SHALL include `--color-canvas-cream: #f5e9d4` and the result SHALL list `canvas-cream` as unmapped

### Requirement: Light And Dark Groups
Colour groups named `light` and `dark` SHALL become the light and dark scheme tokens; top-level colours SHALL apply to both schemes.

#### Scenario: Dark group
- **WHEN** a file has `colors.dark.surface: "#0a0a0a"`
- **THEN** the dark scheme SHALL have `--bg` `#0a0a0a`

### Requirement: Resolver Source Order
Token resolution SHALL apply, in order: `tokens.css`, reviewed overrides, spec tokens, the prose parse for identity tokens still missing, then contract defaults. Spec-sourced tokens SHALL be listed as `fromSpec`.

#### Scenario: Bundled system with front matter
- **WHEN** a system has both `tokens.css` with `--accent: #0070f3` and front matter with `primary: "#171717"`
- **THEN** `--accent` SHALL be `#0070f3`

### Requirement: Spec Components In The Brief
Resolved spec `components` entries SHALL be given to the brief as component recipes with their properties, alongside extracted component specs.

#### Scenario: Button recipe
- **WHEN** the active system's spec defines `button-primary` with a background, text colour and radius
- **THEN** the brief SHALL list `button-primary` with those three resolved values

### Requirement: Written Front Matter Reads Back
Front matter written by the kit SHALL include `version: alpha` and SHALL resolve back to the same contract tokens it was written from.

#### Scenario: Round trip
- **WHEN** the kit writes a project `DESIGN.md` for bundled `kami` and that file is then read with no `tokens.css`
- **THEN** every token the front matter carries SHALL equal kami's resolved value
