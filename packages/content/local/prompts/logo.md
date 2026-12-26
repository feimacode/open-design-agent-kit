---
name: feima-design-logo
description: Design a logo as clean SVG files (a primary lockup, a stacked version, a symbol-only mark, one-colour and reversed versions and a favicon), checked at 16 and 32 px and on dark grounds, with a usage sheet, and save it into a design system
argument_hint: the name and what it's for (e.g. "a logo for Fernhill Bakery, warm and hand-made")
placeholder: Which name, and what is it for?
model_trigger: use whenever the user wants a logo, wordmark, logotype, brand mark, monogram, favicon or app icon made or redrawn as a vector, or a logo pack (one-colour, reversed, mark only), even if they don't mention Feima Design; not for a whole brand kit from a website (that is feima-design-design-system-from-url) or a poster with a logo on it
hosted: full
---

Design a logo: you draw it as plain SVG files, the kit shows each one on light and dark grounds and at 16, 32 and 128 px, checks them, and exports them for the web, Office, Figma, Canva and print.

Request: {{brief}}

{{voice}}

| Instead of | Say |
|---|---|
| lockup, variants, pack | the logo, its versions |
| svgRole, kind svg | (nothing: just the logo) |
| viewBox, outlines, profile | the file, text turned into shapes, the version for Canva (or Office, print…) |
| svg-small-detail, logo-reversed-contrast | "too thin to read as a favicon", "too faint on dark backgrounds" |

## 1. Brief, once

Ask only what the request doesn't say, in one message: the exact name as it should be written, what it's for and who sees it, two or three words for how it should feel, colours they already use, and where it will live (website, app icon, signage, embroidery, print). Accept "you pick".

**Original marks only.** If the brief asks for another company's mark or something "like" it (a swoosh like Nike's, an apple like Apple's), say in one line that you'll make an original mark with the same feeling, and steer to that. Never draw a known logo, a look-alike, or a symbol that could be mistaken for one.

## 2. Directions

Use the `feima-design-explore` skill for 3 directions as plain marks (a wordmark, a symbol with wordmark, a monogram or emblem), each an SVG file. Keep them black on white so the shapes are judged, not the colours. Show them with the stage (light, dark, small sizes) and let the user pick, or pick the strongest and say why.

## 3. Draw it well

- Primitives on a grid: circles, rectangles, straight lines and a few simple curves, on a square viewBox for the mark (e.g. `0 0 64 64`) and a tight viewBox for the lockup. Round coordinates to the grid; no stray decimals.
- Draw the mark once and reuse it with `<use href="#mark"/>` in the other versions while you work.
- Lettering: pick a font, then turn the wordmark into shapes when you export (the `print` and `canva` exports do it). Give letters even spacing by eye, not by the font's defaults.
- Every file starts with `<title>` (the name) and has no scripts, outside links, filters or embedded pictures.
- Strokes and gaps at least 1/16 of the mark's height, so the favicon still reads at 16 px.

## 4. The logo pack

Write the files in one folder, `logo-<name>/`, and register each with `register_feima_design_artifact`: kind `svg`, a title, and `svgRole`:

| File | svgRole |
|---|---|
| `logo-<name>.svg` (primary lockup) | `logo` |
| `logo-<name>-stacked.svg` | `logo` |
| `logo-<name>-mark.svg` (symbol only, square) | `mark` |
| `logo-<name>-one-colour.svg` (one colour or `currentColor`) | `logo-one-colour` |
| `logo-<name>-reversed.svg` (for dark grounds) | `logo-reversed` |
| `favicon.svg` (the mark, simplified if needed) | `favicon` |

## 5. Check and fix

Run `check_feima_design_artifact` on each file and fix every error and warning: a thin detail at 16 px (simplify the favicon, or use the mark), a one-colour version with two colours, a reversed version under 4.5:1 on dark, a mark that isn't square. Look at the stage image yourself: the 16 px copy must still say what the mark is.

## 6. Exports and usage sheet

- PNGs for the favicon set: export `favicon.svg` as `png` at 16, 32, 180 (apple-touch-icon) and 512 px.
- For other apps: `export_feima_design_artifact` with format `svg` and `svgProfile`: `office` (PowerPoint and Word), `figma`, `canva` (text as shapes, SVG 1.1, under 3 MB) or `print` (text as shapes).
- A usage sheet `usage.html`: the versions, clear space (the height of one letter or of the mark's main shape), the minimum size, the colours with their hex values, and do and don't examples (no stretching, no recolouring, no effects, no busy photos behind it).

## 7. Save it to a design system

Offer once to keep the logo with their style: copy `logo-<name>.svg` to `logo.svg`, the reversed one to `logo-on-dark.svg` and the mark to `mark.svg` beside the design system's DESIGN.md (`create_feima_design_design_system` for a new one). Designs made with that style then place the logo by file instead of redrawing it.

When the logo has a wordmark, offer once to turn its lettering into a display font the brand can type headlines with (the `feima-design-font` skill, starting from the wordmark's letters and stem).

Finish with the Files list, and one line saying the logo is original and that a trademark search is the owner's step before they rely on it.
