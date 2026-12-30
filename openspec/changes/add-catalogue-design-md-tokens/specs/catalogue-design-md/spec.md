## ADDED Requirements

### Requirement: Generated Front Matter On Bundled DESIGN.md
Every bundled and kit-authored `DESIGN.md` shipped in the content package SHALL begin with DESIGN.md spec front matter (`version: alpha`, `name`, `description`, `colors`, `typography`, `rounded`, `spacing`) generated from the system's resolved tokens, followed by the unchanged prose. Where the system has another colour scheme, it SHALL be written as a `dark` or `light` colour group.

#### Scenario: Stripe
- **WHEN** content is synced
- **THEN** `assets/open-design/design-systems/stripe/DESIGN.md` SHALL start with front matter whose `colors.primary` equals Stripe's resolved `--accent`, and its prose SHALL match upstream's

#### Scenario: System with a dark block
- **WHEN** a system's tokens include a stated dark scheme
- **THEN** its front matter SHALL include `colors.dark` with those values

### Requirement: Front Matter Drift Check
`check-content-sync` SHALL fail when a shipped `DESIGN.md`'s front matter differs from what its resolved tokens generate, naming the system and the first differing key.

#### Scenario: Hand edit
- **WHEN** someone edits `colors.primary` in a shipped `DESIGN.md` without changing `tokens.css`
- **THEN** the check SHALL fail and name that system and `colors.primary`

### Requirement: Prose Readers Skip Front Matter
The showcase parse, consistency audit, sections overlay, Claude Design README builder, gallery and matching SHALL read the `DESIGN.md` body without its front matter.

#### Scenario: Claude Design README
- **WHEN** the Claude Design build for `notion` is regenerated after this change
- **THEN** its `README.md` SHALL contain no YAML front matter and its prose SHALL be unchanged

### Requirement: Bundled Files Pass The DESIGN.md Linter
A content test SHALL run Google's DESIGN.md linter on every shipped `DESIGN.md` and SHALL fail on any error.

#### Scenario: Unitless dimension
- **WHEN** a generated front matter would write `letterSpacing: 0`
- **THEN** the generator SHALL write `0px` and the linter SHALL report no error
