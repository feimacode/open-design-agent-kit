## 1. Edit tool

- [ ] 1.1 `photobook/edit.ts`: ops swap, layout, move, focus, caption, spreads; all-or-nothing validation naming op, spread and slot; tests
- [ ] 1.2 Edit log of the last 20 plans; `undo` with a count; tests
- [ ] 1.3 Partial re-check (touched spreads + page-count and repeat rules), save a check run, return findings and screenshots; tests
- [ ] 1.4 Register `edit_feima_design_photo_book` in the MCP server, VS Code tools and the gateway; gateway guidance under its limit
- [ ] 1.5 `prepare_feima_design_edit` refuses books with a pointer to the new tool

## 2. Comments

- [ ] 2.1 `book` anchor and `pick` on `ArtifactComment`; bridge reads `data-od-*` on pick; tests
- [ ] 2.2 Pins placed from the book anchor; detached comments in the Comments list; Playwright test with a spread inserted
- [ ] 2.3 Send to agent and `steerCommentMessage` build the book instruction; `get_feima_design_artifact` returns anchors and picks

## 3. Verbs and pickers

- [ ] 3.1 `BOOK_VERBS` with labels and hints; comment controller picks the verb set by kind
- [ ] 3.2 Pickers: photo strip (unused first, lazy thumbnails), compatible layouts, chapters, focus click
- [ ] 3.3 Same panel in the inline MCP App and VS Code

## 4. Skills and checks

- [ ] 4.1 `feima-design-photo-book` and `feima-design-edit` route book feedback to the tool; skill routing tests
- [ ] 4.2 Live run: comment, swap and undo on the sample book in the browser preview and Claude Desktop (open until run)
