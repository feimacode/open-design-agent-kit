## Context

The survey (7 December 2026) rendered a 12-page book from 6 sample photos and opened it in the browser preview, built the inline MCP App state, and read the hosted viewer's copy step. All four failures trace back to the book being treated as a plain `html` artifact with photos outside its folder.

## Decisions

**1. Save check runs from the book check, with spread screenshots.** Other kinds save a run through `saveCheckRun(workspaceRoot, outputDir, entryPath, { mode, findings, images })`. The book check already renders spreads for the critic; it passes those images (label `Spread N` or `Cover`) and its findings. Run size is capped like other runs (at most 12 screenshots: cover, first, last and evenly spaced spreads between).

**2. Screen copies live in the photo set, not the book folder.** `photos/<set>/screen/<n>.webp` sits beside the existing thumbs. One copy per photo serves every book made from the set. 1,600 px covers a spread at fit on a laptop and a page at 2× on a phone. WebP at quality 82 keeps a typical phone photo near 200 KB. The browser that already makes the thumbnails makes the screen copies, so no new dependency (sharp is still not one).

**3. Print swaps back to the originals.** Each screen image carries `data-od-print-src` with the original's path. The print path sets every image's `src` to it before it resamples photos to 300 dpi in their slots, so PDFs embed originals (checked with `pdfimages`: 2400 px sources in the sample, not 1600 px copies). The resolution check never read pixels from the page; it uses the set's recorded sizes.

**4. Hosted copies follow references inside the workspace.** The viewer reuses the site export's reference walk (`planSiteBundle`) to find files the entry references outside its folder. When there are some, the copy is rooted at the folder they share with the entry: the design's folder goes to its relative place, each referenced file to its own, and the view's entry becomes a path such as `book/book.html`. `/v/<id>/` then redirects to that path, so the entry's relative links resolve without rewriting the HTML. Designs with no such references keep the old one-folder copy. The per-file 50 MB cap and the dotfile skip stay. The `site` export and publishing to a host already followed references this way, so they needed no change.

**5. Export buttons for books.** The inline preview detects a book from its manifest metadata and offers "Print PDFs" (`pdf`, which makes the interior and the cover) and "Photos in order" (`photo-order`), with no PNG, HTML file or PowerPoint. The manifest's `exports` list is checked against a fixed upstream list, so a book's manifest lists `pdf`, `zip` (the photo order), `standalone` and `site`. The browser preview has no export buttons, so nothing changes there.

## Risks

- Older books keep their original-photo `src` until re-rendered. The render backfills screen copies, so one re-render fixes them; the check warns "re-render to make screen copies" when it sees originals on screen.
- A hosted copy that follows references could pull in a large photo folder. Only files the entry actually references are copied, each capped at 50 MB.

## Open questions

- Should the check-run screenshots also feed the showcase card for a book? Proposed default: yes, the first spread.
