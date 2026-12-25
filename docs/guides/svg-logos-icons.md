# SVG files, logos and icons

Feima Design makes most designs as HTML, and SVG where vectors are the point: a logo, a favicon, an icon set, a display font, a chart or a diagram you want to edit in another app. This page covers SVG export from any design, SVG designs (logos and icons drawn as `.svg` files), the icon library, display fonts built from SVG letters and the SVG checks.

## Before you start

- An installed Chrome, Edge or Chromium, to export, preview and check ([why](export-images.md#before-you-start)). The hosted server has its own.

## SVG export

Export a drawing from any design as a clean SVG file: a logo in a page's header, an icon, a chart, a whole [diagram](diagrams.md), or an SVG design.

> **In VS Code:** `#od-export` the logo in my landing page as SVG for PowerPoint

The agent calls [`export_feima_design_artifact`](../reference/tools.md#export_feima_design_artifact) with `format: "svg"` and the drawing's `part` (its `data-od-id`). From the CLI: `feima-design export page.html --format svg --part logo --svg-profile office`.

The file has no classes, `<style>` or scripts: the colours, strokes and fonts the browser drew are written on each shape, colours in hex, ids made unique so two files never clash. Pick the app it's for with `svgProfile`:

| Profile | For | What changes |
|---|---|---|
| `web` (default) | websites, code | Keeps `currentColor`, so icons take the text colour; text stays live. |
| `office` | PowerPoint, Word, Keynote | Every colour written out; no CSS. In PowerPoint, Insert > Pictures, then Convert to Shape to edit. |
| `figma` | Figma, Illustrator | Groups named from `data-od-id`, so the layers have names. |
| `canva` | Canva uploads | Text turned into shapes, SVG 1.1, under 3 MB; gradients, filters and masks reported because Canva flattens them. |
| `print` | printers, sign makers, cutters | Text turned into shapes, so no font is swapped. |

Text becomes shapes from the font file the page loaded (Google Fonts are fetched as TTF). When a font can't be read, the text stays live and the export says so. A part that isn't a drawing (a heading, a photo, a mixed block) is refused: export it as PNG, or the page as PDF.

## Logos

> **In VS Code:** `/feima-design-logo A logo for Fernhill Bakery, warm and hand-made`

The agent asks for the name, what it's for and the feel, explores three directions as plain marks, then draws the pack as SVG designs in one folder:

| File | What it is |
|---|---|
| `logo-<name>.svg` | the primary lockup |
| `logo-<name>-stacked.svg` | the mark over the name |
| `logo-<name>-mark.svg` | the symbol only, on a square |
| `logo-<name>-one-colour.svg` | one colour, for stamps and single-ink print |
| `logo-<name>-reversed.svg` | for dark backgrounds |
| `favicon.svg` and PNGs | the mark at 16, 32, 180 and 512 px |
| `usage.html` | clear space, minimum size, colours, do and don't |

Each SVG design opens in the preview on a stage: on white, on dark, and at 16, 32 and 128 px, so you judge it where it will live. Comments pin to its groups. Exporting one as `png` with a `width` draws it at that exact size with a transparent background (`favicon-16.png`).

To start from a finished pack instead, remix one of the made-up samples: `logo-pack` (Luma, a lighting studio) or `logo-pack-kiln` (Kiln, a ceramics studio). The usage sheet and every SVG file in `assets/` are copied into your folder. In VS Code, `.svg` designs open in the Artifact Preview with the same stage.

Logos are original: the skill steers away from another company's mark or a look-alike. A trademark search before you rely on a logo is your step.

To keep the logo with your style, save `logo.svg`, `logo-on-dark.svg` and `mark.svg` beside your design system's `DESIGN.md`. [Exporting the design system to Claude Design](design-systems.md) carries them.

## Icons

Designs use real icons, never emoji. [`get_feima_design_icons`](../reference/tools.md#get_feima_design_icons) returns icons by name or search as inline SVG in your style:

1. Your design system's own `icons/` folder (beside its `DESIGN.md`), when it has one.
2. Otherwise the bundled [Lucide](https://lucide.dev) set: about 2,000 stroke icons on a 24 grid, free to use (ISC licence).

The style comes from your design system's tokens:

```css
--icon-set: lucide;   /* or custom, for your own icons/ folder */
--icon-stroke: 1.5;   /* stroke width on the 24 grid */
--icon-cap: round;    /* round, square or butt */
--icon-join: round;
--icon-radius: 2;     /* corners on rectangles */
--icon-size: 20px;
```

[A design system from a website](design-systems.md#your-own-design-system) fills these from the site's own icons (the library its classes name, the stroke and size it uses). Every icon draws in `currentColor` and is hidden from screen readers, so its button or link carries the label.

For a whole set in your style:

> **In VS Code:** `/feima-design-icons 12 icons for our banking app's tab bar and settings, rounded`

The agent starts from Lucide where an icon fits, draws the rest on the same grid and keylines, writes one SVG per icon with a `sprite.svg` and a `specimen.html`, checks the set and offers to save it to your design system's `icons/`.

The `icon-set` sample (Ledgerly, a made-up banking app) is a finished set to remix: 14 icons in `assets/icons/`, a `sprite.svg` and a specimen with the icons in an app screen.

## Display fonts

A brand can have headline letters of its own: the agent draws each letter as an SVG file and the kit builds them into a font you can type with on the web, in Office and in print. It's for display sizes (headlines, signs, a logo's name); body text stays in a proven text font.

> **In VS Code:** `/feima-design-font turn our Kiln wordmark into a headline font`

The agent writes a font folder:

```
font-kiln-display/
  font.json        family, style, weight, metrics, characters, owner, licence, kerning
  glyphs/A.svg     one per character, named by glyph name (zero.svg, period.svg, uni00E9.svg)
  build/           what the build writes; never edited by hand
```

Each glyph is drawn on a 1000-unit grid: viewBox `0 0 <width> 1000`, where the width is the letter's advance, with the baseline at y = 800 (so the cap height of 700 is the line at y = 100). Letters can be filled shapes or strokes: the build outlines strokes and merges overlapping parts. Registering a glyph from `glyphs/` shows it on the stage over the font's baseline, x-height, cap height and overshoot lines.

It draws H, O, N, S and 0 first for you to agree the stem, curves, spacing and figures, then the rest, and calls [`build_feima_design_font`](../reference/tools.md#build_feima_design_font) (or the CLI's [`font build`](../reference/cli.md#font)). The build writes `<Family>-<Style>.otf`, a `.woff2`, a `font.css` with the `@font-face` rule (WOFF2 first, with a `unicode-range` of the characters it has) and a `specimen.html`, and checks the font:

| Code | What it means |
|---|---|
| `font-missing-glyph` | A character in `characters` has no glyph (error). |
| `font-open-contour`, `font-glyph-file` | A part that draws nothing, or a glyph file that doesn't parse (error). |
| `font-name-clash` | The family is the name of a well-known font (error). |
| `font-off-metrics` | A letter past the baseline, cap height or x-height by more than the overshoot. |
| `font-stem-mismatch` | A stem more than 10% off the set's (H, I, L, E and friends). |
| `font-spacing` | A letter with much more or less side space than its group. |
| `font-small-size`, `font-kerning-pair` | Notes: detail that fills in at 16 px, and kerning to try for pairs like A V or L T. |

Kerning pairs in `font.json` are written as a GPOS `kern` feature, which browsers, Office and design apps apply. With `installTo` set to a design system's folder, the build copies the files into its `fonts/`, puts the family first in `--font-display` and adds a line to `DESIGN.md`; Claude Design exports carry `fonts/` too. In a design, text set in the font that uses characters it lacks gets `font-fallback-text` from the design check, and SVG exports for print or Canva outline text in the font from its OTF.

The agent draws original letters only: it won't trace, copy or rename an existing font. `font.json` names the owner and the licence (`all-rights-reserved`, or `OFL-1.1` to share it under the SIL Open Font License), and both go into the font file.

The `display-font` sample is Kiln Display, 45 glyphs grown from the Kiln logo's wordmark, with its glyph SVGs, built files and a specimen to remix.

## Checks

[`check_feima_design_artifact`](../reference/tools.md#check_feima_design_artifact) on an SVG design returns the stage as its screenshot and these findings (all in the [quality rules](../reference/quality-rules.md#svg-files-logos-and-icons)):

| Code | What it means |
|---|---|
| `svg-unsafe` | Scripts, event handlers, outside links or stylesheets (error). |
| `svg-no-viewbox` | No `viewBox`, so it won't scale (error). |
| `svg-no-title` | No `<title>` (icons are exempt: they're decorative). |
| `svg-raster-embedded` | Embedded pictures in a vector design. |
| `svg-size`, `svg-nodes` | Over 200 KB for the web (3 MB for Canva), or over 5,000 elements. |
| `svg-precision` | Coordinates with more decimals than anyone can see. |
| `svg-profile-text`, `svg-profile-paint`, `svg-profile-style` | Something the export's target app drops or changes. |
| `svg-small-detail` | Strokes or gaps under 1 px at 16 px (favicons, marks, icons) or 32 px (logos). |
| `logo-one-colour` | The one-colour version uses more than one colour. |
| `logo-reversed-contrast` | The reversed version is under 4.5:1 on its dark ground (`metadata.svg.ground`, default `#18181b`). |
| `logo-mark-shape` | A mark or favicon that isn't square within 10%. |
| `icon-stroke-mismatch`, `icon-off-grid`, `icon-optical-size` | Across the icon's folder: a different stroke or cap, straight edges between pixels, or an icon much heavier than the set or reaching into the 1-unit padding. |

Tell the kit what an SVG design is with `svgRole` when registering (`logo`, `logo-one-colour`, `logo-reversed`, `mark`, `favicon`, `icon`), so it's judged as one.
