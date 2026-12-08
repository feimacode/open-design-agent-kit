## 1. Picking

- [ ] 1.1 Canvas: `hitTest(clientX, clientY)` and `rectOf(id)`; sections only when no child is under the point; arrows by hit path
- [ ] 1.2 Canvas chrome (bar, overlay, Ask box, panels, toasts) marked `data-od-inert`; fix `hidden` on the Ask box
- [ ] 1.3 Bridge: on board pages, skip the global pick style; hover, select and rectangles through the canvas
- [ ] 1.4 Comment state in the canvas: edit tools and Ask hidden, drag-to-pan, wheel and pinch kept, click without movement picks

## 2. Anchors and panel

- [ ] 2.1 `board` anchor on comments (element or point), selector kept as fallback; detached state
- [ ] 2.2 Pins from board anchors in the browser preview, MCP App and VS Code
- [ ] 2.3 Comment panel on boards: no style verbs; selection carried from View mode
- [ ] 2.4 Ask writes the same comment shape with `kind: "ask"`

## 3. Agent side

- [ ] 3.1 Send to agent text for boards in the shell, MCP App and VS Code
- [ ] 3.2 `get_feima_design_artifact` on a board: says it is a board, lists comments with anchors, points to the board tools
- [ ] 3.3 `update_feima_design_board` takes `resolvedCommentIds` (MCP server, gateway, VS Code)
- [ ] 3.4 Board skill section: comments come with element ids; resolve after the ops

## 4. Tests and checks

- [ ] 4.1 Chromium test: in Comment mode, a note, section title, arrow and empty canvas are picked; the toolbar and Ask box are not
- [ ] 4.2 Unit tests: anchor shape, message text, detached comments
- [ ] 4.3 Live check in Claude Code (browser preview) and ChatGPT (MCP App)
