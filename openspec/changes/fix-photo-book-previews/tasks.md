## 1. Check runs

- [x] 1.1 `checkPhotoBook` saves a check run through `saveCheckRun` with the book findings and up to 12 spread screenshots (cover, first, last, evenly spaced); tests
- [x] 1.2 Checks panel, check badge and the inline fallback show book runs; test with the sample book (they read saved runs, so a saved run is enough; the end-to-end test checks the inline fallback has the spreads)

## 2. Screen copies

- [x] 2.1 Photo import writes `screen/<n>.webp` (1,600 px long edge, quality 82) beside thumbs, with the browser that makes thumbnails; record the path on the photo record; tests
- [x] 2.2 Render uses screen copies on screen, keeps `data-od-print-src`, and backfills missing screen copies first; tests
- [x] 2.3 Interior PDF, cover PDF and the resolution check read originals (print swaps to `data-od-print-src`; checked with pdfimages on the sample: 2400 px sources embedded)
- [x] 2.4 Render notes how many photos have no screen copy when no browser was found (done on render rather than on check, where the backfill happens)

## 3. Inline preview and exports

- [x] 3.1 Book export buttons in the inline preview (Print PDFs, Photos in order); book manifests list `pdf`, `zip`, `standalone`, `site` (the upstream manifest list has no `photo-order`); the browser preview has no export buttons
- [x] 3.2 Standalone export of a book inlines screen copies (it inlines what the page's `src` points at)
- [x] 3.3 Guard test: the end-to-end book (40 photos, 24 pages) shows live inline under 5 MiB with WebP photos

## 4. Hosted copies

- [x] 4.1 Viewer and publish copy files the entry references outside its folder but inside the workspace; refuse outside; keep the 50 MB cap and dotfile skip; tests
- [ ] 4.2 Live check: publish the sample book and open the link (needs the gateway redeployed)

## 5. Screen note

- [x] 5.1 Move the `album.json` header into an HTML comment and the manifest's `agentNote` (the skill doesn't mention the header)
