Roadmap area: Professional workflows (second: Hosts and distribution)

## Why

A board is only a whiteboard if the person can work on it too: move a note, add one, draw an arrow, select a group and say "tidy this". Claude Whiteboards gives that inside Claude. The kit already shows designs in three live surfaces (the browser preview, the in-chat MCP App view in Claude, ChatGPT and VS Code, and the VS Code preview), so the same canvas there gives agents in every host a comparable experience. Depends on add-board-format.

## What Changes

- **One canvas, three surfaces.** A board opens as an editable canvas in the browser preview, in the MCP App view (inline and fullscreen) and in the VS Code preview. It is the same vanilla TypeScript module in each, drawn with HTML for words and SVG for arrows and drawings, inside the existing preview bundles.
- **What a person can do:** pan and zoom (fit, 100%, scroll and pinch), select one or many (click, shift-click, drag a box), move, resize, edit words in place, add a note, shape, text or section from a small toolbar or by double-click, connect two elements by dragging from an edge handle, recolour, delete, group into a section, vote with a dot, comment on an element, add a page, and undo or redo their own changes. Keyboard: arrows nudge, Enter edits, Delete removes, N adds a note, Cmd or Ctrl+Z undoes.
- **Edits go through the same ops.** The canvas sends each change as an op batch with revisions (add-board-format), through the preview server (`POST /api/board/ops`) or an app-only tool (`apply_feima_design_board_edits`) in the MCP App. A refused batch reloads the changed elements and keeps the person's view.
- **Live updates.** The browser and VS Code previews hear new board versions over the existing event stream. The MCP App view asks for changes since its version every two seconds while visible and on focus. An agent's claim shows as a labelled frame, and new elements from the agent fade in.
- **The agent sees where the person is looking.** The canvas reports the selection, viewport, page, and text being edited to an app-only tool (`report_feima_design_board_view`), which stores it beside the board, and `get_feima_design_board` returns it. In hosts that support it, the MCP App view also updates the model context with the selection, so "make these bigger" works without naming ids.
- **Ask from the board.** With elements selected, an "Ask" box sends a message to the chat with the request and the selection (MCP App `sendMessage`); in the browser preview it saves the request as a comment addressed to the agent and copies a one-line prompt to paste, as preview comments do today.
- **Readable by everyone.** A list view (sections, then elements in reading order) for screen readers and small screens; focus moves element to element with Tab; every toolbar button has a label.

Not in this change: other people's cursors and live multi-person editing (add-board-sharing), freehand pen strokes (later), and templates (add-board-recipes).

## Capabilities

### New Capabilities
- `board-canvas`: the interactive board in each preview surface, its edits, live updates, view reporting, asking from the board and accessibility.

### Modified Capabilities
None. The preview surfaces keep their behaviour for designs; boards get their own canvas, stated in the new capability.

## Impact

- `packages/core/src/preview`: new `board/` canvas module (render, selection, drag, text editing, connectors, toolbar, list view, undo stack); shell and MCP App main pick the canvas for `metadata.surface: "board"`; preview server `POST /api/board/ops`, board versions on the event stream; `.view.json` beside the board.
- `packages/mcp-server`: app-only tools `apply_feima_design_board_edits` and `report_feima_design_board_view` (hidden from the model, as `get_feima_design_preview_state` is); gateway availability.
- `packages/vscode`: the canvas in its preview webview; ops through the extension host.
- Bundle size: the canvas must stay under 120 KB minified so the MCP App view stays within host limits.
- Docs: Boards guide (using the canvas, keyboard), preview guide.
- Effort: about 2.5 weeks.
