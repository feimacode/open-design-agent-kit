## 1. Sync

- [x] 1.1 Copy `components.html`; safety check (`component-sheet.mjs`: 151 pass, `tom-modern` left out for a script); count and safety check in `check-content-sync`
- [x] 1.2 Measure package size: sheets 2.6 MB; `components.manifest.json` (1.5 MB) left out since nothing reads it

## 2. Use

- [x] 2.1 Components tab in the design system preview (VS Code, gallery); the browser preview's design-system picker shows Visualize only and has no tabs, so it's unchanged
- [x] 2.2 Files tool `include: ["components"]`, local, hosted gateway and catalogue connector; brief pointer
- [x] 2.3 Claude Design builder cuts component previews from the sheet; validator passes for all builds
- [ ] 2.4 Import one build with component previews into Claude Design to confirm the `@dsCard height=480` marker shows them (adds about 8 MB to `claude-design-systems/`)

## 3. Docs

- [x] 3.1 Content sync guide (what is and isn't vendored, and why), CHANGELOG, ROADMAP
