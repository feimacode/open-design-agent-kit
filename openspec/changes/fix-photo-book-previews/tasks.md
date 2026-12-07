## 1. Check runs

- [ ] 1.1 `checkPhotoBook` saves a check run through `saveCheckRun` with the book findings and up to 12 spread screenshots (cover, first, last, evenly spaced); tests
- [ ] 1.2 Checks panel, check badge and the inline fallback show book runs; test with the sample book

## 2. Screen copies

- [ ] 2.1 Photo import writes `screen/<n>.webp` (1,600 px long edge, quality 82) beside thumbs, with the browser that makes thumbnails; record the path on the photo record; tests
- [ ] 2.2 Render uses screen copies on screen, keeps `data-od-print-src`, and backfills missing screen copies first; tests
- [ ] 2.3 Interior PDF, cover PDF and the resolution check read originals from the plan; test that a PDF image comes from the original
- [ ] 2.4 Check warns "re-render to make screen copies" when a book still shows originals on screen

## 3. Inline preview and exports

- [ ] 3.1 `exportsForKind('photo-book')` = `pdf`, `photo-order`; book manifests use it; labels in the inline and browser previews; no PNG or PPTX for books
- [ ] 3.2 Standalone export of a book inlines screen copies
- [ ] 3.3 Guard test: the sample book's inline bundle stays under 2 MiB; a fixture with 40 large photos stays under 5 MiB

## 4. Hosted copies

- [ ] 4.1 Viewer and publish copy files the entry references outside its folder but inside the workspace; refuse outside; keep the 50 MB cap and dotfile skip; tests
- [ ] 4.2 Live check: publish the sample book and open the link (needs the gateway redeployed)

## 5. Screen note

- [ ] 5.1 Move the `album.json` header into an HTML comment and the manifest notes; update the photo book skill if it mentions the header
