## 1. Source and converter

- [x] 1.1 `local/awesome-design-md.json`: pinned commit and folder-to-id map (77 bundled brands; the bundled `sketch` and `square` turned out to be hand-drawn TypeUI styles, not the Sketch app or Square, so those two are `available` under `sketch-app` and `square-web`)
- [x] 1.1a Brands whose file states the getdesign.md License instead of the repository's MIT licence (50 files added 2026-12-03, 6 of them bundled brands) are marked `licence: getdesign.md` and skipped (that licence forbids republishing in a public repository; read 2026-12-24)
- [x] 1.2 `scripts/import-awesome-design-md.ts` (+ `core/generation/awesomeDesignMd.ts`): sparse fetch of the pinned commit, spec reader, zero-unit fix, proposals, `primary-is-ink`
- [x] 1.3 Review table at `design-system-refresh/review.md` with ours, theirs, suggestion and why per row (no live-site links: rows marked **check** name what to look at)

## 2. Contract and pipeline

- [x] 2.1 `--accent-ink` slot (resolver-level, defaults to `var(--accent)`; the vendored schema is untouched) with `--accent-ink-on`; the brief names it when it differs from the accent
- [x] 2.2 `local/design-system-refresh.json` decisions → per-brand `refresh.json` in the overlay → tokens appended to the override and `components` in the front matter; `--check` in lint
- [ ] 2.3 `prose: theirs` writes a kit-authored package with our naming (new brands only so far; refused for bundled brands); [x] notices file; [x] source commit in `refresh.json`

## 3. Decide and ship

- [ ] 3.1 Iven decides the review table (suggestions pre-filled)
- [ ] 3.2 Apply, sync, rebuild Claude Design builds; CHANGELOG lists systems whose tokens changed; ROADMAP
- [ ] 3.3 Spot-check 10 refreshed brands against live sites on a machine with open network access
- [ ] 3.4 Offer the converter and decided values upstream to Open Design as one pull request
