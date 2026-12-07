## Why

On 7 December 2026 we surveyed how a photo book behaves in the kit's previews ([survey](https://claude.ai/artifact/C1BNzs1EQq6y56B8qa5VhC)). A sample 12-page book (6 spreads, 3.0 MB of photos) opened everywhere, but four things are plainly broken:

- **The Checks panel is empty for books.** `checkPhotoBook` never calls `saveCheckRun`, so the browser preview shows no result and the inline preview has no screenshots to fall back on.
- **The inline preview (Claude Desktop, ChatGPT) breaks on real albums.** It inlines the original photos. The 3.0 MB sample already made a 2.4 MiB bundle; phone photos (3 to 6 MB each) pass the 5 MiB limit after a handful, and then the fallback has nothing to show.
- **Hosted viewer and published links show broken images.** The viewer copies only the book's own folder (`copyDesign(path.dirname(entry))`), and the photos live in `photos/<set>/` beside it.
- **Wrong export buttons.** A book's manifest takes the generic `html` export list, so the inline PNG button fails, the standalone file inlines full-size originals, and the book's real exports (the interior and cover PDFs, photos in order) have no button.

The rendered page also shows a developer note on screen: "Made from album.json: edit the plan, then render again."

These are fixes to the photo book work merged in #197, not new features, so they go first and on their own.

## What Changes

- **Book check runs are saved.** `checkPhotoBook` saves a check run like other artifacts: one screenshot per spread (cover first, when there is one) and the book findings. The Checks panel, the check badge and the inline fallback then work for books.
- **Screen-size photo copies.** Importing photos also writes a screen copy of each photo (WebP, 1,600 px on the long edge, about 150 to 300 KB) beside the 256 px thumbnail. The rendered book uses the screen copies as their image source, and a `data-od-print-src` attribute keeps the original's path. The interior PDF, the cover PDF and the resolution check keep using the originals. Sets imported before this change get their screen copies on the next render.
- **Inline preview fits.** With screen copies, the inline bundle for a 24-page book stays well under 5 MiB. When a book is still too large, the inline preview shows the saved spread screenshots with a note, as it does for other large designs.
- **Hosted viewer copies referenced files.** When the hosted viewer copies a design, it also copies files the design references that sit outside its folder but inside the workspace (a book's screen photos), and rewrites nothing. Files outside the workspace are still refused. (The `site` export and publishing to a host already did this.)
- **Book export buttons.** The inline preview offers "Print PDFs" (interior and cover) and "Photos in order" for a book, and no PNG or PPTX. The book's manifest lists `pdf`, `zip`, `standalone` and `site`. The standalone export inlines the screen copies, not the originals.
- **No developer note on screen.** The header line about `album.json` moves into an HTML comment and the manifest's agent notes, where the agent still reads it.

Not in this change: spread navigation, fit-to-window and the flip-through (add-photo-book-mode), and book-aware comments and verbs (add-photo-book-steering).

## Capabilities

### New Capabilities
- `photo-book-preview`: how a photo book shows and exports in every preview surface: saved check runs, screen-size photos, referenced files on hosted copies, book export buttons.

### Modified Capabilities
None. Requirements are added under `photo-book-preview`, so other kinds keep their behaviour.

## Impact

- `packages/core/src/photobook/book.ts`: save check runs; manifest exports for books; agent note.
- `packages/core/src/photobook/render.ts`: screen `src`, `data-od-print-src`, header moved to a comment.
- `packages/core/src/photos/` (analyze, photoSet): screen copies on import; backfill on render.
- `packages/core/src/photobook/print.ts`: read originals through `data-od-print-src` or the plan, never the screen copy.
- `packages/core/src/preview/server/mcpApp.ts`: export buttons from the manifest for books.
- `packages/core/src/export/exportFormats.ts`: `photo-book` export list.
- `packages/mcp-gateway/src/viewer.ts` and the publish path: copy referenced workspace files.
- Tests for each, plus a guard that the sample book's inline bundle stays under 2 MiB.
