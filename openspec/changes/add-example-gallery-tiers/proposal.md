## Why

A community reply on one of our Reddit posts said the remixable examples aren't good enough to count as design. An audit on 23 December 2026 ([plan](https://claude.ai/artifact/WvGD14TpNYkLKyxugHRNJN)) agrees: `check_feima_design_artifact` finds errors in 88 of the 199 examples, only 53 pass clean, and all three examples we feature (`poster-hero`, `card-twitter`, `social-carousel`) fail it. Some are visibly broken (`data-report` has empty charts, `info-funnel` clips its numbers), and three of our own overlay examples are byte-identical copies of another under a second name.

Every listing shows all 199 with the same weight: the online gallery, the inline picker (`show_feima_design_examples`), `list_feima_design_skills` with `remixableOnly`, VS Code's gallery, the `remixable-examples.md` reference and the MCP prompts. There is no way to put the best work first, hide a broken example, or retire an upstream example once we have a better one, because upstream files under `assets/` are never edited and overlay ids may not shadow upstream ones.

Nothing measures the catalogue either. The audit ran the check by hand; the next upstream sync could land a broken example and nobody would see it.

This is phase 1 of the overhaul plan: stop showing weak work, and start measuring.

## What Changes

- **Gallery tiers.** A new overlay file, `packages/content/local/example-tiers.json`, gives an example a tier: `featured`, `listed` (the default for any example not named) or `hidden`, with a one-line `reason`. An entry may name `replaces`: the upstream examples it supersedes. Per Iven's decision, an upstream example named in a `replaces` list is hidden automatically once its replacement is `listed` or `featured`, and shown again if the replacement is hidden. Unknown ids, a `replaces` that names a missing example, and a featured example with check errors fail the content sync.
- **One tier for every listing.** The content index exposes `galleryTier` on each example. Every listing leaves hidden examples out and puts featured ones first: the online gallery hub and `gallery.json`, the inline examples picker, `list_feima_design_skills` with `remixableOnly`, VS Code's gallery, the remixable-examples reference and the MCP prompts. A hidden example still remixes by id, so old links, prompts and recurring jobs keep working.
- **Triage list.** The first `example-tiers.json` hides the three duplicate overlay examples and the visibly broken ones, and features up to eight examples that pass the check with no errors, replacing today's three featured picks. Iven's decision: other upstream examples stay listed until our replacement for them is listed.
- **Example scorecard.** `scripts/check-examples.ts` checks every example at its real size (decks on every slide, cards at their declared size, pages at desktop and phone), with CDN scripts the examples use served from local copies so results don't depend on the network. It writes `dist/example-scorecard.json` and a Markdown summary (errors, warnings and the top codes per example, per tier). CI runs it on pull requests that change `packages/content/`, posts `--format github` annotations, and fails only when a featured example has an error. A scheduled weekly run on `dev` reports drift after upstream syncs.

Not in this change: the gallery-grade bar, critic and new checks (add-gallery-grade-bar), new flagship examples (add-flagship-examples-wave-1), and making the scorecard blocking for listed examples (phase 4).

## Capabilities

### New Capabilities
- `example-gallery-tiers`: featured, listed and hidden examples, upstream replacement, shared by every listing, and the example scorecard in CI.

### Modified Capabilities
- None. Remix by id (open-design-tools, Gallery Browsing and Remixing of Example Artifacts) is unchanged; listings gain an order and a filter.

## Impact

- `packages/content/local/example-tiers.json` (new), `packages/content/scripts/apply-local-overlay.mjs` and `check-content-sync.mjs` (validation), `packages/content/local/README.md`.
- `packages/core/src/content/contentIndex.ts` (`galleryTier`, filtered and ordered `listSkills`), `packages/core/src/preview/server/mcpAppPickers.ts`.
- `scripts/build-gallery.ts`, `packages/content/scripts/remixableExamplesReference.mjs`, MCP prompt generation, `packages/vscode/src/webview/gallery/main.ts`.
- `scripts/check-examples.ts` (new), `.github/workflows/ci.yml` (example scorecard job), a weekly workflow.
- `packages/content/local/curated.json`: the three featured examples move to the featured tier only if they pass; their slash commands stay.
- Docs: `docs/guides/remix-and-gallery.md`, `gallery/README.md`, `docs/ROADMAP.md` (area 5).
