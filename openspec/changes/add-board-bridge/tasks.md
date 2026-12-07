## 1. File formats

- [x] 1.1 Excalidraw mapper, both directions
- [x] 1.2 tldraw mapper, both directions
- [x] 1.3 Mermaid flowchart and mind map in

## 2. Connector formats

- [x] 2.1 Miro canvas SVG out and in; update path with `data-miro-id`
- [x] 2.2 Claude Whiteboard elements out and in; version pins on update
- [x] 2.3 FigJam: diagram spec out, `get_figjam` result in

## 3. Tools and skill

- [x] 3.1 `import_feima_design_board` and `export_feima_design_board` in the MCP server, gateway (uploads) and VS Code (files only)
- [x] 3.2 `notCarried` report; `metadata.origin`; source ids; re-import in place; changed-only export
- [x] 3.3 Bridge section in `feima-design-board`; connector-missing message; the Excalidraw route is named in `feima-design-board` (`hand-drawn-diagrams` is upstream-synced content, left unchanged)

## 4. Checks and docs

- [x] 4.1 Fixture tests for each mapper, including round trips
- [ ] 4.2 Live probes: a real Miro board from ChatGPT, a Claude Whiteboard from Claude Desktop, a FigJam board through Figma's connector (needs live connectors)
- [x] 4.3 Docs: Boards guide (in and out), tools reference, CHANGELOG, roadmap Shipped
