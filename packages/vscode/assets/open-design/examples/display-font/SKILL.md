---
name: display-font
en_name: "Display font: Kiln Display"
description: "Kiln Display, an original headline font grown from the Kiln wordmark: 49 glyphs (A to Z, 0 to 9, punctuation, + / $ #) drawn as SVG on a 1000-unit grid with squared, brick-like curves, built into OTF and WOFF2 with font.css and kerning, shown on a specimen with the font in use."
od:
  mode: design-system
  category: design-system
---

A rendered example of the `display-font` skill, made with the `feima-design-font` workflow. The font's source is in `assets/font-kiln-display/`: `font.json` (metrics, owner, licence, kerning) and one SVG per letter in `glyphs/`. Remixing copies that folder; change a letter's SVG or `font.json` and call `build_feima_design_font` with the folder to build the OTF, WOFF2, `font.css` and specimen again. Never edit the files in `build/` by hand.
