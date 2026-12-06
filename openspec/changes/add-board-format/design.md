## Context

Designs are files with a sidecar manifest (`<entry>.artifact.json`), found by manifest wherever they sit, grouped by library (add-artifact-library) and versioned by library snapshots (add-library-versions). The preview shows a design's entry HTML; checks and exports render it in Chromium. Comments live in `<entry>.comments.json`, anchored by selector, and the agent reads them through `get_feima_design_artifact`. The MCP App view calls app-only tools (`get_feima_design_preview_state`) with `callServerTool`, and the browser preview gets updates over an EventSource.

A board differs from a design in three ways: people and the agent both edit it, it changes in small steps rather than whole rewrites, and its meaning is structure (what is grouped, what joins what), not pixels.

## Goals / Non-Goals

**Goals:** one board format that every host can show and every agent can edit safely; boards that look tidy without the model doing geometry; boards that feed the rest of the kit (a brief, a deck, app screens).

**Non-Goals:** freehand drawing tools for people (pen strokes come from the canvas in add-board-canvas, as a `drawing` element); real-time multi-person editing (add-board-sharing); being a general diagram editor that replaces the `diagram` skill, which stays for designed diagrams of code.

## Decisions

### `board.json` is the source; `index.html` is generated

| Option | Why not (or why) |
|---|---|
| HTML is the source, as for designs | Ops would have to edit HTML in place, revisions per element are hard to keep, and the canvas would parse HTML to edit it. |
| A database, as Claude Whiteboards uses | No database in the local server or VS Code; boards must sit in a folder or a GitHub library like every other artifact. |
| **JSON source plus a generated static render** (chosen) | Ops and revisions are simple; the static render keeps every existing tool (preview, check, export, publish, library index, Claude artifact publish) working with no board-specific path. |

The render is regenerated after every successful op batch and is never edited by hand. A hand edit to `index.html` is overwritten on the next op and register reports it.

### The element model is a superset that maps both ways

The element types follow what Claude Whiteboards, Miro and tldraw share, so add-board-bridge can map without losing structure. Where one board has something the others lack (Miro's kanban, tldraw's freehand), it maps to the nearest neutral element and keeps the original in `extra` for a round trip. Element ids are short (`e1`, `e2`, …) and never words, so ids carry no content.

Coordinates are CSS pixels at zoom 1 on an unbounded plane per page. Colours are named (yellow, peach, pink, green, blue, purple, white, grey for fills; ink, terracotta, blue, green, purple for lines and words) so a board can be restyled by a design system without editing elements; any `#rrggbb` is still allowed.

### Layout is an op, not a model skill

Agents produce messy boards when they place every element by coordinates. The ops engine offers:

- `near`: place beside an element (`side`, `gap`), shifting neighbours along when space is taken.
- `layout` on a group or section: `row`, `grid` (columns), `flow` (rank and lane, as the `diagram` skill already does), `tree`, `timeline` (time as distance, with a scale given in units per day).
- Auto-size: a note or shape without `w`/`h` is sized to its words with the same text metrics the renderer uses.
- Arrow routing: orthogonal routes that avoid other elements, with the label placed in the clear.

Explicit coordinates still win when given, so a person's placement is never undone by layout.

### Revisions per element, a version per board, and claims

Every element has `rev`, raised on each change; the board has `version`, raised on each op batch. An op names the `rev` it read for each element it changes; a mismatch refuses the whole batch and returns the current elements, so the agent rereads only those. `add` needs no rev. This is the same rule as Claude Whiteboards' `ifVersion`, applied per element so a person moving one note does not block the agent writing another.

A claim is `{ by, region | ids, until }`. The canvas draws it as a labelled frame. It does not lock anything; it tells people where the agent is working. Claims expire after two minutes without a write.

### Context is an outline first

`get_feima_design_board` returns an outline by default: sections with their element ids and first words, arrows as pairs, counts of votes, open questions with any answers, comments, and the change log since `sinceVersion`. Full elements come with `detail: "full"` or a list of ids. A 400-element board then costs a few thousand tokens, not a hundred thousand.

### Checks reuse the artifact check

Board checks run inside `check_feima_design_artifact` as a board branch, so check history, screenshots and the critic all apply. Geometry checks (overlap, cut-off words, arrow crossings) run on `board.json` with the renderer's metrics; readability at fit runs on the screenshot.

## Risks / Trade-offs

- **Text metrics differ between the server and browsers,** so auto-sized boxes may be a little off. The canvas reports measured sizes back on first render and the board stores them, so the next op uses real sizes.
- **Two sources of truth if someone edits `index.html`.** Register warns and the next op overwrites it; the docs say so.
- **The format will grow** (kanban, mind map). `formatVersion` in `board.json` and a reader that keeps unknown fields protect older hosts.

## Open Questions

- Should a board default to one page or allow pages from the start? Proposed: pages in the format now, one page by default, with "new page" in the canvas.
