## 1. Kit-authored systems

- [x] 1.1 `iosExtraction.mjs`: keep both sides of light/dark pairs and headed mode sections; emit the other-scheme block; tests on three fixture DESIGN.md files (light-first, dark-first, no pairs)
- [x] 1.2 Re-scaffold the 28 iOS systems, review each block against its DESIGN.md, move into `local/design-systems/` (done with `extract-ios-design-system.mjs --schemes --write`: 24 got a block, 6 state no other scheme and stay derived)

## 2. Upstream systems

- [x] 2.1 `scheme` entry (kept in its own file, `local/design-system-schemes.json`, see design.md) (mode, values, sources, reviewed); schema validation
- [x] 2.2 `audit-design-systems` generates the scheme block after `:root` in `tokens.override.css`; overlay sync validation (one block, contract colour roles only)
- [x] 2.3 `draft-design-system-schemes.mjs` with the pair parser generalised from `iosExtraction.mjs`; report
- [x] 2.4 Draft, review and record the upstream entries (3 state a full scheme: github, ibm, xiaohongshu); regenerate overrides
- [x] 2.5 Drift check: report a `scheme` entry made redundant by upstream

## 3. Resolver

- [x] 3.1 Complete partial scheme blocks by derivation (skip if `add-readable-colour-pairs` already does); test with a two-role block
- [x] 3.2 Test over all bundled systems with a stated scheme: resolved other scheme uses the stated values or their readable-pair adjustment

## 4. Docs and upstream

- [x] 4.1 `local/README.md` scheme entries, design systems guide, CHANGELOG, roadmap
- [ ] 4.2 Offer the 3 transcribed blocks upstream as one pull request
