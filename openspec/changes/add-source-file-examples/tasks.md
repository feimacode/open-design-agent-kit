## 1. Mechanism

- [x] 1.1 `od.source` in `open-design.json`; `exampleSource` in the catalog; folder-escape guard; tests
- [x] 1.2 Core source-file remix: copy source and data files, import photos as a set, rename the set in `album.json`, render with the kind's tool, register with its metadata, return edit-tool instructions; fallback when the render fails; tests per kind
- [x] 1.3 `remix_feima_design_example` (MCP, gateway) and VS Code remix orchestrator call the core remix; inline gallery and MCP prompts unchanged but tested with a source-file example

## 2. Menu examples

- [x] 2.1 Trattoria A4 tri-fold with web menu and 1080p landscape board; check passes Note: no QR in the example; the remix gets one when its web menu is published (sync records the link)
- [x] 2.2 Café A4 one-pager from a Square item-library CSV kept in the example
- [x] 2.3 Wine bar drinks list (Glass/Bottle) with a specials table tent variant
- [x] 2.4 Baked `example.html` for each; size under 1 MB each

## 3. Photo book example

- [x] 3.1 Pick 16 to 20 CC0 or public-domain travel photos (Openverse, Wikimedia Commons), check each licence on its page, resize to 2000 px, strip EXIF; `NOTICES.md` Note: 20 photos of the Cinque Terre from Wikimedia Commons
- [x] 3.2 `album.json` with chapters and captions, rendered on a Lulu hardcover size, 12 to 16 pages; check passes; baked `example.html`; under 6 MB Note: 24 pages, not 12 to 16, because the Lulu hardcover profile takes no fewer (and no photo book format under 20); the check has no errors, and warns that 2000 px photos print under 250 dpi in the larger slots; `example.html` has small copies of the photos inlined
- [x] 3.3 Move the example to the awesome-open-design catalog, so its photos don't add 5.5 MB to every package; the kit keeps the mechanism and the menu examples

## 4. Listings, tests and docs

- [x] 4.1 Gallery build: thumbnails and source downloads for source-file examples
- [x] 4.2 Content tests: licence notices, size budget, baked render matches source Note: menus built by scripts/build-source-examples.ts with the kit's own render; core test checks every item of the source is in example.html
- [x] 4.3 Docs: source-file remix in `remix-and-gallery.md`; examples linked from `restaurant-menus.md` and `photo-albums.md`; tools reference for `remix_feima_design_example`; CHANGELOG; docs check passes
- [x] 4.4 Guide indexes: photo albums in `docs/README.md`, restaurant menus in `docs/guides/README.md`
- [ ] 4.5 ROADMAP: move to Shipped when done
