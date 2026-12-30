Roadmap area: Design systems

## Why

`DESIGN.md` now has a published format: Google's [DESIGN.md spec](https://github.com/google-labs-code/design.md) (version `alpha`), where the normative tokens sit in YAML (front matter or fenced `yaml` blocks: `colors`, `typography`, `rounded`, `spacing`, `motion`, `components`) and the prose explains them. Google Stitch writes it, [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) moved 124 of its 134 files to it on 8 May 2026, and getdesign.md serves it. People will bring these files to the kit as their own design system or as a project-root `DESIGN.md`.

The kit reads them wrongly. `resolveDesignSystemTokens` ignores the YAML and guesses from hex values in the prose. Checked 24 December 2026 on dev with awesome-design-md's current Stripe file and no `tokens.css`: background `#b9b9f9` (a pale tag colour), text `#533afd` (the brand purple), no body font. Vercel's gets a body font of `"#4d4d4d"`. Every design made from such a file starts off brand.

The kit already writes this format (`designMdFrontMatter` in `workspace/projectContext.ts`, used when a system is copied to a project root), so reading it back closes the loop.

From the awesome-design-md comparison, 24 December 2026, recommendation 1.

## What Changes

- **A DESIGN.md token reader** (`generation/designMdSpec.ts`): finds front matter and fenced `yaml` blocks, merges them into one tree as the spec says (a top-level key defined twice is an error), resolves `{path.to.token}` references, flattens nested groups, and returns tokens plus problems. Uses the YAML engine of `gray-matter`, which core already depends on (js-yaml, safe schema), so no new dependency. Invalid YAML is a problem, not a crash: the reader falls back to today's prose parse and says why.
- **Mapping to the kit's token contract.** A fixed table maps common spec names to contract tokens (`primary` → `--accent`, `on-primary` → `--accent-on`, `background`/`canvas`/`surface` → `--bg` and `--surface`, `on-surface`/`ink`/`text` → `--fg`, `body`/`body-md` typography → `--font-body` and `--text-base`, `rounded.sm|md|lg|full` → `--radius-*`, `spacing` levels → `--space-*`, and so on). Groups named `light` and `dark` become the system's two schemes (the scheme blocks `add-stated-dark-values` already reads). Names the table doesn't know are kept as extra custom properties (`--color-<name>`) so components can still use them, and listed as unmapped.
- **Resolver order.** `tokens.css` and overrides still win; then spec tokens; then today's prose parse only for identity tokens neither gave; then contract defaults. Spec tokens are recorded as their own source (`fromSpec`) next to `fromDesignMd` and `fromDefaults`.
- **Components.** Spec `components` entries (for example `button-primary: { backgroundColor: "{colors.primary}", rounded: "{rounded.full}" }`) are resolved and passed to the brief as component recipes, the same place extracted component specs go today.
- **Where it applies.** User design systems with a `DESIGN.md` and no `tokens.css`, a project-root `DESIGN.md` made active (the existing Root DESIGN.md Notice), `create_feima_design_design_system` from a pasted DESIGN.md, and the hosted gateway. `get_feima_design_design_system_files` reports `format: "design-md-spec"` and the problems, so the agent can tell the person.
- **Writing stays consistent.** `designMdFrontMatter` gains `version: alpha` and the same name table, so a file the kit writes reads back to the same tokens (round-trip test).

Not in this change: writing spec front matter into the bundled catalogue ([add-catalogue-design-md-tokens](../add-catalogue-design-md-tokens/)), refreshing bundled brands ([refresh-brands-from-awesome-design-md](../refresh-brands-from-awesome-design-md/)).

## Capabilities

### New Capabilities
- `design-md-spec`: reading the tokens of a DESIGN.md written to Google's DESIGN.md spec and mapping them to the kit's token contract.

### Modified Capabilities
None. The resolver's order is stated in the new capability.

## Impact

- `packages/core/src/generation/designMdSpec.ts` (new), `designSystemTokens.ts`, `workspace/projectContext.ts`; brief component recipes; `get_feima_design_design_system_files` payload.
- No new dependency: YAML is read through `gray-matter`, already in core.
- Tests with awesome-design-md's Stripe, Vercel and Linear files (MIT, credited in test fixtures), a Stitch-style interleaved file, a `light`/`dark` grouped file, and an invalid one.
