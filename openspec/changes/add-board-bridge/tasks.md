## 1. File formats

- [ ] 1.1 Excalidraw mapper, both directions
- [ ] 1.2 tldraw mapper, both directions
- [ ] 1.3 Mermaid flowchart and mind map in

## 2. Connector formats

- [ ] 2.1 Miro canvas SVG out and in; update path with `data-miro-id`
- [ ] 2.2 Claude Whiteboard elements out and in; version pins on update
- [ ] 2.3 FigJam: diagram spec out, `get_figjam` result in

## 3. Tools and skill

- [ ] 3.1 `import_feima_design_board` and `export_feima_design_board` in the MCP server, gateway (uploads) and VS Code (files only)
- [ ] 3.2 `notCarried` report; `metadata.origin`; source ids; re-import in place; changed-only export
- [ ] 3.3 Bridge section in `feima-design-board`; connector-missing message; `hand-drawn-diagrams` points to the Excalidraw route

## 4. Checks and docs

- [ ] 4.1 Fixture tests for each mapper, including round trips
- [ ] 4.2 Live probes: a real Miro board from ChatGPT, a Claude Whiteboard from Claude Desktop, a FigJam board through Figma's connector
- [ ] 4.3 Docs: Boards guide (in and out), tools reference, CHANGELOG, roadmap Shipped
