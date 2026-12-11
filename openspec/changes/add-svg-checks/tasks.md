## 1. File and profile checks

- [x] 1.1 `export/svgChecks.ts`: unsafe content, `viewBox`, `<title>`, embedded pictures, size, nodes, precision
- [ ] 1.2 Profile checks against the export's profile; findings in SVG export preflight and on board SVG exports

## 2. Small sizes, logos and icons

- [x] 2.1 Small-size render shared with the SVG stage; `svg-small-detail` thresholds tuned on fixtures
- [x] 2.2 Logo pack checks: one colour, reversed contrast, mark shape
- [x] 2.3 Icon set checks: stroke and cap, half-unit grid, optical size from ink area

## 3. Rules and docs

- [x] 3.1 Quality rule catalogue entries; critic rubric line for SVG designs
- [x] 3.2 Checks reference, CHANGELOG, ROADMAP

## 4. Verification

- [x] 4.1 Unit tests per code from fixtures (clean logo, script SVG, gradient for Canva, thin favicon, one bold icon)
- [ ] 4.2 Thresholds checked against 20 Lucide icons and five real logos (none flagged where they shouldn't be)
