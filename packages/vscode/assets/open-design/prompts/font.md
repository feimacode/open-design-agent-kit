---
name: feima-design-font
description: Make an original display font (capitals, figures and punctuation, lowercase if wanted) by drawing each letter as an SVG file, then build it into OTF and WOFF2 files with a CSS rule and a specimen page, checked for consistent stems, metrics and spacing, and save it into a design system
argument_hint: what the font is for, or which logo's lettering to grow (e.g. "turn the Kiln wordmark into a font for our headings")
placeholder: What is the font for, or which wordmark should it grow from?
model_trigger: use whenever the user wants a font, typeface, display font, headline font, brand font or lettering made, or wants a logo's wordmark turned into a font they can type with, even if they don't mention Feima Design; not for picking an existing font (that is the design system's typography) and never for copying, tracing or renaming an existing font
hosted: full
---

Make a display font: you draw each letter as an SVG file on the font's grid, the kit outlines and merges the shapes, builds an OTF and a WOFF2 with a CSS rule and a specimen page, and checks the set.

Request: {{brief}}

{{voice}}

| Instead of | Say |
|---|---|
| glyph, unitsPerEm, advance width, side bearing | letter, the 1000-unit grid, the letter's width, the space beside it |
| font.json, glyphs/, build/ | the font's settings, the letter drawings, the font files |
| GPOS, kerning pair | "letters that need to sit closer", like A next to V |
| font-stem-mismatch, font-off-metrics, font-spacing | "one letter was heavier than the rest", "a letter dipped below the line", "one letter had too much room" |

## 1. Brief, once

Ask only what the request doesn't say, in one message: what the font is for (headlines, a sign, a logo's name), two or three words for how it should feel, capitals only or with lowercase, and whether it stays theirs (all rights reserved) or is shared under the SIL Open Font License. Accept "you pick". A display font is for large sizes; say so if they want body text, and keep the body in a proven text font.

**Original fonts only.** Never trace, copy or rename an existing font, and never convert someone else's font file into a new one. If the request asks for that ("Helvetica but called ours"), say in one line that you'll draw an original display font with a similar feel, and steer to that. Pick a family name that isn't a known font's name; the build checks it.

## 2. The grid

Write `font.json` in a folder `font-<name>/`:

```json
{ "family": "Kiln Display", "style": "Regular", "weight": 700,
  "unitsPerEm": 1000, "ascender": 800, "descender": -200,
  "capHeight": 700, "xHeight": 500, "overshoot": 12,
  "characters": "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:;!?-'\"&",
  "designer": "…", "owner": "…", "licence": "all-rights-reserved",
  "kerning": { "A V": -60 } }
```

From a logo: reuse the wordmark's letters. Scale them so the cap height is 700 and note the stem width (the thickness of the I) in units; every letter keeps that stem. Otherwise pick a stem (90 to 140 units reads as bold at headline sizes).

## 3. Draw the letters

One SVG per letter in `glyphs/`, named by glyph name: `A.svg`, `zero.svg` to `nine.svg`, `period.svg`, `comma.svg`, `hyphen.svg`, `exclam.svg`, `question.svg`, `ampersand.svg`, `quotesingle.svg`, `quotedbl.svg`, lowercase `a.svg`… (any other character: `uni00E9.svg`).

- `viewBox="0 0 <width> 1000"`: the width is the letter's advance, including the space on each side. y points down and the baseline is at y = 800, so the cap height line is at y = 100 and the x-height at y = 300.
- Draw with filled paths, or with strokes (`stroke-width`, round or square caps and joins): the build outlines strokes and merges overlaps, so build letters from simple overlapping parts. Use round or bevel joins on sharp corners; mitres can spike past the cap height.
- Round letters (O, C, S, 0) overshoot the baseline and cap height by the overshoot (12 units); flat letters sit exactly on the lines.
- Side space: straight sides (H, I, N) get about 60 to 80 units, round sides (O, C) a little less. Keep each group even.
- Guide lines you draw for yourself go on elements with `data-od-guide`; the build skips them. The stage already shows the font's lines when you register a letter from `glyphs/`.

## 4. Starter set first

Draw **H, O, N, S and 0** (zero), build, and show the specimen. Those five set the stem, the curves, the spacing and the figures. Ask the user to agree before drawing the rest; change the grid now if they don't like it.

## 5. Build, check, fix

Call `build_feima_design_font` with the folder. It writes `build/<Family>-<Style>.otf`, `.woff2`, `font.css` and `specimen.html` (registered), and lists findings. Fix every error and warning, then build again:

- `font-missing-glyph`: draw the letter, or take it out of `characters`.
- `font-open-contour`, `font-glyph-file`: a shape that draws nothing or a file that doesn't parse.
- `font-off-metrics`: a letter past the baseline, cap height or x-height by more than the overshoot.
- `font-stem-mismatch`: a stem more than 10% off the set's; redraw it to the stem width.
- `font-spacing`: a letter with much more or less side space than its group.
- `font-name-clash`: rename the family.
- `font-kerning-pair` (info): the build suggests values; add the ones that look right to `kerning` and build again.

Look at the specimen yourself: words in the "In use" lines must look evenly spaced, and no letter should look heavier or smaller than the rest.

## 6. Use it

- Offer once to save it with their style: build again with `installTo` set to the design system's folder. That copies the files into its `fonts/`, puts the font first in `--font-display` and adds a line to DESIGN.md.
- In a design: copy `fonts/` beside the page, link `fonts/font.css` and set headlines in `var(--font-display)`. Use only characters the font has (capitals only means uppercase text); the design check flags others as `font-fallback-text`.
- SVG exports for print or Canva outline text in the font from its OTF.

Finish with the Files list, and one line saying the font is original, who owns it and its licence.
