## 1. Probe

- [ ] 1.1 Read one of Iven's canvases with the Artifact tool; record the file set, uploads, interactive artboards and what Share › Export offers; decide go/no-go for the converter

## 2. Converter

- [x] 2.1 Parse `canvas.json` (boards, order, pages, sizes, `expand`)
- [x] 2.2 Convert `.dc.html`: holes from defaults and sandboxed `renderVals()`, `<sc-if>`, `<sc-for>`, `<dc-import>`; `import-partial` findings
- [x] 2.3 Rewrite `/_blob/` URLs to saved files and prototype links to relative links
- [x] 2.4 Register each artboard with source metadata; re-import by content hash; `import-format-unknown` for untested releases

## 3. Tool and skills

- [x] 3.1 `import_feima_design_canvas` in MCP and the gateway (not VS Code)
- [x] 3.2 Suggested moments from interactive artboards and flows
- [x] 3.3 Claude-only skill guidance: read, import, showcase, then a link card on the canvas through the type's own flow
- [x] 3.4 Docs: import guide section, tools reference, CHANGELOG

## 4. Verification

- [ ] 4.1 Unit tests with a fixture canvas; one live import and showcase from Claude Desktop

## Notes from the implementation

- Built before the probe (1.1), against the format as the Design type's instructions describe it, and tolerant of variants (boards as a list or a map, `w`/`h` or `width`/`height`, `test`/`if` on `<sc-if>`, `each`/`in` on `<sc-for>`, links as `href` to a `.dc.html` or `data-dc-goto`/`data-goto`/`data-link`). `TESTED_CANVAS_RELEASES` is empty, so every import reports `import-format-unknown` until the probe confirms a release; the probe should also check the attribute names above against a real canvas and add a fixture from it.
- `renderVals()` runs in a fresh vm context with no host objects (null-prototype global, props as JSON text, result read back as a string), no eval or wasm, microtasks inside the 1 s limit. Node's vm is not a security boundary, so the hosted server never runs it: it imports with the defaults and says so (`import-partial`).
- Component and artboard names never reach outside the folder (base names only).
- A canvas with several artboards becomes one collection (`canvas-<name>`), so the preview, prototype export and showcase follow its links.
- 3.4: no import guide exists, so the docs are a section of the showcase guide plus the tools reference.
