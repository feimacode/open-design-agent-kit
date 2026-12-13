---
name: feima-design-icons
description: Make a set of icons in one style (from the bundled Lucide set, tuned to the brand's stroke and corners, or drawn new on the same grid) as SVG files with a specimen sheet and a sprite, checked for one stroke, the pixel grid and even size, and saved into a design system
argument_hint: which icons and for what (e.g. "12 icons for our banking app's tab bar and settings, rounded")
placeholder: Which icons, and what are they for?
model_trigger: use whenever the user wants an icon set, custom icons, icons in their brand's style, a sprite or icon font replacement, or icons drawn for an app or website, even if they don't mention Feima Design; for one or two icons inside a design, call get_feima_design_icons instead
hosted: full
---

Make an icon set: one style, one grid, one stroke, as SVG files the kit checks together and keeps with the design system.

Request: {{brief}}

{{voice}}

| Instead of | Say |
|---|---|
| stroke-width, linecap, viewBox | line weight, rounded or square ends, the 24-pixel grid |
| icon-stroke-mismatch, icon-off-grid, icon-optical-size | "one icon was heavier than the rest", "a line sat between pixels", "one looked bigger" |
| get_feima_design_icons, Lucide | the icon library (Lucide, free to use) |

## 1. What they need

Ask once, only what the request doesn't say: the list of icons (or the screens they're for), the size they show at (16, 20 or 24 px), and the feel (line weight, rounded or sharp). Default: 24 px, the active style's settings, else Lucide's (2, rounded).

## 2. Settings first

Decide the set's settings and say them in one line: line weight on the 24 grid (1.5 light, 2 regular, 2.5 bold), ends (`round` or `square`), corners on rectangles, and the size. If a design system is active, its `--icon-*` tokens are the settings; to change them, update its tokens.css (`--icon-set`, `--icon-stroke`, `--icon-cap`, `--icon-join`, `--icon-radius`, `--icon-size`).

## 3. Start from the library

Call `get_feima_design_icons` with `names` (or `search` for each idea) and your `stroke`. Use a library icon wherever one fits: it is already on the grid. Draw new ones only for what the library lacks (a product's own objects), on the same rules:

- `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, the set's stroke width, cap and join on the root.
- Keep 1 unit of padding: draw inside the 22-unit live area.
- Keylines: a circle is 20 across, a square 18, a tall rectangle 16 × 20, a wide one 20 × 16, so different shapes look the same size.
- Horizontal and vertical lines on whole or half units, so they stay crisp at 24 px.
- No fills, text, filters or embedded pictures.

## 4. Files

Write one SVG per icon in a folder `icons-<name>/`, named by what it shows (`transfer.svg`, `card-freeze.svg`), and register each with kind `svg` and `svgRole: "icon"`. Then write:

- `sprite.svg`: every icon as a `<symbol id="…">`, for `<svg><use href="sprite.svg#transfer"/></svg>`.
- `specimen.html`: the set on a grid at 16, 24 and 48 px, on light and dark, with each name under it.

## 5. Check and fix

Run `check_feima_design_artifact` on one icon of the set: it checks the whole folder. Fix every finding: one stroke and one end style for all, lines on the grid, no icon heavier than the rest or reaching into the padding, nothing thinner than 1 px at 16 px. Look at the stage image: at 16 px each icon must still be recognisable.

## 6. Keep them with the style

Offer once to save the set with their design system: copy the SVG files into an `icons/` folder beside its DESIGN.md and set `--icon-set: custom` with the settings in its tokens.css. From then on `get_feima_design_icons` returns their own icons first, and design system exports carry them.

Icons from the library are Lucide (ISC licence): free to use, also commercially; keep the licence notice if they publish the set as a package.
