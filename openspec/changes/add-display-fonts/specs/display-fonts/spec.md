## ADDED Requirements

### Requirement: Font Sources as SVG Glyphs

A font SHALL be a folder with `font.json` (family, style, metrics, character set, owner, licence, optional kerning) and one SVG file per glyph in `glyphs/`, drawn in font units with the viewBox width as the advance width and the baseline at the ascender line.

#### Scenario: Glyph shown on its grid
- **WHEN** the agent registers `glyphs/A.svg` from a font folder
- **THEN** the stage shows the glyph over the baseline, x-height, cap height and overshoot lines from `font.json`

### Requirement: Build a Font

`build_feima_design_font` SHALL read a font folder, outline stroked glyphs, merge overlapping contours, and write an OTF, a WOFF2, a `font.css` with the `@font-face` rule and a registered specimen page, then return the font check findings.

#### Scenario: Kiln Display built
- **WHEN** the agent builds a font folder with A to Z, 0 to 9 and basic punctuation
- **THEN** the OTF and WOFF2 load in a browser, set text in the specimen, and the reply lists the files and any findings

#### Scenario: Stroked letters
- **WHEN** a glyph is drawn with a 70-unit stroke and round caps
- **THEN** the built font holds a filled outline of that stroke with no overlapping contours

### Requirement: Kerning Pairs

Kerning pairs listed in `font.json` SHALL be written to the font so that browsers apply them.

#### Scenario: AV pair
- **WHEN** `font.json` lists the pair A V at -60 units
- **THEN** a browser sets "AV" 60 units tighter than "A" followed by "V" without the pair

### Requirement: Font Skill

The `feima-design-font` skill SHALL set the grid and metrics from a brief or a logo's wordmark, draw a starter set for the user to approve before the rest, build and check the font, and fix findings before it reports the font as done.

#### Scenario: From a logo pack
- **WHEN** the user asks to turn the Kiln wordmark into a font
- **THEN** the agent reuses the wordmark's stem width and cap height, shows H, O, N, S and 0 first, and builds the full set after the user agrees

### Requirement: Original Fonts Only

The font skill SHALL NOT trace, copy or rename an existing font or convert another party's font file into a new font, and the build SHALL write the owner and licence from `font.json` into the font's name table.

#### Scenario: Copy request
- **WHEN** the user asks for "Helvetica but called ours"
- **THEN** the agent declines that and offers an original display font with a similar feel

#### Scenario: Open licence picked
- **WHEN** `font.json` sets the licence to OFL-1.1
- **THEN** the font's licence fields hold the SIL Open Font License text and URL

### Requirement: Fonts in Design Systems

A design system SHALL be able to hold a built font in `fonts/` (WOFF2, OTF and `font.css`) with `--font-display` naming it, and designs made with that system SHALL link the font, and design system, Claude Design and SVG exports SHALL carry or use its files.

#### Scenario: Poster with the brand font
- **WHEN** a poster is made with a design system whose `fonts/` holds Kiln Display
- **THEN** the poster's headline is set in Kiln Display and an SVG export outlines it from the OTF
