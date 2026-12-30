## ADDED Requirements

### Requirement: Pinned awesome-design-md Source
The content package SHALL record the awesome-design-md commit it reads and a map from its folder names to bundled design system ids, and the import script SHALL fetch only that commit.

#### Scenario: Renamed folder
- **WHEN** the import runs and awesome-design-md has `design-md/linear.app/DESIGN.md`
- **THEN** it SHALL be read as the source for bundled `linear-app`

### Requirement: Converter Proposals
The import script SHALL convert each mapped spec-format file into proposed values for the token contract and component recipes, normalise unitless zero dimensions, report files that fail to parse, and flag `primary-is-ink` when the file's `primary` colour has OKLCH chroma under 0.03 while its palette has a colour with chroma of at least 0.1.

#### Scenario: Ink primary
- **WHEN** a brand's file has `primary: "#171717"` and `link: "#0070f3"`
- **THEN** the proposal SHALL flag `primary-is-ink`, suggest `--accent` stays the current value and suggest `--accent-ink: #171717`

#### Scenario: Unparseable file
- **WHEN** a mapped file's front matter is not valid YAML
- **THEN** the review table SHALL list that brand as `unreadable` and propose no values for it

### Requirement: Recorded Refresh Decisions
Each accepted change SHALL be recorded per brand and field in `local/design-system-refresh.json` as `ours`, `theirs` or a literal value, with a reason and the source commit. Brands and fields with no decision SHALL keep their current values.

#### Scenario: Font taken, accent kept
- **WHEN** GitHub's decisions are `fontBody: theirs` and `accent: ours`
- **THEN** the shipped GitHub tokens SHALL have `--font-body` starting with Mona Sans and the same `--accent` as before

### Requirement: Decisions Applied Through The Overlay
Refresh decisions SHALL be applied as `tokens.override.css` entries and as `components` in the generated front matter, and SHALL NOT edit vendored files; the content drift check SHALL fail when the shipped tokens don't match the decisions.

#### Scenario: Components added
- **WHEN** Stripe's decision is `components: theirs`
- **THEN** Stripe's shipped `DESIGN.md` front matter SHALL include its button, card and input recipes, resolved against Stripe's shipped tokens

### Requirement: Filled Button Colour Slot
The token contract SHALL include `--accent-ink`, defaulting to an alias of `--accent`, and the brief SHALL tell the agent to use it for filled primary buttons.

#### Scenario: System without a decision
- **WHEN** a system has no `--accent-ink` decision
- **THEN** `--accent-ink` SHALL resolve to its `--accent`

### Requirement: Our Naming And Credit
Refreshed systems SHALL keep "Inspired by <Brand>" naming with the real brand name, SHALL record the awesome-design-md commit in `manifest.json` `source`, and the package SHALL include awesome-design-md's MIT notice.

#### Scenario: Misspelt upstream name
- **WHEN** Stripe's prose is taken from a file named "Stripi-Inspired-design-analysis"
- **THEN** the shipped system SHALL be named after Stripe, and the prose SHALL say Stripe
