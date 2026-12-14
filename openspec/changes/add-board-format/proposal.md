Roadmap area: Professional workflows (second: Artifact management)

## Why

Claude now has a first-party whiteboard (Claude Whiteboards, beta since 10 November 2026): a shared canvas of notes, sections, arrows, tables, rough screens and drawings that a person and Claude build together. Agents in ChatGPT, Codex and Copilot have nothing like it of their own; they can only reach third-party boards (Miro, tldraw, Whimsical) that need another account. The kit runs in all of those hosts, already has a live preview in each, and is where product work goes next (flows, wireframes, app screens). So a board belongs in the kit: the same kind of experience in every host, ending in real designs ("Whiteboard capability: survey and build assessment", 5 Dec 2026, and Iven's decision on 7 Dec 2026 that it should be a kit capability, with external boards as a bridge).

This change is the foundation: what a board is, how it is stored, and how an agent reads and changes it safely. The interactive canvas (add-board-canvas), recipes (add-board-recipes), sharing (add-board-sharing) and external boards (add-board-bridge) build on it.

## What Changes

- **A board is a kit artifact.** A board folder holds `board.json` (the source of truth), a generated `index.html` (a static render, so every existing preview, check, export, publish and library tool works on it), and its assets. Its manifest has `metadata.surface: "board"` and the usual id, versions and library placement. A new `board` surface joins `surfaces.json`.
- **One neutral element model,** chosen to map cleanly to Claude Whiteboards, Miro, tldraw and Excalidraw (add-board-bridge): `note` (a sticky), `shape` (rect, rounded, pill, ellipse, diamond, hexagon, database, document, cloud, person), `text`, `section` (a titled frame that holds others), `arrow` (joins two elements by id, with sides, label, dash and heads), `table`, `image` (an asset), `sketch` (a rough screen written as HTML and drawn in pen, like the wireframe templates), `drawing` (an SVG picture), `embed` (a small sandboxed working page, such as a poll), `link` (a card pointing at a kit design by id, with its thumbnail), and `vote` (a person's mark on an element). Boards have pages. Comments reuse the design's comment sidecar, anchored to element ids.
- **Layout help in the server, not in the model.** Ops can place an element relative to another (`near`, `side`, `gap`), lay out a group as a row, grid, flow, tree or timeline, size notes and shapes to their words, and route arrows around elements. The model says what goes where in words of structure; the server does the arithmetic. Claude's own whiteboard asks the model to compute every coordinate, which is where boards go messy.
- **Safe edits.** The board has a version and every element a revision. Writes are ops (`add`, `update`, `move`, `remove`, `order`, `group`, `layout`) carrying the revisions they read; a stale op is refused with the element's current state. An agent `claim`s a region before writing, which the canvas shows as a working frame, and releases it after. The agent never rewrites the whole board.
- **Board context for the agent.** Reading a board returns its title and summary, sections, elements by page, open questions, votes counted, comments, and what changed since a given version and who changed it, plus the person's selection and viewport when a canvas has reported them (add-board-canvas). Large boards come back as an outline with ids, with full elements on request.
- **Board checks.** `check_feima_design_artifact` on a board finds overlapping elements, words cut off in their box, arrows crossing elements or ending nowhere, elements outside every section on a sectioned board, more than four colour meanings with no key, and words too small to read when the board is fitted to the screen, each with the element ids and a suggested op.
- **Exports.** PNG, PDF and SVG of a page, a section or the whole board through the existing export path, and a Markdown outline (sections, notes in reading order, arrows as "A → B", open questions, votes) that other skills can take as a brief.
- **Tools:** `create_feima_design_board` (title, page size hint, optional initial ops), `get_feima_design_board` (outline or full, `sinceVersion`, page), `update_feima_design_board` (ops with revisions, `claim`, `release`). All three are in the local server, the hosted gateway and VS Code.

Not in this change: the interactive canvas (add-board-canvas), recipes and skills (add-board-recipes), multi-person live editing (add-board-sharing), and external boards (add-board-bridge). Until add-board-canvas ships, the preview shows the static render.

## Capabilities

### New Capabilities
- `board-format`: the board artifact, element model, ops with revisions and claims, layout help, board context, checks and exports.

### Modified Capabilities
None. The new surface is added to `surfaces.json` as data; register and check gain a board branch stated in the new capability.

## Impact

- `packages/core`: new `board/` (schema and validation, ops engine with revisions, layout helpers and arrow router, static renderer, checks, Markdown outline); `surfaces.json` gains `board`; register writes `metadata.surface: "board"`.
- `packages/mcp-server`: the three tools, annotations, gateway availability list and guidance line.
- `packages/vscode`: the three tools in its language-model tool set.
- `packages/content`: a short board section in the overview skill, pointing at the board skill from add-board-recipes.
- Docs: a "Boards" guide, the board format reference (JSON schema), tools reference, CHANGELOG, roadmap.
- Effort: about 1.5 weeks.
