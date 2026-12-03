## 1. Interior

- [ ] 1.1 Book interior PDF: pages in plan order at trim plus bleed, boxes per page, page rule check first; images downsampled to 300 dpi in slot; tests
- [ ] 1.2 Hosted: run book exports as jobs; report file size

## 2. Printers

- [ ] 2.1 Read Lulu's and Blurb's published PDF specs for photo books (sizes, bleed, pages, spine table, colour/PDF standard); add profiles only from their pages with source and date; record in design.md what each accepts
- [ ] 2.2 `kind: "book"` profile shape in printHouses.ts and the content guard; tests
- [ ] 2.3 `printHouse` for books: page rules, bleed, spine, colour warnings

## 3. Cover

- [ ] 3.1 Cover plan slots (front, back, spine) and cover sheet render with computed spine; `spineMm` override; spine text minimum; tests

## 4. Hand-off and proof

- [ ] 4.1 `photo-order` export: renamed photos in plan order plus captions.txt; tests
- [ ] 4.2 Book support in the showcase share link and flip-through preview

## 5. Docs

- [ ] 5.1 Print guide "Print a photo book" (PDF printers, editor-only sites with photo order); export reference; docs check passes
