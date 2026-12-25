## ADDED Requirements

### Requirement: Glyph Set Checks

The font build SHALL report characters in the declared set with no glyph (`font-missing-glyph`), open or unfilled contours left after outlining (`font-open-contour`), and a family name that matches a Google font or a bundled design system's font (`font-name-clash`).

#### Scenario: Missing digit
- **WHEN** the declared set includes 0 to 9 and `glyphs/seven.svg` is missing
- **THEN** the build reports `font-missing-glyph` naming 7

### Requirement: Shape Consistency Checks

The font build SHALL measure each glyph against the font's metrics and the set, and report glyphs off the baseline or cap height beyond the overshoot band (`font-off-metrics`), vertical stems more than 10% from the set's median (`font-stem-mismatch`), and detail that closes up at 16 px (`font-small-size`).

#### Scenario: Heavy stem
- **WHEN** the I's stem is 95 units and the set's median stem is 70
- **THEN** the build reports `font-stem-mismatch` for I with both widths

### Requirement: Spacing Checks

The font build SHALL compare side bearings of straight-sided and round-sided glyphs with the set and report outliers (`font-spacing`), and SHALL suggest kerning for common pairs whose gap differs from the set's typical gap by more than a quarter (`font-kerning-pair`, info).

#### Scenario: Loose L
- **WHEN** "LT" sets with twice the typical gap between letters
- **THEN** the build suggests a kerning pair for L T with a value

### Requirement: Font Use in Designs

The design check SHALL report text set in a kit-built font that uses characters outside the font's set (`font-fallback-text`), naming the characters, because they show in the fallback font.

#### Scenario: Lowercase in a caps-only font
- **WHEN** a poster sets "Open late" in a font with capitals only
- **THEN** the check reports `font-fallback-text` naming the lowercase letters and suggests uppercase text or adding the glyphs
