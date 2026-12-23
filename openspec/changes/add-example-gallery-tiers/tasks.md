## 1. Tiers in the catalog

- [x] 1.1 `packages/content/local/example-tiers.json` (empty at first) and its validation in `apply-local-overlay.mjs` / `check-content-sync.mjs`: unknown ids, unknown `replaces`, tier values; tests
- [x] 1.2 `contentIndex.ts`: `galleryTier` and reason on example entries, automatic hiding through `replaces`, explicit tier wins; tests
- [x] 1.3 `listSkills` with `remixableOnly` and the examples picker (`mcpAppPickers.ts`, text fallback): hidden left out, featured first in file order; tests
- [x] 1.4 Remix, `get_feima_design_example_files` and prompt-by-id still resolve hidden examples; tests

## 2. Every listing

- [x] 2.1 Gallery build: hub and `gallery.json` honour tiers; "N hidden, show them" link with reasons
- [x] 2.2 `remixableExamplesReference.mjs` and MCP prompt generation (VS Code, Claude, Codex) honour tiers; sync checks regenerate
- [x] 2.3 VS Code gallery webview: featured first, hidden left out
- [x] 2.4 Gateway and serverless catalogue connector use the same filtered list

## 3. Scorecard

- [x] 3.1 `scripts/check-examples.ts`: temp workspace per example, CDN substitutes from `node_modules` (Tailwind browser build, three, gsap, chart.js), sidecar from mode and aspect hint, `--jobs`, `--only`, `--write`; JSON and Markdown output
- [x] 3.2 Committed `packages/content/local/example-scorecard.json`; sync fails when a featured example has an error or is missing
- [x] 3.3 CI job on pull requests touching `packages/content/` with `--format github` annotations, failing on featured errors only
- [x] 3.4 Weekly workflow on `dev`: report new featured errors and a stale scorecard

## 4. Triage

- [x] 4.1 Run the scorecard on `dev` and commit it
- [x] 4.2 Hide the duplicate overlay examples (`exec-briefing-memo-board-memo`, `experiment-readout-product-readout`, `competitive-teardown-war-room-grid`, or the other of each pair) and the visibly broken ones (`data-report`, `info-funnel`, `image-poster`, `velar-luxury-real-estate`, `html-ppt-taste-brutalist`, `hps-y2k-chrome`), each with a reason; recheck each against the fresh scorecard first
- [x] 4.3 Feature up to eight check-clean examples across kinds; drop failing ones from the featured row
- [ ] 4.4 Regenerate gallery, reference and prompts (done); check the inline picker and VS Code gallery by eye (left for a live run)

## 5. Docs

- [x] 5.1 `local/README.md` (tiers file), `gallery/README.md`, `docs/guides/remix-and-gallery.md` (featured and hidden examples), contributing note on the scorecard
- [x] 5.2 ROADMAP area 5: In progress entry; CHANGELOG
