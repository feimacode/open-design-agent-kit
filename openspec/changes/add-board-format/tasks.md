## 1. Format and storage

- [ ] 1.1 `core/board/schema.ts`: element types, pages, `formatVersion`, validation that keeps unknown fields; JSON schema in docs
- [ ] 1.2 `board` surface in `surfaces.json`; register writes `metadata.surface: "board"`; library index lists boards
- [ ] 1.3 Static renderer (`board/render.ts`): notes, shapes, text, sections, arrows, tables, images, sketches (reuse wireframe pen styles), drawings, embeds (sandboxed iframe), link cards with thumbnails, votes

## 2. Ops engine

- [ ] 2.1 Ops (`add`, `update`, `move`, `remove`, `order`, `group`, `layout`) applied all or nothing, revisions per element, board version, change log
- [ ] 2.2 Claims and release, two-minute expiry
- [ ] 2.3 Layout helpers: `near`, `row`, `grid`, `flow`, `tree`, `timeline`; auto-size from text metrics; neighbour shifting inside a section
- [ ] 2.4 Orthogonal arrow router with label placement

## 3. Context, checks and exports

- [ ] 3.1 Outline and full reads, `sinceVersion` change log, vote counts, open questions
- [ ] 3.2 Board branch in `check_feima_design_artifact`: overlap, cut-off words, arrow crossings, outside sections, colour meanings, readability at fit
- [ ] 3.3 PNG, PDF and SVG of page, section or board; Markdown outline

## 4. Tools, hosts and docs

- [ ] 4.1 `create_feima_design_board`, `get_feima_design_board`, `update_feima_design_board` in the MCP server, gateway (availability list and guidance) and VS Code
- [ ] 4.2 Overview skill: board section pointing at the board skill
- [ ] 4.3 Docs: Boards guide, format reference, tools reference, CHANGELOG, roadmap Shipped
- [ ] 4.4 Unit tests: stale rev refused whole; removing an element removes its arrows; grid layout without overlap; outline of a 400-element board under 8,000 characters; Markdown outline order
