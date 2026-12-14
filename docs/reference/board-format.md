# Board format

A [board](../guides/boards.md) is a folder, by default `<designs folder>/boards/<name>/`:

| File | What it is |
|---|---|
| `board.json` | The board itself: the source of truth. Change it only through the board tools or the canvas. |
| `index.html` | Rendered from `board.json` after every change, with the board's JSON embedded (`<script id="od-board-data">`). If it was edited by hand, the next change says so and renders it again. |
| `index.html.artifact.json` | The manifest: `metadata.surface: "board"`, `metadata.board` (`file`, `version`, `renderedVersion`, element and page counts), `origin` for an imported board and `room` for a shared one. |
| `index.html.comments.json` | Comments, as for any design. |
| `.view.json` | What the person was last looking at in the canvas (page, viewport, selection), kept ten minutes. |
| `.room.json` | Only while shared: the room's server, id and agent token (file mode 600). A library's `.gitignore` keeps it, and `.view.json`, out of git. |
| `exports/` | PNG, PDF, SVG, Markdown and files for other tools. |
| Images | Files an `image` element names, by a path relative to the folder. |

## board.json

| Field | Meaning |
|---|---|
| `formatVersion` | `1`. |
| `title`, `summary` | What the board is about. |
| `version` | Goes up by one with every applied batch. |
| `nextId` | The next element id (`e<n>`). |
| `pages` | `[{ id, name, at }]`, in order of `at`. |
| `elements` | Back to front. |
| `claims` | What the agent (or a person) is working on: `{ by, label, region or ids, until }`, two minutes each. |
| `changeLog` | The last 200 batches: `{ version, by, at, added, changed, removed, votes }`. |
| `origin` | An imported board: `{ service, url, importedAt, version }`. |
| `room` | A shared board: `{ url, viewUrl, id }` (the edit and view links). |

Unknown fields are kept on read and write, on the board and on every element.

## Elements

Every element has `id`, `type`, `rev` (its own revision, up by one on each change), `page`, and usually `x`, `y`, `w`, `h` in board units. Optional on any element: `section` (the section it sits in), `groups`, `locked`, `by` (who changed it last: `agent` or a person's name) and `extra` (`extra.source: { service, id }` for an element imported from another tool).

| Type | Fields |
|---|---|
| `note` | `text`, `color`: `yellow`, `peach`, `pink`, `green`, `blue`, `purple`, `grey` or `white`. |
| `shape` | `kind`: `rect`, `rounded`, `pill`, `ellipse`, `diamond`, `hexagon`, `database`, `document`, `cloud`, `person` or `parallelogram`; `text`, `color`. |
| `text` | `text`, `size`: `small`, `body`, `large`, `title` or `huge`; `ink`. |
| `section` | `text` (its title), `color`, `layout` (how its members are arranged). |
| `arrow` | `from`, `to` (an element id or `[x, y]`), `label`, `dash: true`, `head`: `end` (default), `both` or `none`; `color` (an ink colour). Routed around elements by the server. |
| `table` | `rows`: an array of rows of cells. |
| `image` | `src` (a path in the board folder, or a `data:image` URL), `alt`. |
| `sketch` | `title`, `html` (a rough screen in plain HTML), `style`: `pen`, `marker` or `blueprint`. |
| `drawing` | `svg`. |
| `embed` | `title`, `html`, shown in a sandboxed frame. |
| `link` | `design` (a design id or entry path) or `href` (a web address), `title`; a design link shows its latest check screenshot. |
| `vote` | `on` (an element id), `by`. Counted on the element it is for. |

Text takes `**bold**`, `*italic*` and line breaks. Ink colours (a text's `ink`, an arrow's `color`) are `ink`, `terracotta`, `blue`, `green`, `purple` and `grey`.

The ops that change a board are in the [tools reference](tools.md#update_feima_design_board).
