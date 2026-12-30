## ADDED Requirements

### Requirement: Vendored Component Sheets
Content sync SHALL copy `components.html` and `components.manifest.json` for every upstream design system that has them, and SHALL reject and report a sheet that contains scripts, event handler attributes or outside URLs other than allowed font hosts.

#### Scenario: Stripe
- **WHEN** content is synced from open-design-v0.24.1
- **THEN** `assets/open-design/design-systems/stripe/components.html` SHALL exist and match upstream

#### Scenario: Unsafe sheet
- **WHEN** an upstream sheet contains a `<script>` element
- **THEN** sync SHALL leave it out and report the system

### Requirement: Components Tab In The Preview
The design system preview SHALL show a Components tab for systems with a sheet, rendering it with the system's resolved tokens including overrides.

#### Scenario: Overridden accent
- **WHEN** a system's `tokens.override.css` changes `--accent`
- **THEN** the Components tab SHALL show the overridden accent

### Requirement: Sheet For The Agent
`get_feima_design_design_system_files` SHALL return the component sheet when `include` contains `components`, and SHALL NOT return it otherwise. The brief SHALL point to the sheet when the active system has one and the design includes cards, pricing, forms, metrics or code blocks.

#### Scenario: Default payload
- **WHEN** the files tool is called for `stripe` without `include`
- **THEN** the result SHALL NOT contain `components.html`

### Requirement: Claude Design Component Previews From The Sheet
Claude Design builds SHALL cut `components/<Comp>/preview.html` from the sheet's sections where a sheet exists, and SHALL still pass the Claude Design validator.

#### Scenario: Pricing component
- **WHEN** Stripe's Claude Design build is regenerated
- **THEN** its pricing component preview SHALL come from the sheet's `pricing` section
