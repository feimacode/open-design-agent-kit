## 1. Interior

- [x] 1.1 Book interior PDF: pages in plan order at trim plus bleed, boxes per page, page rule check first; images downsampled to 300 dpi in slot; tests
- [x] 1.2 Hosted: run book exports as jobs; report file size

## 2. Printers

- [x] 2.1 Read Lulu's and Blurb's published PDF specs for photo books (sizes, bleed, pages, spine table, colour/PDF standard); add profiles only from their pages with source and date; record in design.md what each accepts (done for Lulu hardcover and paperback; Blurb gives spine widths only from its interactive calculator, so no Blurb profile, and `spineMm` covers it)
- [x] 2.2 `kind: "book"` profile shape in printHouses.ts and the content guard; tests (done as an optional `book` block on a print house rather than a `kind`)
- [x] 2.3 `printHouse` for books: page rules, bleed, spine, colour warnings

## 3. Cover

- [x] 3.1 Cover plan slots (front, back, spine) and cover sheet render with computed spine; `spineMm` override; spine text minimum; tests

## 4. Hand-off and proof

- [x] 4.1 `photo-order` export: renamed photos in plan order plus captions.txt; tests
- [ ] 4.2 Book support in the showcase share link and flip-through preview (moved to add-photo-book-mode, tasks 2.4 and 3.3)

## 5. Docs

- [x] 5.1 Print guide "Print a photo book" (PDF printers, editor-only sites with photo order); export reference; docs check passes
