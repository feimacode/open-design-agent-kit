## 1. Probe

- [x] 1.1 Read-only probe on one fixed-page design (8 December 2026): transaction JSON shape, cancel, PPTX font names, `get-assets` thumbnails only
- [ ] 1.2 Probe three or four more designs (a slide deck, a social post with shapes and a frame, a flyer with a group, a design with an effect); save their `design_content` as fixtures; record how PPTX media files map to media ids
- [ ] 1.3 Check whether a brand template's design reads the same way (needs a Teams account)

## 2. Instructions stage

- [x] 2.1 `needs-canva-read` steps from a design, share or short link or id, reusing `canvaLink.ts`; public template and brand template answers
- [x] 2.2 Unit test: steps always cancel the transaction and never name `commit` or operations

## 3. Rebuild

- [x] 3.1 Page structure → fixed-size HTML: background, boxes, rotation, opacity, order, text runs, shapes and lines as SVG, image crops
- [x] 3.2 Font refs → names from PPTX runs; Google Fonts or nearest open family; `substitutions` and `metadata.fonts`
- [x] 3.3 Pictures from PPTX media, PNG crop fallback; `import-flattened` for unknown elements
- [x] 3.4 Collection for multi-page designs, deck for presentations; origin metadata, stock-media marks, re-import by hash
- [x] 3.5 Fidelity check against the PNG export with `import-fidelity` findings

## 4. Tool, skills and guards

- [ ] 4.1 `import_feima_design_canva_design` in MCP, gateway and VS Code (MCP server and gateway done; VS Code has no Canva connector route yet)
- [x] 4.2 Structure-pass guidance in the reply and the edit skill
- [x] 4.3 Licence guards: refuse template saving; warn on public publish and shop. No tool promotes a design to a remixable example or the gallery, and none hands off to print-on-demand yet: those use `canvaStockMediaOf` when they arrive
- [x] 4.4 Skill routing (main, edit, explore, integrations); integrations guide section; tools reference; CHANGELOG; ROADMAP

## 5. Verification

- [x] 5.1 Unit tests from the probe fixtures (rebuild, fonts, flattening, re-import)
- [ ] 5.2 Live import of Iven's poster on his machine and through the hosted gateway; adapt it to two other sizes and steer one region
