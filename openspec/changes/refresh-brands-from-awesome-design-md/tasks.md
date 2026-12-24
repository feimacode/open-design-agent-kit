## 1. Source and converter

- [ ] 1.1 `local/awesome-design-md.json`: pinned commit and folder-to-id map (79 brands: 77 shared with upstream plus kit-only `sketch` and `square`)
- [ ] 1.2 `scripts/import-awesome-design-md.mjs`: sparse fetch of the pinned commit, spec reader, zero-unit fix, proposals, `primary-is-ink`
- [ ] 1.3 Review table at `design-system-refresh/review.md` with ours, theirs, suggestion and a live-site link per row

## 2. Contract and pipeline

- [ ] 2.1 `--accent-ink` alias slot in the token schema; brief and skills: filled primary button uses it
- [ ] 2.2 `local/design-system-refresh.json` read by the audit; overrides and front matter `components` generated; drift check
- [ ] 2.3 `prose: theirs` writes a kit-authored package with our naming; notices file; `manifest.json` source commit

## 3. Decide and ship

- [ ] 3.1 Iven decides the review table (suggestions pre-filled)
- [ ] 3.2 Apply, sync, rebuild Claude Design builds; CHANGELOG lists systems whose tokens changed; ROADMAP
- [ ] 3.3 Spot-check 10 refreshed brands against live sites on a machine with open network access
- [ ] 3.4 Offer the converter and decided values upstream to Open Design as one pull request
