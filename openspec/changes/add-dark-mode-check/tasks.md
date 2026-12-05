## 1. Dark pass

- [ ] 1.1 Detect a declared dark scheme from the light render's stylesheets (media rule or dark selector setting a colour or custom property)
- [ ] 1.2 `darkSchemePass()` beside `reducedMotionPass()`: emulate `prefers-color-scheme: dark`, set `data-theme`, `data-mode` and the `dark` class; desktop and narrowest phone; skip when the `bg|fg` signature is unchanged
- [ ] 1.3 Run contrast, state contrast, chart series contrast (and non-text contrast when present) in the dark render; findings carry `scheme: "dark"`
- [ ] 1.4 `dark-hardcoded-surface` and `dark-invisible-asset` warnings
- [ ] 1.5 Fixtures and tests: correct dark block, failing muted colour, hard-coded light card, black SVG logo, light-only page

## 2. Outputs

- [ ] 2.1 Dark desktop screenshot attached and labelled; critic input lists it
- [ ] 2.2 `dark-mode-missing` info finding when the brief asked for dark mode (after the brief work in `add-readable-colour-pairs` 2.3)
- [ ] 2.3 Dark pass in `audit_feima_design_site` for pages with a detected dark theme

## 3. Docs

- [ ] 3.1 Checks reference, design quality guide, CHANGELOG, roadmap
