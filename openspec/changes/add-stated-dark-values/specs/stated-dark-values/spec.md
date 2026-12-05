## ADDED Requirements

### Requirement: Kit-Authored Systems Carry Both Schemes

The iOS design-system scaffold SHALL keep both values of each light/dark pair its `DESIGN.md` states. It SHALL write the primary scheme to `:root` and the other to a `[data-theme="dark"]` block, or a `[data-theme="light"]` block for a dark-first app, in the scaffold's `tokens.css`. Kit-authored systems whose `DESIGN.md` states at least three role values for the other scheme SHALL ship that block.

#### Scenario: Apple Music
- **WHEN** apple-music-ios is scaffolded from a `DESIGN.md` stating "Canvas Black (`#000000`)" under "Canvas & Surfaces (Dark Mode)"
- **THEN** its `tokens.css` SHALL contain a `[data-theme="dark"]` block with `--bg: #000000`

#### Scenario: Dark-first app
- **WHEN** a dark-first app's `DESIGN.md` states light-mode values
- **THEN** its `tokens.css` SHALL contain a `[data-theme="light"]` block with those values

### Requirement: Scheme Decisions For Upstream Systems

`local/design-system-schemes.json` SHALL accept an optional `scheme` entry per upstream system, with a mode (`dark` or `light`), a map from contract colour role to value, the `DESIGN.md` line each value came from, and a review date. For each entry with a review date, `draft-design-system-schemes.mjs --write` SHALL generate one matching scheme block after the `:root` block in that system's `tokens.override.css`. Vendored files SHALL NOT change.

#### Scenario: GitHub dark
- **WHEN** github has a reviewed `scheme` entry with mode `dark` and `--bg: #0d1117`
- **THEN** its generated `tokens.override.css` SHALL contain `[data-theme="dark"] { --bg: #0d1117; … }` and its resolved dark `--bg` SHALL be `#0d1117`

#### Scenario: Draft entry
- **WHEN** a `scheme` entry has no review date
- **THEN** no scheme block SHALL be generated for it

### Requirement: Overlay Validation

The overlay sync SHALL accept, in a generated `tokens.override.css`, at most one scheme block after `:root`, containing only custom properties that are contract colour roles. Anything else SHALL fail the sync.

#### Scenario: Two scheme blocks
- **WHEN** a `tokens.override.css` contains both a dark and a light block
- **THEN** the sync SHALL fail and name the file

### Requirement: Draft Helper

`npm run draft-design-system-schemes` SHALL scan bundled `DESIGN.md` files for a named light or dark mode with at least three role values. For each system without a `scheme` entry, it SHALL propose a draft entry listing each value with its source line, and print a report of the systems found.

#### Scenario: Report
- **WHEN** the helper runs on the bundled content
- **THEN** it SHALL list each system with a stated other scheme, its mode, and the number of role values found

### Requirement: Partial Schemes Are Completed

When a stated or declared scheme block gives only some colour roles, the other roles in that scheme SHALL be derived as for a system with no block. Stated values SHALL go through the same readable-pair guarantees as declared values.

#### Scenario: Only background and text stated
- **WHEN** a dark block states only `--bg` and `--fg`
- **THEN** the resolved dark scheme SHALL use those two values and derived values for every other colour role, and every readable pair SHALL meet its bar

### Requirement: Drift Reporting

The content drift check SHALL report a `scheme` entry as redundant when the system's upstream `tokens.css` declares its own block for the same mode.

#### Scenario: Upstream adds dark mode
- **WHEN** upstream discord's `tokens.css` gains a `[data-theme="dark"]` block
- **THEN** the drift check SHALL report discord's `scheme` entry as redundant
