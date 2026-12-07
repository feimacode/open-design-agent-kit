## 1. Formats and file

- [ ] 1.1 `formats.ts`: menu formats and `panels` (widths, folds, reading order, source) for folded formats; tests
- [ ] 1.2 `packages/core/src/menu/plan.ts`: `menu.json` schema, validator with named errors, price styles; tests
- [ ] 1.3 Data-file mapping (CSV, XLSX, JSON), map kept in `source`, change report on re-import, Square item library map; tests
- [ ] 1.4 `menu-marks.json`: marks with icons and labels per language, including the 14 allergens; content guard

## 2. Layouts, fitting and render

- [ ] 2.1 Layouts as data (single, two and three columns, photo grid, featured block, drinks list) and price placements; unit guard setting every layout in every menu format
- [ ] 2.2 Fitting engine: measured in the browser, panel reading order, headings kept with two items, items never split, size floor 9 pt / 7 pt, fit report; tests
- [ ] 2.3 Renderer and `render_feima_design_menu` (MCP, gateway, VS Code), CLI `menu render`; changed pages reported; print PDF with fold marks outside the trim

## 3. Checks

- [ ] 3.1 Menu findings: fit, type-size, price, marks, fold, repeats, legibility; tests per finding
- [ ] 3.2 Page and panel-side screenshots for the critic

## 4. Edits and comments

- [ ] 4.1 `edit_feima_design_menu`: ops, all-or-nothing, undo of 20, partial re-check; registered in every host; `prepare_feima_design_edit` points menus to it
- [ ] 4.2 Menu anchors on preview comments (section and item ids), reusing the book-anchor path

## 5. Recipe, docs and checks

- [ ] 5.1 `feima-design-menu` skill in every plugin package (sources: text, spreadsheet, photo or PDF, website; price confirmation table); routing tests
- [ ] 5.2 Menu guide, tools reference, CHANGELOG; roadmap entry; docs check passes
- [ ] 5.3 Eval brief: a 40-item trattoria menu from a spreadsheet to an A4 tri-fold; record in evals
- [ ] 5.4 Live run: a printed A4 tri-fold test sheet folded by hand to confirm the panel sizes (open until run)
