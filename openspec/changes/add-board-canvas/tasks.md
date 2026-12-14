## 1. Canvas module

- [x] 1.1 `core/src/preview/board/`: load the static render, pan and zoom (fit, 100%, wheel, pinch), page switcher
- [x] 1.2 Selection (click, shift-click, box), move, resize, in-place text editing, delete, group into a section
- [x] 1.3 Toolbar: note, shape, text, section, colour, vote, comment; double-click to add a note
- [x] 1.4 Connectors from edge handles; routing through the ops engine
- [x] 1.5 Optimistic ops with reconcile on refusal; per-person undo and redo
- [x] 1.6 List view, focus order, labels, shortcuts help panel
- [x] 1.7 Size budget check (120 KB minified) in the build

## 2. Surfaces and transport

- [x] 2.1 Browser preview: canvas for boards, `POST /api/board/ops`, board version events on the stream (one POST /api/board for all canvas requests; the canvas polls with sinceVersion every 2 s instead of stream events, and the shell skips reloads under it)
- [x] 2.2 MCP App: canvas for boards, app-only `apply_feima_design_board_edits`, polling with `sinceVersion`, fullscreen
- [ ] 2.3 VS Code: canvas in the preview (custom editor for `board.json` if agreed), ops through the extension host (the canvas runs in the existing preview with ops through the extension host; a custom editor for board.json is not built yet)
- [x] 2.4 Claim frames and fade-in of new elements

## 3. Agent context

- [x] 3.1 App-only `report_feima_design_board_view`; `.view.json`; view in board context when under ten minutes old
- [ ] 3.2 Model context summary from the MCP App where the host supports it (not done: the MCP App sends Ask text to the chat, but no model context summary yet)
- [x] 3.3 "Ask" box: `sendMessage` in the MCP App; comment plus prompt in the browser and VS Code previews

## 4. Checks and docs

- [x] 4.1 Unit tests: op reconcile on refusal; undo skip; view throttling; list view order
- [x] 4.2 Browser tests in the container: add, move, connect, undo on a sample board
- [ ] 4.3 Live checks: Claude Desktop, ChatGPT through the gateway, VS Code with Copilot, Codex CLI with the browser preview (needs a person in each host)
- [x] 4.4 Docs: Boards guide (canvas and keyboard), preview guide, CHANGELOG, roadmap Shipped
