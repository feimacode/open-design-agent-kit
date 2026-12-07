## Context

The survey (7 December 2026) rendered a 12-page book from 6 sample photos and opened it in the browser preview, built the inline MCP App state, and read the hosted viewer's copy step. All four failures trace back to the book being treated as a plain `html` artifact with photos outside its folder.

## Decisions

**1. Save check runs from the book check, with spread screenshots.** Other kinds save a run through `saveCheckRun(workspaceRoot, outputDir, entryPath, { mode, findings, images })`. The book check already renders spreads for the critic; it passes those images (label `Spread N` or `Cover`) and its findings. Run size is capped like other runs (at most 12 screenshots: cover, first, last and evenly spaced spreads between).

**2. Screen copies live in the photo set, not the book folder.** `photos/<set>/screen/<n>.webp` sits beside the existing thumbs. One copy per photo serves every book made from the set. 1,600 px covers a spread at fit on a laptop and a page at 2× on a phone. WebP at quality 82 keeps a typical phone photo near 200 KB. The browser that already makes the thumbnails makes the screen copies, so no new dependency (sharp is still not one).

**3. Originals are found through the plan, not the HTML.** The print path already knows the set and photo numbers. `data-od-print-src` is kept on each image only so a human reading the HTML can see which file prints; print code doesn't parse it.

**4. Hosted copies follow references inside the workspace.** The viewer scans the entry's HTML for relative `src`/`href` that resolve outside the entry's folder but inside the workspace root, and copies those files to the same relative place in the view directory. The per-file 50 MB cap and the dotfile skip stay. This also helps any design that links shared assets, not only books.

**5. Export buttons from the manifest.** `exportsForKind('photo-book')` returns `['pdf', 'photo-order']`. The inline preview already filters `EXPORT_BUTTONS` by the manifest; it labels them "Print PDFs" and "Photos in order". The browser preview shows the same set in its export menu.

## Risks

- Older books keep their original-photo `src` until re-rendered. The render backfills screen copies, so one re-render fixes them; the check warns "re-render to make screen copies" when it sees originals on screen.
- A hosted copy that follows references could pull in a large photo folder. Only files the entry actually references are copied, each capped at 50 MB.

## Open questions

- Should the check-run screenshots also feed the showcase card for a book? Proposed default: yes, the first spread.
