## Context

`printPdf.ts` already prints a card at trim plus bleed and marks TrimBox and BleedBox with pdf-lib. Row exports already make multi-page PDFs. A book interior is the same thing at a larger page count. The new parts are the cover sheet, whose width depends on the page count, and printer profiles that carry page rules.

## Decisions

**1. Interior reuses the print card path.** Each book page is a print card. The export prints them in order into one PDF and sets the boxes per page. Page count is validated first, against the printer when `printHouse` is given and against the format otherwise.

**2. Spine from the profile, never guessed.** A book profile carries `spine: { perPageMm, extraMm, minTextMm }` per paper option, copied from the printer's published table. Without a profile, the user gives `spineMm`, or the export fails and asks for it. The cover sheet width is back + spine + front + 2 × bleed (plus any wrap the profile names).

**3. Profile shape (book).**

```json
{
  "id": "example-book-printer",
  "kind": "book",
  "label": "…",
  "source": "<printer's spec page>",
  "checkedAt": "2026-12-…",
  "formats": [{ "format": "photobook-square-20", "type": "pdf", "bleedMm": 3.175 }],
  "pages": { "min": 24, "max": 240, "step": 2 },
  "papers": [{ "id": "premium-lustre", "spine": { "perPageMm": 0.0, "extraMm": 0.0, "minTextMm": 0.0 } }],
  "colour": "RGB accepted with sRGB profile",
  "notes": "…"
}
```

Numbers above are placeholders. The real values come only from the printer's page (task 2.1).

**4. RGB stays, with an honest warning.** pdf-lib can't convert to CMYK, and doing it properly needs an ICC engine. Each profile states what the printer takes, and the export warns when it wants something the kit can't produce. The guide links the printer's own conversion advice.

**5. Photo order zip for editor-only sites.** This takes little code and is useful on its own. Photos are renamed `NNN-<chapter>-<photo#>.jpg` in plan order, plus `captions.txt`. It works on every host because it's just a file download.

## Risks / Trade-offs

- [Printer specs change] → source and check date per profile, named in the export result.
- [Large interiors] → 100 pages of 300 dpi photos can reach hundreds of MB. Images are embedded at the size needed for 300 dpi in their slot, not at the original size, and the export reports the file size. Hosted exports run as jobs, as long exports do today.
