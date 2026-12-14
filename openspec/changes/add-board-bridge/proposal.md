Roadmap area: Import and export (second: Professional workflows)

## Why

Teams already keep boards in Miro, FigJam, Claude Whiteboards, tldraw and Excalidraw. A kit board should be able to start from one of those and go back to one, so the kit's board is a place to work, not a silo ("Whiteboard capability: survey and build assessment", 5 Dec 2026: Miro is the board present in every host the kit targets, through its own connectors). Depends on add-board-format.

## What Changes

- **File formats the kit reads and writes itself:** Excalidraw (`.excalidraw` JSON) and tldraw (`.tldr`) files, both directions, and Mermaid flowcharts and mind maps in. These need no account and work in every host, including the hosted gateway through upload.
- **Connector boards through the agent.** For Miro, Claude Whiteboards and FigJam the kit never calls the service. `export_feima_design_board` returns the board in that board's own shape (Miro's canvas SVG for `canvas_create_from_svg`, Claude Whiteboard elements for `db_write`, a FigJam diagram spec for Figma's `generate_diagram`), and the skill tells the agent which of its host's tools to call. `import_feima_design_board` takes what the agent read with that host's tools (`canvas_read_as_svg`, `db_list` of a whiteboard, `get_figjam`) and maps it to a kit board.
- **Mapping rules,** one table per format: notes and shapes, sections and frames, arrows with labels, tables, images, sketches (to the target's wireframe or image), link cards (to a link with the design's published URL). Anything a format can't hold is listed in the reply as not carried over, never silently dropped. Each element keeps its source id in `extra.source`, so a re-import updates the same elements instead of duplicating them.
- **Origin and round trips.** An imported board records `metadata.origin` (service, board URL, time). Exporting back to the same board writes only elements changed since the import, when the target supports updates (Miro's `canvas_update_from_svg`, Claude Whiteboard `db_write` with versions).
- **Routing.** "Send this board to Miro", "open my Miro board here", "import this Excalidraw file" and "put this on our Claude whiteboard" go to the board skill's bridge section. When a needed connector isn't connected, the skill says which one and offers the file route instead.

Not in this change: live two-way sync with an external board (a re-import or re-export is a deliberate step), Lucid, Whimsical and Zoho boards (later, on request).

## Capabilities

### New Capabilities
- `board-bridge`: file import and export (Excalidraw, tldraw, Mermaid), agent-mediated import and export for Miro, Claude Whiteboards and FigJam, mapping rules, origin and round trips.

### Modified Capabilities
None.

## Impact

- `packages/core`: `board/bridge/` with one mapper per format, round-trip ids, the "not carried over" report.
- `packages/mcp-server`: `import_feima_design_board` and `export_feima_design_board` (format, file path or inline content); gateway accepts uploads for file formats.
- `packages/content`: bridge section in `feima-design-board`; the `hand-drawn-diagrams` entry points to the Excalidraw route.
- Fixtures: sample files and recorded connector reads for each format (hand-made until live probes).
- Docs: Boards guide (bring boards in and out), tools reference, CHANGELOG, roadmap.
- Effort: about 1 week, plus live probes with real Miro, Claude Whiteboard and FigJam boards.
