## 1. Mechanism

- [ ] 1.1 `od.source` in `open-design.json`; `exampleSource` in the catalog; folder-escape guard; tests
- [ ] 1.2 Core source-file remix: copy source and data files, import photos as a set, rename the set in `album.json`, render with the kind's tool, register with its metadata, return edit-tool instructions; fallback when the render fails; tests per kind
- [ ] 1.3 `remix_feima_design_example` (MCP, gateway) and VS Code remix orchestrator call the core remix; inline gallery and MCP prompts unchanged but tested with a source-file example

## 2. Menu examples

- [ ] 2.1 Trattoria A4 tri-fold with web menu and 1080p landscape board; check passes; QR to a placeholder link flagged as an example
- [ ] 2.2 Café A4 one-pager from a Square item-library CSV kept in the example
- [ ] 2.3 Wine bar drinks list (Glass/Bottle) with a specials table tent variant
- [ ] 2.4 Baked `example.html` for each; size under 1 MB each

## 3. Photo book example

- [ ] 3.1 Pick 16 to 20 CC0 or public-domain travel photos (Openverse, Wikimedia Commons), check each licence on its page, resize to 2000 px, strip EXIF; `NOTICES.md`
- [ ] 3.2 `album.json` with chapters and captions, rendered on a Lulu hardcover size, 12 to 16 pages; check passes; baked `example.html`; under 6 MB

## 4. Listings, tests and docs

- [ ] 4.1 Gallery build: thumbnails and source downloads for source-file examples
- [ ] 4.2 Content tests: licence notices, size budget, baked render matches source
- [ ] 4.3 Docs: source-file remix in `remix-and-gallery.md`; examples linked from `restaurant-menus.md` and `photo-albums.md`; tools reference for `remix_feima_design_example`; CHANGELOG; docs check passes
- [x] 4.4 Guide indexes: photo albums in `docs/README.md`, restaurant menus in `docs/guides/README.md`
- [ ] 4.5 ROADMAP: move to Shipped when done
