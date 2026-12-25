## Context

A display font is a small set of glyphs that share one grid, one weight and one spacing. The agent already draws logos and icons as SVG on a grid, and opentype.js already turns outlines into an OTF. The new work is a source format the agent can draw in, a build step that produces files browsers and design apps accept, and checks that catch what makes a home-made font look wrong.

## Decisions

### Source layout

```
font-<name>/
  font.json                    family, style, metrics, character set, owner, licence, kerning
  glyphs/
    A.svg  B.svg  ...  zero.svg  period.svg  space.svg
  build/                       written by the build tool
    <Family>-<Style>.otf
    <Family>-<Style>.woff2
    font.css
    specimen.html
```

Glyph files are named by their PostScript glyph name (`A`, `zero`, `ampersand`), so names are safe on every file system and map to Unicode through the Adobe Glyph List. `font.json` may override the code point.

### Glyph coordinates

Each glyph SVG uses font units directly: `viewBox="0 0 <advance> <unitsPerEm>"`, `unitsPerEm` 1000, with the baseline at `y = ascender` (800 by default). The viewBox width is the advance width, so side bearings are the space left and right of the drawing. The build flips y (`fontY = ascender - svgY`). The stage shows the metric lines (baseline, x-height, cap height, ascender, descender and the overshoot band) behind the glyph, so the agent and the user see the grid.

Probe note: opentype.js 1.3.4 has no SVG path reader. The builder parses absolute and relative `M L H V C S Q T A Z` itself (arcs converted to cubics), and reads `<rect>`, `<circle>`, `<ellipse>`, `<polygon>` and `<polyline>` as paths.

### Lines become outlines

Fonts hold filled outlines only. A glyph drawn with strokes is outlined at build with `pathkit-wasm` (Skia PathKit): `stroke()` with the glyph's width, cap and join, then `simplify()` to merge overlapping contours and fix winding. Filled glyphs are simplified too, because overlapping shapes (a K's arm over its stem) are legal in CFF but some apps and validators reject them. In Node, PathKit needs its WebAssembly passed as `wasmBinary` (a file path makes it call `fetch`).

### Files written

- OTF (CFF outlines) with opentype.js: `cmap`, `head`, `hhea`, `maxp`, `name`, `OS/2` (with `sCapHeight`, `sxHeight` and the weight class), `post`.
- Kerning in `GPOS`: opentype.js writes no kerning (checked: `kerningPairs` is dropped on write). The builder appends its own `GPOS` table: one PairPos format 1 lookup (XAdvance) under a `kern` feature for the DFLT and latn scripts, with the pairs listed in `font.json`. Changed during the build: the first plan was a format 0 `kern` table, but Chrome ignores `kern` in CFF fonts (measured: "AV" set no tighter), while the `GPOS` pair applies in Chrome from both the OTF and the WOFF2. GPOS classes stay out of scope.
- Contour direction: PathKit's simplify leaves contour directions as they fall, and fonts fill by the non-zero rule, so the builder sets each contour's direction by nesting (outer counter-clockwise, holes clockwise). Found on the Kiln sample, where D, P and Q filled in.
- WOFF2 with `wawoff2` (Google's encoder as WebAssembly).
- `font.css`: `@font-face` with the WOFF2 first and the OTF second, `font-display: swap`. The OTF stays beside the WOFF2, because SVG export outlines text with opentype.js, which can't read WOFF2.
- `specimen.html`: the full set, a waterfall from 12 to 160 px, sample headlines from the brief, the character set with missing characters marked, and the metrics. It is registered as an HTML design, so preview, comments and checks work on it.

### Names, owner and licence

`name` IDs 1, 2, 4 and 6 come from `font.json`; ID 0 (copyright) and ID 13/14 (licence) from its owner and licence. The default is "All rights reserved" for the owner; `"licence": "OFL-1.1"` writes the SIL Open Font License text and URL. The family name is checked against the Google Fonts list and the kit's design systems, so a home-made font never shadows a real one.

### Fonts in design systems

```
<design-system>/fonts/
  <Family>-<Style>.woff2
  <Family>-<Style>.otf
  font.css
```

`tokens.css` sets `--font-display: "<Family>", <fallback stack>`, and `DESIGN.md` gains a line naming the font, its character set and its licence. Designs link `fonts/font.css` beside the system's other files. Text in the font that uses a character outside its set falls back to the next family in the stack, and the font check reports it.

### Hosted gateway

Build runs in the same process as other tools: opentype.js is plain JavaScript, PathKit and wawoff2 are WebAssembly. Outputs come back as download links like other exports.

## Risks

- Models draw letters less evenly than icons: stems drift, curves wobble, spacing is uneven. Mitigation: a starter set (`HONS0`) approved before the rest, stems and spacing measured by the checks, glyphs built from a few primitives on the grid, and the specimen shown each round.
- Spacing by eye is the hardest part of type design. Mitigation: side bearings start from rules (straight sides equal, round sides about 60% of that) and the check reports outliers; kerning is limited to a short list of pairs the check suggests (`AV`, `LT`, `TA` and similar).
- Overlap removal can change a shape at sharp joins. Mitigation: the check compares each glyph's render before and after the build.
- `pathkit-wasm` was last published in 2025. It is small, Skia-based and only used at build; if it stops working, the same calls exist in `canvaskit-wasm`.
