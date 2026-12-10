## Context

The preview bridge (`core/src/preview/bridge.ts`) runs inside every previewed page and does picking for Comment mode: it adds `* { pointer-events: auto !important }` so pages that disable pointer events during animations stay pickable, then picks `event.target`. The board canvas (`core/src/preview/board/canvas.ts`) is installed by the same bridge on pages with `data-od-board`. It draws its own overlay and a full-page arrows SVG that depend on `pointer-events: none`. The photo book work solved the same problem for books with `data-od-inert` controls and `book` anchors (add-photo-book-steering).

## Decisions

### Let the canvas answer "what is under the pointer"

| Option | Why not (or why) |
|---|---|
| Exempt the two layers from the pick style | Fixes the blocker, but the picker still picks words boxes and SVG backgrounds, and any new layer breaks it again. |
| Snap `event.target` to the closest `[data-od-el]` | Simple, but a section's children sit inside the section's area, arrows overlap boxes, and the canvas already knows z-order and stroke hits. |
| **Canvas `hitTest`** (chosen) | One place knows the board's geometry. The canvas already maps client to board coordinates and finds elements for selection. The bridge stays generic: it asks the canvas when there is one. |

`hitTest` uses `document.elementsFromPoint` filtered to `[data-od-el]` in the active page, ignoring chrome, and returns the first match. For a section it matches only when no child element is under the point. Arrows match only on their hit path.

### Keep the bridge's comment flow, change the anchor

Comments still go through the shell's comment controller and the comments sidecar, so the Comments list, pins, Send to agent and resolving work as for designs. The board anchor is added beside the selector, as the book anchor was. Pins are placed by asking the canvas for the element's client rectangle, which already follows pan and zoom.

### Point comments on empty canvas

A click on empty canvas pins a comment at board coordinates, like a comment dropped on a Miro or FigJam board. The alternative, a comment on the whole board, is what a click on the page header already gives. Iven can overrule this (open question 1).

### Hide, don't dim

The edit tools do nothing in Comment mode. Dimmed, they look broken, and they take a 44 px row. Comment mode shows only zoom, fit, page and List, which help find the place to comment.

## Risks

- Pages that are boards but were hand-edited could lose `data-od-el` on some nodes. Those nodes are simply not pickable, and the click falls through to a point comment.
- The MCP App view in ChatGPT runs in a nested frame. The bridge already works there, and `hitTest` adds no new messages.

## Open questions

1. Empty-canvas click: point comment (proposed) or a comment on the whole board?
2. Should guests in a shared room see comments? Proposed: not in this change.
3. Board actions in the comment panel (Expand, Group, Reword) instead of the style verbs? Proposed: plain notes now, actions later.
