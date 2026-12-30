Roadmap area: Design systems (with Professional workflows)

## Why

A brand's lettering is often its most recognisable part, and it stops at the logo. Headlines in the brand's designs fall back to a Google font that only roughly matches the wordmark. Type designers solve this with a small display font: the brand's capitals, digits and a little punctuation, drawn on one grid and built into a font file. It is a few dozen glyphs, the same size of job as an icon set, and the drawing is SVG.

Iven asked on 25 December 2026 whether font design is a good use of SVG, and whether the kit could draw letters in SVG and build the font with opentype.js. A probe that day built `KilnDisplay.otf` from the Kiln sample's four SVG letters with the opentype.js the kit already bundles, and Chrome loaded it and set text with it. Line outlining (`pathkit-wasm`) and WOFF2 compression (`wawoff2`) were also tested in Node the same day.

This change is for display fonts only: capitals, digits and punctuation for headlines, posters and wordmarks. Text fonts (hundreds of glyphs, kerning classes, hinting for small sizes) are specialist work that open Google fonts already do better, and are out of scope.

### What the kit already has (checked 25 December 2026, on dev)

| Existing piece | What it does | Reuse here |
|---|---|---|
| `opentype.js` 1.3.4 in core | Reads fonts to turn text into shapes for SVG export | Writes the OTF (CFF outlines, `cmap`, `name`, `OS/2`); writes no kerning (checked) |
| SVG designs (kind `svg`), SVG stage, SVG checks | Glyph files are previewed and checked like any SVG design | Each glyph is an SVG design |
| `feima-design-logo`, logo-pack samples (Luma, Kiln) | Wordmarks drawn as letters on a grid | The letters a font starts from |
| Design system export, Claude Design export | Carry `woff2`, `ttf` and `otf` files and keep local `@font-face` families | Carry the built font |
| SVG export text-to-shapes | Outlines text from the page's own font files | Works with the built OTF (opentype.js can't read WOFF2, so OTF stays beside it) |

## What Changes

- **Font sources as SVG.** A font is a folder `font-<name>/` with `font.json` (family, style, metrics, character set, owner, licence) and one SVG per glyph in `glyphs/`, drawn in font units on the font's grid (baseline, cap height, x-height, overshoot lines). Glyphs are filled shapes or lines; lines are outlined at build.
- **Build tool.** New `build_feima_design_font` reads the folder, outlines lines, removes overlaps, writes `<Family>-<Style>.otf` and `.woff2`, a `font.css` with the `@font-face` rule, and a specimen page, then runs the font checks. Kerning pairs listed in `font.json` are written in a `GPOS` table (a `kern` feature), which browsers apply.
- **Font skill (`feima-design-font`).** From a brief or from a logo pack's wordmark, the agent sets the grid and metrics, draws a starter set (`HONS` and `0`) for the user to approve, then the declared character set, builds, checks and fixes. It offers to add the font to the design system as `--font-display`.
- **Fonts in design systems.** A design system gains an optional `fonts/` folder holding the WOFF2, OTF and `font.css`; designs link `font.css`, so headlines use the brand's own letters. Design system, Claude Design and SVG exports carry or use the files.
- **Original fonts only.** The skill won't trace, copy or rename an existing font, or convert someone else's font file into a "new" one. It records the owner and licence in the font's name table (all rights reserved by default, SIL OFL 1.1 if the owner picks it).
- **A sample.** A `display-font` catalog entry and a remixable example: Kiln Display (A to Z, 0 to 9, basic punctuation), built from the Kiln wordmark.

Not in this change: text fonts, lowercase-and-text sets, variable fonts, colour fonts (OpenType-SVG or COLR), hinting, icon fonts (SVG sprites replace them), GPOS kerning classes.

## Capabilities

### New Capabilities
- `display-fonts`: font sources as SVG glyphs, the build tool, the font skill, fonts in design systems.
- `font-checks`: checks on a font's glyphs and on designs that use it.

### Modified Capabilities
None. Design systems gain an optional `fonts/` folder that older systems simply lack.

## Impact

- Core: font source reader and builder (`generation/fontBuild.ts`), SVG path parsing into opentype.js paths, `GPOS` kerning writer, font checks (`export/fontChecks.ts`), design system `fonts/` handling.
- Dependencies: `pathkit-wasm` (BSD-3-Clause, about 400 KB) to outline lines and remove overlaps; `wawoff2` (MIT, about 1.3 MB) for WOFF2. Both are WebAssembly and run on the hosted gateway too.
- MCP server, gateway (tool list), VS Code tool, CLI `font build`; content: new skill `feima-design-font`, catalog entry `display-font`, Kiln Display example, routing lines, a logo skill line offering the font.
- Docs: guide section in `svg-logos-icons.md`, tools reference, quality rules, CHANGELOG, ROADMAP.
