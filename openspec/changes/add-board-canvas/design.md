## Context

The browser preview (`core/src/preview/shell`) and the MCP App view (`core/src/preview/mcpApp`) are vanilla TypeScript bundles with no framework. The MCP App view reaches the server through `callServerTool` on app-only tools, can send a chat message (`sendMessage`), open links and go fullscreen; the browser preview uses fetch and an EventSource. Comments already flow from both previews to the agent through the comment sidecar. Boards are `board.json` plus a generated render (add-board-format).

## Decisions

### Build a small canvas rather than embed a whiteboard library

| Option | Why not (or why) |
|---|---|
| tldraw SDK | Needs a licence key in production; without one the editor stops rendering after five seconds. A hobby licence keeps a watermark and is for non-commercial use. Not acceptable for an open-source kit used commercially. |
| Excalidraw | MIT and mature, but React-based and large for an MCP App view, and its element model (freehand-first, no sections or link cards) would sit beside ours. Kept for import and export in add-board-bridge. |
| A general canvas engine (Konva, Fabric) | Draws pixels, so words are not selectable or readable by screen readers, and a second rendering path from the static render. |
| **Own canvas, HTML words and SVG lines** (chosen) | Same markup as the static render, so what the agent's check screenshots show is what the person sees; small; no licence; accessible text. The feature set is bounded: notes, shapes, sections, arrows, tables, images, sketches, drawings, votes. |

### The canvas is the static render plus behaviour

The canvas loads the same DOM the renderer produces and adds selection, handles and editing on top. A change is applied locally at once (optimistic), sent as an op batch, and reconciled when the reply comes back. A refused batch replaces the affected elements with the server's state and shows a short "updated by <name>" note. There is no second model of the board in the client.

### Updates: event stream where we have one, polling in the MCP App

The browser and VS Code previews already hold an event stream to the preview server, so a board version event is one more message. MCP App views cannot hold a stream to the server; they call `get_feima_design_board` with `sinceVersion` every two seconds while the view is visible and when it regains focus. The reply is the change log only, usually a few hundred bytes.

### View reporting is best effort and short-lived

Selection and viewport are written to `<board>/.view.json` at most twice a second and only when they change. Board context includes the view if it is under ten minutes old. In hosts whose MCP App bridge supports updating model context, the view also sends a one-line summary ("Selected: 3 notes in 'Pain points'"), so the model has it without a tool call.

### Undo is per person

The canvas keeps its own undo stack of ops it sent. Undo sends the inverse op with current revisions; if an element has changed since, that step is skipped and the person is told. The agent's changes are not on the person's undo stack; the change log and library versions restore them.

## Risks / Trade-offs

- **Host limits on MCP App size and timers.** ChatGPT and Claude cap view resources; the canvas has a size budget (120 KB minified) checked in the build. Polling pauses when the view is hidden.
- **Touch and pen input** on tablets: pointer events cover both; pinch zoom is in scope, pen drawing is not.
- **Scope creep toward a full diagram editor.** The toolbar is fixed to the element types in the format; anything richer goes to an embed or an external board through add-board-bridge.

## Open Questions

- Should the VS Code preview open boards in a custom editor (so `board.json` opens as a canvas) or only in the preview panel? Proposed: custom editor, since VS Code users open files directly.
