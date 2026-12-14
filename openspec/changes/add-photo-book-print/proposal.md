## Why

A photo book is only finished when it's printed. The kit already writes print PDFs with TrimBox, BleedBox and crop marks for posters and cards, and it has print-house profiles, but only for card printers. Book printers that accept a PDF upload (for example Lulu and Blurb) want two files: an interior PDF with every page at trim plus bleed, and a cover PDF laid out as back cover, spine and front cover, with the spine width set by the page count and paper. Consumer photo book sites such as Mixbook and Shutterfly only take photos through their own editors, so for them the kit can only hand over the ordered photos.

This change depends on add-photo-book-layout.

## What Changes

- **Interior PDF.** Exporting a photo book as `pdf` writes one PDF with every page at trim plus bleed, with TrimBox and BleedBox set, in reading order. Crop marks are optional. Page count is checked against the format or printer before rendering.
- **Cover and spine.** A photo book plan may have a `cover` (front, back and spine slots). Export writes `<name>-cover.pdf`, one sheet of back plus spine plus front plus bleed. The spine width comes from the printer profile's formula (page count × paper thickness, plus any fixed extra), or from a `spineMm` the user gives. Spine text is dropped with a warning when the spine is narrower than the profile's minimum for text.
- **Book printers in `print-houses.json`.** Profiles gain `kind: "book"` with the book formats they take, page-count rules (minimum, maximum, step), bleed, the spine formula per paper, cover wrap extras, and colour notes. Profiles are added only from each printer's own published specifications, with a source and a check date, as the card profiles are. `printHouse` on export uses the profile's page rules, bleed and spine.
- **Colour and PDF standard.** We need to verify what each printer accepts: RGB with an embedded profile, or PDF/X only. The kit's PDFs are RGB today. If a printer requires PDF/X or CMYK, that printer's profile says so, export warns, and the guide explains how to convert. Conversion inside the kit is not in this change.
- **Hand-off for editor-only services.** `export` with `format: "photo-order"` writes a zip of the chosen photos, renamed in book order (`001-tokyo-017.jpg`), plus a short text file with captions per page. Users of editor-only sites can then auto-fill those sites in the right order.
- **Proof.** The flip-through preview and the share link from add-design-showcase work for books, so family can look before ordering.

Not in this change: uploading or ordering from a printer, price quotes, CMYK conversion, hardcover case-wrap variants beyond what the first profiles need.

## Capabilities

### New Capabilities
- `photo-book-print`: interior and cover PDFs for photo books, and the editor-only photo hand-off.

### Modified Capabilities
- `print-export`: book printer profiles with page rules and spine formulas.

## Impact

- `packages/core/src/poster/printPdf.ts` and `exportArtifact.ts`: multi-page book interior, cover sheet with computed spine, `photo-order` export.
- `packages/core/src/poster/printHouses.ts` and the content guard: `kind: "book"` profiles, page rules, spine formula.
- `packages/content/local/print-houses.json`: first book printers, from their own pages.
- Tool schemas, CLI flags, print guide section "Print a photo book".
