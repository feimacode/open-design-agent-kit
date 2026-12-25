Roadmap area: Design systems

## Why

Our 198 bundled `DESIGN.md` files are prose only (the old awesome-design-md layout: "Design System Inspired by X" and nine numbered sections). The exact values live in `tokens.css` next to them. Any tool that reads only `DESIGN.md`, as Google Stitch, Claude Code rules files, Impeccable, getdesign.md users and agents in hosts without our tools do, gets hex values scattered through prose, some of which disagree with what the kit renders (the October reconcile found 48 accent and 46 body-font conflicts before overrides).

Google's DESIGN.md spec puts the normative tokens in YAML front matter. The kit already writes exactly that when it copies a system to a project root (`designMdFrontMatter`, built from resolved tokens so it can't disagree with `tokens.css`), and that output passes Google's linter (`@google/design.md` 0.5.0: 0 errors, 0 warnings for Stripe, checked 24 December 2026). Doing the same for every bundled file makes each one a valid spec file on its own, without changing what the kit renders.

From the awesome-design-md comparison, 24 December 2026, recommendation 2.

## What Changes

- **Front matter at sync time.** `sync-content` (`scripts/build-design-md-front-matter.ts`, after the content sync and before the Claude Design builds) writes spec front matter (`version: alpha`, `name`, `description`, `colors`, `typography`, `rounded`, `spacing`, and the other scheme as a `dark` or `light` group where the system has one) at the top of every bundled `DESIGN.md` in `assets/`, built from the system's resolved tokens (`tokens.css` plus `tokens.override.css`). Upstream text below it is unchanged. Kit-authored systems in `local/` get the same treatment.
- **`tokens.css` stays canonical.** The front matter is generated, never edited, and carries an `x-generated-by` key (a key, not a YAML comment, because many DESIGN.md readers take the first `#` line for the title). `npm run lint` fails when it doesn't match the resolved tokens. While a system's `tokens.css` is present the resolver doesn't read generated front matter back; a copy that travels without `tokens.css` does. A DESIGN.md whose author wrote front matter (upstream's `totality-festival`) is left as it is.
- **Readers that show prose skip it.** One helper (`designMdBody`) strips front matter for the showcase parse, the consistency audit, the sections overlay, the Claude Design README builder, the gallery and matching, so none of them reads the YAML as prose. The token reader from [read-design-md-spec](../read-design-md-spec/) reads it, but `tokens.css` still wins for bundled systems.
- **Linted.** A content test runs Google's DESIGN.md linter (`@google/design.md`, Apache-2.0, dev dependency, pinned) on every bundled file and fails on errors. Warnings (such as orphaned tokens) are allowed.
- **Where it shows.** `get_feima_design_design_system_files`, the serverless plugins' catalogue, design system exports and the public gallery's "Copy DESIGN.md" all hand out the file with front matter. The project-root write (`projectDesignMd`) keeps a file that already has front matter as is, which is now every bundled one.

Not in this change: `components` entries in the generated front matter (they come with [vendor-upstream-component-sheets](../vendor-upstream-component-sheets/) or the brand refresh), rewriting the prose into the spec's section names.

## Capabilities

### New Capabilities
- `catalogue-design-md`: bundled `DESIGN.md` files carry spec front matter generated from their tokens.

### Modified Capabilities
None.

## Impact

- `packages/content/scripts/sync-open-design-content.mjs`, `apply-local-overlay.mjs`, `check-content-sync.mjs`; core `designMdBody` helper and its callers; `claude-design-systems/` rebuilt (README text unchanged, drift check reruns).
- About 1 KB more per system (about 200 KB in total). The serverless plugin's 500 KiB limit doesn't apply: it ships `design-systems/index.json`, not the files.
- Dev dependency `@google/design.md` (Apache-2.0).
