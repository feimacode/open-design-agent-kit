Roadmap area: Professional workflows (second: Artifact management)

## Why

In testing on 8 December 2026, Iven found that Comment mode on a board picks the board's toolbar and never a note: every click selects the whole canvas. The board preview audit (8 December 2026) traced the cause. It also found that the agent is handed the wrong instructions once comments are sent:

- While picking, the preview bridge forces `pointer-events: auto !important` on every element. Two full-size layers that rely on `pointer-events: none` then catch every click: the canvas overlay (`.od-cv-layer`, for handles and claims) and the arrows layer (`svg.od-arrows`). A probe at the centre of each note, section, shape and table returned one of the two.
- The canvas's toolbar, Ask box, panels and toasts aren't marked inert, so they highlight and take comments.
- With both layers out of the way, the picker still chooses the innermost node (a note's words box, a shape's background SVG), not the board element.
- A comment stores a CSS selector, not the board element id, type and text the agent works with.
- In Comment mode, dragging no longer pans because the canvas is disabled, and the Ask box stays visible because `.od-cv-ask{display:flex}` beats `hidden`.
- The comment panel offers the design style verbs (Bolder, Snappier, Smoother…), which mean nothing for a sticky note.
- Send to agent tells the agent to address the comments and re-register the artifact, and `get_feima_design_artifact` doesn't say the file is a board. An agent that hand-edits `index.html` loses the edit at the next board render.
- Ask (View mode) already saves a comment with the selected element ids, so the board has two pickers and two wordings for one thing.

The browser preview, the MCP App view and the VS Code preview share the bridge, so all three have this bug.

## What Changes

- **The canvas picks on a board.** On a board page the bridge doesn't add the global pick style. It asks the canvas what is under the pointer (`CanvasHandle.hitTest(clientX, clientY)`). The canvas answers with the topmost board element: notes, shapes, text, sections (by their frame and title, not through their children), tables, images, link cards, and arrows by their stroke (the existing 12 px hit path). Hover and selection rectangles are that element's box, so pins and outlines follow pan and zoom.
- **Canvas chrome is inert.** The toolbar, overlay, Ask box, panels and toasts carry `data-od-inert`, which the bridge already honours. In Comment mode the board's edit tools and the Ask box are hidden (not dimmed). Zoom, fit, page switch and List stay.
- **Pan and zoom while commenting.** Dragging empty canvas pans and the wheel and pinch zoom, as in View mode. A click without movement picks.
- **Board anchors on comments.** A comment made on a board stores `board: { elementId, type, page, text }` (text cut to 120 characters), with the selector kept as a fallback. Pins are placed from the element id, and a comment whose element was removed shows as detached. A click on empty canvas pins the comment to that point: `board: { page, x, y }` in board coordinates.
- **Board comment panel.** On a board, the comment panel shows no style verbs, only the note field. Entering Comment mode with one element selected in View mode opens the composer on it.
- **One kind of comment.** Ask from the board and Comment mode write the same comment shape (board anchor, `kind: "ask"` for Ask), and both show in the Comments list and in the Send to agent count.
- **Agent instructions for boards.** Send to agent (browser preview, MCP App, VS Code) says: "call get_feima_design_board for it, apply each open comment with update_feima_design_board (element ids are on each comment), never edit index.html, and pass the comment ids as resolvedCommentIds." `update_feima_design_board` gains `resolvedCommentIds`, which resolves those comments once the ops apply, as `register_feima_design_artifact` does for designs. `get_feima_design_artifact` on a board says that it is a board and lists comments with their board anchors.

Not in this change: comments visible to guests in shared rooms, and board actions in the comment panel (both open questions in the design).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `board-canvas`: picking, inert chrome, pan in Comment mode, board anchors, board comment panel and agent instructions (added requirements).

## Impact

- `packages/core/src/preview/bridge.ts`: no global pick style on board pages; hit testing and rectangles through the canvas; board anchors in the snapshot.
- `packages/core/src/preview/board/canvas.ts`: `hitTest`, `rectOf(id)`, a comment state (hidden tools, pan kept), `data-od-inert` on chrome, `hidden` fix for the Ask box; protocol types.
- `packages/core/src/preview/commentController.ts`, `shell/main.ts`, `mcpApp/main.ts`, `mcpApp/protocol.ts`: board composer without verbs, pins from board anchors, board send-to-agent text.
- `packages/core/src/workspace/artifactCommentTypes.ts`: optional `board` anchor and `kind`.
- `packages/core/src/preview/board/api.ts`: Ask writes the board anchor.
- `packages/mcp-server/src/tools.ts`, VS Code tools, gateway: `update_feima_design_board` takes `resolvedCommentIds`; `get_feima_design_artifact` says a board is a board and points to the board tools.
- Tests: a Chromium test that picks a note, a section title, an arrow and empty canvas in Comment mode, and never the toolbar; unit tests for the anchor and the message text.
