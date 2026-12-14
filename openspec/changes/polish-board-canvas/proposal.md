Roadmap area: Professional workflows

## Why

The board preview audit (8 December 2026) found that the canvas works: adding, moving, editing, multi-select and undo all do what they should. But six things make it feel unfinished:

- A selected element shows no outline once it has focus. Clicking focuses it, and `.od-el:focus{outline:none}` comes after `.od-sel` and wins, so only the resize handle and link dot show.
- The text editor opens at 100% size and in its own style, whatever the zoom (larger than the note at 68%).
- At 700 px wide the colour swatches shrink into slivers, and the toolbar scrolls sideways with no hint.
- The shell shows a Full width size picker that does nothing for a board, and two header rows (88 px) stack above the canvas, each with its own `?`.
- On a board, the History request returns 404 and shows a console error.
- A link card shows a blank grey thumbnail and the word "link" instead of the site's name and domain.

Depends on fix-board-comment-picking, which changes the same toolbar for Comment mode.

## What Changes

- **Selection outline wins.** Selected elements keep their outline when focused. Focus without selection keeps the dashed ring.
- **Editor matches the element.** The in-place editor takes the element's on-screen box, font size times zoom, and the element's fill, so editing looks like typing on the note.
- **Toolbar that fits.** Colour becomes one swatch button that opens the 8 colours. Below 760 px, Shape, Text, Section, Vote and Delete move into a More menu; Note, Undo, zoom and List stay. No sideways scroll.
- **Shell chrome for boards.** For a board, the shell hides the size picker, and the board's `?` opens the shell's help with board shortcuts listed (one help button). The board toolbar sits right under the shell header with no gap.
- **History for boards.** `/api/artifacts/<id>/history` returns the board's versions from its change log (version, who, when, counts), or an empty list. It never returns 404 for a registered board.
- **Link cards.** A link card shows the page title (or the host name when there is none), the domain under it and the site's favicon when the board's assets hold one. The blank thumbnail is dropped when there is no image.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `board-canvas`: selection outline, editor, responsive toolbar, board chrome in the shell, board history (added requirements).
- `board-format`: link card render (added requirement).

## Impact

- `packages/core/src/preview/board/canvas.ts`: CSS order, editor sizing, colour popover, More menu.
- `packages/core/src/preview/shell/main.ts`, `shellCss.ts`: no size picker on boards, merged help.
- `packages/core/src/preview/server/previewServer.ts`, `libraryViews.ts`: board history from the change log.
- `packages/core/src/board/render.ts`: link card.
- Tests: board history route, link card render, a narrow-width screenshot test of the toolbar.
