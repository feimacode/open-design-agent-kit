## 1. Survey and fixtures

- [x] 1.1 Survey existing readers and imports (proposal table, 9 December 2026)
- [ ] 1.2 Fixtures: a PowerPoint deck with masters, groups, a table and a picture crop; a born-digital PDF flyer; a scanned PDF page; an SVG poster with text, a group and a script; a Canva PPTX and PDF download; a PNG poster

## 2. Shared model

- [ ] 2.1 Move the Canva rebuild into `layoutModel.ts` and `layoutWriter.ts` (fonts, pictures, origin, re-import, collection and deck, findings, reply); Canva tests unchanged
- [ ] 2.2 Shared fidelity module (from `canvaFidelity.ts`) with a reference from the file's own render

## 3. Readers

- [ ] 3.1 PPTX: positions, groups, rotation, text frames, placeholders from layout and master, theme, presets, crops, tables, notes
- [ ] 3.2 PDF through pdf.js in the browser: text items, regrouping, vector layer, pictures, scan detection
- [ ] 3.3 SVG: cleaning, assets, text, named groups, outlined text
- [ ] 3.4 Picture route: `needs-visual-rebuild` steps, crops on request, callback, approximate mark

## 4. Tool and guards

- [ ] 4.1 `import_feima_design_file` in MCP, gateway and VS Code; byte sniffing; hand-off to the HTML and Canva imports
- [ ] 4.2 `write_feima_design_file` accepts `.pdf` and `.pptx`
- [ ] 4.3 Ownership question before public publish, shop and template; Canva-file photo question

## 5. Skills and docs

- [ ] 5.1 Routing in the main, edit and poster skills; the deck-from-source and design-system-source lines say when to use which
- [ ] 5.2 Guide section, tools reference, CHANGELOG, ROADMAP

## 6. Verification

- [ ] 6.1 Unit tests per reader from the fixtures, and fidelity scores recorded per fixture
- [ ] 6.2 Live: Iven's Canva poster as a PPTX download and a PDF download, compared with the connector import
