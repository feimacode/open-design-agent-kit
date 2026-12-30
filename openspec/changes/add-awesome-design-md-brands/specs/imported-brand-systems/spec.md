## ADDED Requirements

### Requirement: Imported Brand Packages
Each brand imported from awesome-design-md SHALL ship as a kit-authored package with `tokens.css` in the kit's token contract, a `DESIGN.md` with generated spec front matter and the source's prose under the kit's naming, and a `manifest.json` whose `source` names awesome-design-md and the pinned commit.

#### Scenario: Tailwind CSS
- **WHEN** content is synced after the first wave is imported
- **THEN** `tailwindcss` SHALL be listed by `list_feima_design_design_systems` with a `DESIGN.md` titled "Design System Inspired by Tailwind CSS" and a `tokens.css` that resolves every identity token

### Requirement: Same Gates As Bundled Systems
An imported system SHALL NOT ship without a descriptors row, readable colour pairs, a Claude Design build that passes the validator, a gallery page and a reviewed decision for accent, button ink, fonts and background.

#### Scenario: Missing descriptor
- **WHEN** an imported package has no row in `design-system-descriptors.json`
- **THEN** `check-content-sync` SHALL fail and name it

### Requirement: Ids Don't Collide
An imported brand whose id matches an existing system SHALL get a `-web` suffix, and existing ids SHALL NOT change.

#### Scenario: Oura
- **WHEN** Oura's web file is imported later
- **THEN** it SHALL ship as `oura-web` and `oura-ios` SHALL be unchanged

### Requirement: Remaining Brands Listed
Brands in awesome-design-md that aren't imported SHALL be listed in `local/awesome-design-md.json` as `available`.

#### Scenario: Later batch
- **WHEN** a maintainer changes `jenkins` from `available` to `import` and runs the converter
- **THEN** Jenkins SHALL appear in the review table's new section
