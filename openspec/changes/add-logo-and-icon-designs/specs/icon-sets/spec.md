## ADDED Requirements

### Requirement: Icon Tool

`get_feima_design_icons` SHALL return icons by name or search words as inline SVG with `currentColor`, drawn in the active design system's icon settings, from the system's own `icons/` first and the bundled Lucide set otherwise.

#### Scenario: Settings applied
- **WHEN** the active design system sets `--icon-stroke: 2` and `--icon-cap: square`
- **THEN** a returned Lucide icon has `stroke-width="2"` and `stroke-linecap="square"`

#### Scenario: Unknown name
- **WHEN** no icon matches the name
- **THEN** the reply lists the closest matches and returns none

### Requirement: Icons Instead of Hand-Drawing

The main skill and design skills SHALL get icons from `get_feima_design_icons` rather than drawing them inline, and the `emoji` taste rule's fix SHALL name the tool.

#### Scenario: Settings page
- **WHEN** the agent builds a settings screen with six icons
- **THEN** all six come from the tool in one stroke and size

### Requirement: Custom Icon Sets

The icon skill SHALL draw a set on a 24-unit grid with keyline shapes, one stroke width, one corner radius and one cap style, and write one SVG per icon, a sprite and a specimen sheet, stored as the design system's `icons/` when the user asks.

#### Scenario: Twelve app icons
- **WHEN** the user asks for twelve custom icons for their app
- **THEN** twelve named SVG files, `sprite.svg` and a specimen sheet are written in one set

### Requirement: Icon Settings in Design Systems

A design system SHALL be able to declare `--icon-set`, `--icon-stroke`, `--icon-size`, `--icon-radius` and `--icon-cap` in an `Icons` section, and site extraction SHALL fill them from the icon set it detects and the stroke it measures.

#### Scenario: Extracted from a site
- **WHEN** a site's icons are Lucide at 1.5 stroke
- **THEN** the extracted design system sets `--icon-set: lucide` and `--icon-stroke: 1.5`
