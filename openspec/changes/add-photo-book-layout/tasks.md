## 1. Formats and layouts

- [ ] 1.1 `formats.ts`: `book`, `gutter`, page-count defaults; the seven book formats; tests
- [ ] 1.2 Layout format (HTML with `data-slot` + JSON header), loader in ContentIndex, about 24 starter layouts in `packages/content/local/photo-book-layouts/`
- [ ] 1.3 Content guard: slots inside the page, fold-crossing slots marked, every layout renders without overflow in every shipped design system

## 2. Plan and render

- [ ] 2.1 `packages/core/src/photobook/plan.ts`: `album.json` schema and validator with named errors; tests
- [ ] 2.2 Renderer: pages at trim plus bleed, cover-fit crop around focal point, split fold-crossing slots, spread view, rebuild only changed spreads; tests
- [ ] 2.3 `render_feima_design_photo_book` in MCP and VS Code schemas, CLI `photobook render`

## 3. Checks

- [ ] 3.1 Geometric checks: effective dpi, fold, crop share, page count, safe area and overflow, repeats, pacing; tests per finding
- [ ] 3.2 Spread screenshots and the critic sample of at most 6 spreads
- [ ] 3.3 Viewer and hosted viewer spread view with the fold marked

## 4. Recipe and steering

- [ ] 4.1 `feima-design-photo-book` skill in every plugin package: questions, photo source step, contact sheets, story outline over 24 pages, plan, render, check, preview; skill routing tests updated
- [ ] 4.2 Plan-level edits through `prepare_feima_design_edit` (swap photo, change layout, move photo, quieter or busier chapter); re-check only touched spreads
- [ ] 4.3 Eval brief: a 40-photo trip set (fixture photos with licence) to a 24-page book; record in evals

## 5. Docs and roadmap

- [ ] 5.1 Photo book guide; roadmap item under Professional workflows; docs check passes
