## 1. Edit tool

- [x] 1.1 `photobook/edit.ts`: ops swap, layout, move, focus, caption, spreads; all-or-nothing validation naming op, spread and slot; tests
- [x] 1.2 Edit log of the last 20 plans; `undo` with a count; tests
- [x] 1.3 Partial re-check (touched spreads + page-count and repeat rules), save a check run, return findings and screenshots; tests
- [x] 1.4 Register `edit_feima_design_photo_book` in the MCP server, VS Code tools and the gateway; gateway guidance under its limit
- [x] 1.5 `prepare_feima_design_edit` refuses books with a pointer to the new tool

## 2. Comments

- [x] 2.1 `book` anchor and `pick` on `ArtifactComment`; bridge reads `data-od-*` on pick; tests
- [x] 2.2 Pins placed from the book anchor; detached comments in the Comments list; Playwright test with a spread inserted
- [x] 2.3 Send to agent and `steerCommentMessage` build the book instruction; `get_feima_design_artifact` returns anchors and picks

## 3. Verbs and pickers

- [x] 3.1 `BOOK_VERBS` with labels and hints; comment controller picks the verb set by kind
- [x] 3.2 Pickers: photo strip (unused first, lazy thumbnails), compatible layouts, chapters, focus click
- [x] 3.3 Same panel in the inline MCP App and VS Code

## 4. Skills and checks

- [x] 4.1 `feima-design-photo-book` and `feima-design-edit` route book feedback to the tool; skill routing tests
- [ ] 4.2 Live run: comment, swap and undo on the sample book in the browser preview and Claude Desktop (open until run; the browser preview flow is covered headless by previewPhotoBook.test.ts)
