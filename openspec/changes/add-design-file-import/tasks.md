## 1. Survey and fixtures

- [x] 1.1 Survey existing readers and imports (proposal table, 9 December 2026)
- [x] 1.2 Fixtures, built in the tests: a PowerPoint deck with a master, placeholders, bullets, a group, a table and a picture crop; a born-digital PDF flyer; a scanned PDF page; an SVG poster with text, a group and a script; a PowerPoint marked as made by Canva; a PNG poster; a JPEG named .png. Real files (a designer's deck, Canva downloads) are left for 6.2

## 2. Shared model

- [x] 2.1 Move the Canva rebuild's writer into `layoutWriter.ts` (documents, origin, re-import, collection and deck, grouped findings) and its fonts into `importFonts.ts`; the file readers' element model and renderer is `layoutModel.ts`; Canva tests unchanged
- [x] 2.2 Shared fidelity module (from `canvaFidelity.ts`) with a reference from the file's own render

## 3. Readers

- [x] 3.1 PPTX: positions, groups, rotation, text frames, placeholders from layout and master, theme, presets, crops, tables, notes
- [x] 3.2 PDF through pdf.js in the browser: text items, regrouping, vector layer, pictures, scan detection
- [x] 3.3 SVG: cleaning, assets, text, named groups, outlined text
- [x] 3.4 Picture route: `needs-visual-rebuild` steps, crops on request, callback, approximate mark

## 4. Tool and guards

- [x] 4.1 `import_feima_design_file` in MCP, gateway and VS Code; byte sniffing; hand-off to the HTML and Canva imports
- [x] 4.2 `write_feima_design_file` accepts `.pdf` and `.pptx`
- [x] 4.3 Ownership question before public publish, shop and template; Canva-file photo question

## 5. Skills and docs

- [x] 5.1 Routing in the main, edit and poster skills; the deck-from-source and design-system-source lines say when to use which
- [x] 5.2 Guide section, tools reference, CHANGELOG, ROADMAP

## 6. Verification

- [x] 6.1 Unit tests per reader from the fixtures, and fidelity scores per fixture (flyer PDF 96%, SVG poster at least 90%, scan rebuild checked against the page)
- [ ] 6.2 Live: Iven's Canva poster as a PPTX download and a PDF download, compared with the connector import
