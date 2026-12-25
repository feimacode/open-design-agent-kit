## 1. Build

- [ ] 1.1 Font source reader: `font.json` schema, glyph names to Unicode (Adobe Glyph List), SVG path and shape parsing into opentype.js paths with the y flip
- [ ] 1.2 Outline strokes and merge overlaps with `pathkit-wasm` (BSD-3-Clause, notice bundled); `wasmBinary` loading in Node and the gateway
- [ ] 1.3 OTF with opentype.js (metrics in `OS/2`, names, owner and licence); format 0 `kern` table appended for listed pairs
- [ ] 1.4 WOFF2 with `wawoff2` (MIT); `font.css` (WOFF2 then OTF); specimen page registered as an HTML design
- [ ] 1.5 SVG stage shows the metric lines for glyphs inside a font folder

## 2. Tool and skill

- [ ] 2.1 `build_feima_design_font` in the MCP server, gateway (download links) and VS Code; CLI `feima-design font build <folder>`
- [ ] 2.2 `feima-design-font` skill: brief or wordmark, grid and metrics, starter set approval, full set, build, check, fix, offer to save to the design system; no tracing or renaming of existing fonts
- [ ] 2.3 Logo skill offers "turn the wordmark into a font" after the pack; routing lines in the main and new-design skills
- [ ] 2.4 Design system `fonts/` folder, `--font-display` and the `DESIGN.md` line; design system, Claude Design and SVG exports use the files

## 3. Checks

- [ ] 3.1 `font-missing-glyph`, `font-open-contour`, `font-name-clash`
- [ ] 3.2 `font-off-metrics`, `font-stem-mismatch`, `font-small-size` (render-based, reusing the SVG small-detail measure)
- [ ] 3.3 `font-spacing` and `font-kerning-pair` suggestions
- [ ] 3.4 `font-fallback-text` in the design check; all codes in the quality rules catalogue

## 4. Sample and docs

- [ ] 4.1 Catalog entry `display-font` and the Kiln Display example (A to Z, 0 to 9, punctuation) with the glyph SVGs, OTF, WOFF2 and specimen in `assets/`
- [ ] 4.2 Guide section in `svg-logos-icons.md`, tools reference, CLI reference, quality rules, CHANGELOG, ROADMAP
- [ ] 4.3 Tests: build round trip (parse the OTF back, glyph count, metrics, kerning value), stroke outlining, WOFF2 loads in Chrome, each check code
- [ ] 4.4 Live run: the font skill from the Luma wordmark (stroked letters) in one host
