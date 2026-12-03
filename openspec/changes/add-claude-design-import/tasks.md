## 1. Probe

- [ ] 1.1 Read one of Iven's canvases with the Artifact tool; record the file set, uploads, interactive artboards and what Share › Export offers; decide go/no-go for the converter

## 2. Converter

- [ ] 2.1 Parse `canvas.json` (boards, order, pages, sizes, `expand`)
- [ ] 2.2 Convert `.dc.html`: holes from defaults and sandboxed `renderVals()`, `<sc-if>`, `<sc-for>`, `<dc-import>`; `import-partial` findings
- [ ] 2.3 Rewrite `/_blob/` URLs to saved files and prototype links to relative links
- [ ] 2.4 Register each artboard with source metadata; re-import by content hash; `import-format-unknown` for untested releases

## 3. Tool and skills

- [ ] 3.1 `import_feima_design_canvas` in MCP and the gateway (not VS Code)
- [ ] 3.2 Suggested moments from interactive artboards and flows
- [ ] 3.3 Claude-only skill guidance: read, import, showcase, then a link card on the canvas through the type's own flow
- [ ] 3.4 Docs: import guide section, tools reference, CHANGELOG

## 4. Verification

- [ ] 4.1 Unit tests with a fixture canvas; one live import and showcase from Claude Desktop
