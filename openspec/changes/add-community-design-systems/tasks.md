## 1. Folder and checks

- [x] 1.1 `community/design-systems/` layout and check (agreement, readable pairs, fonts, brand names)
- [x] 1.2 `designSystem` in `design.json`

## 2. Gallery and kit

- [x] 2.1 Gallery: community design systems with badge, on creator pages, linked from designs
- [x] 2.2 Kit: fetch by id in every app; share tool shares design systems
- [x] 2.3 Tests, guide, roadmap and CHANGELOG

## Deviations

- Ids are `community-ds:<name>` (one namespace, like `community:<name>` for designs), not `<creator>/<name>`; a design system's folder belongs to its creator as a design's does.
- No featured, listed and link-only levels for design systems yet: every checked one is listed.
- The brand check uses the names behind the kit's own brand-inspired systems, with a list of common words (such as clay or linear) that don't count.
- Fonts are checked by allowing no font files, `@import`, `@font-face` or `url()`, rather than by reading licences; a system names fonts and the design loads them.
- `recommend_feima_design_design_systems` doesn't suggest community systems yet; `list_feima_design_design_systems` and fetch by id do.
- Pages live at `community-design-systems/<name>/`, beside the kit's own `design-systems/` pages.
