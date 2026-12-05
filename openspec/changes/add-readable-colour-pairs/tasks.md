## 1. Pairs

- [ ] 1.1 `colourPairs.ts`: lightness adjustment in OKLCH to a contrast bar, white or near-black fallback, unit tests
- [ ] 1.2 Append `--accent-on` (replaced only when failing, original kept as `--accent-on-declared`), `--success-on`, `--warn-on`, `--danger-on`, and the four `-text` colours in `resolveDesignSystemTokens()`, before the chart vocabulary; `adjusted` and `derivedPairs` in the result
- [ ] 1.3 Test over all 198 bundled systems: every pair reaches 4.5:1

## 2. Dark

- [ ] 2.1 Parse dark blocks (`prefers-color-scheme: dark`, `[data-theme="dark"]`, `[data-mode="dark"]`, `.dark`) into a `dark` map
- [ ] 2.2 Derive dark colour roles when a system has none; derive every pair against the dark values; test over all systems
- [ ] 2.3 Dark block in the brief's token CSS only when the brief, the system or its `DESIGN.md` asks for dark
- [ ] 2.4 Chart vocabulary dark values (closes task 1.2 of `add-chart-tokens`)

## 3. Brief, export and preview

- [ ] 3.1 Colour pair lines in the brief
- [ ] 3.2 Pairs and dark swatches in `export_feima_design_design_system`, the Claude Design builds and the design-system preview, with "adjusted for contrast" marks

## 4. Docs

- [ ] 4.1 Design systems guide section, design quality guide, CHANGELOG; move the roadmap item from Next
