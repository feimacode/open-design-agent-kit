## ADDED Requirements

### Requirement: Menu File
A restaurant menu SHALL be described by `menu.json`: format, design system, restaurant name, currency, price style, languages, layout, and ordered sections of items with stable ids, name, price or prices, description, marks, optional photo number and flags. The system SHALL validate it before rendering and SHALL name any unknown format, layout or mark and any item without a price that isn't flagged as market price, by section and item.

#### Scenario: Missing price
- **WHEN** an item "Arancini" in section "Antipasti" has no price and no market-price flag
- **THEN** validation SHALL fail naming the section and the item, and nothing SHALL render

#### Scenario: Prices print in one style
- **WHEN** the price style is `decimal` and the file holds prices 24 and 16.5
- **THEN** the menu SHALL print 24.00 and 16.50

### Requirement: Menu From a Data File
The system SHALL build `menu.json` from a CSV, XLSX or JSON file with one row per item through a column map, keep the map and the file path in the menu's `source`, and on a later import of the same file SHALL report new, removed and re-priced items without asking for the map again.

#### Scenario: Weekly price change
- **WHEN** the restaurant's spreadsheet changes two prices and adds one item, and the menu is imported again
- **THEN** the result SHALL list the two price changes and the new item, and the map SHALL be reused

### Requirement: Menu Type Fitting
The renderer SHALL flow sections in order into the format's pages or panels in reading order, keep a section heading with at least two of its items, never split an item, and set text at the largest size from the design system's scale that fits, no smaller than 9 pt for body text and 7 pt for marks in print. When a section does not fit at that minimum, rendering SHALL report the section, the panel and how far over it is, and SHALL NOT shrink that section alone.

#### Scenario: A section too long
- **WHEN** the Mains section needs 14 more lines than its panel holds at 9 pt
- **THEN** the result SHALL name Mains, its panel and the 14 lines, and suggest shortening, moving or a bigger format

### Requirement: Marks and Their Key
Dietary and allergen marks SHALL come from a fixed table with labels per language, and the menu SHALL print only the marks its file gives. Every mark used on a page or panel SHALL have its key on that page or panel.

#### Scenario: Key follows the marks
- **WHEN** the vegan mark is used only on the inside panels of a tri-fold
- **THEN** the key for the vegan mark SHALL appear on the inside panels

### Requirement: Menu Rendering
`render_feima_design_menu` SHALL render a menu from `menu.json` or a data file into a registered artifact: one HTML file with each page or panel at trim plus bleed, styled by the design system, exportable as print PDF through the existing print pipeline. A re-render SHALL report which pages or panels changed.

#### Scenario: Print PDF of a tri-fold
- **WHEN** an A4 tri-fold menu is exported as PDF
- **THEN** the PDF SHALL have two pages (outside and inside) at A4 with bleed and trim boxes, and fold marks outside the trim

### Requirement: Menu Checks
Checking a menu SHALL report fit, type size, price (missing, mixed currency signs, mixed decimal styles), marks (no key, unknown mark, a dish name suggesting an allergen with no mark, worded as a prompt to check), fold (text or a price across a fold), repeats (a dish twice, an empty section) and legibility findings, and SHALL send each page or panel side to the critic.

#### Scenario: Peanut with no mark
- **WHEN** an item named "Peanut satay" has no nut mark
- **THEN** the check SHALL warn on that item, asking to confirm its allergen marks with the restaurant

### Requirement: Menu Edits
`edit_feima_design_menu` SHALL apply menu edits (price, item, move, remove, sold out, section, layout, format, special) together or not at all, keep the last 20 menu files for undo, render again and check only the changed pages or panels. Preview comments on a menu SHALL store the section and item ids they are on.

#### Scenario: Two prices change
- **WHEN** the agent changes two prices in one call
- **THEN** `menu.json` SHALL hold both new prices, the menu SHALL be rendered again, and the reply SHALL name the changed panels and their findings

### Requirement: Menu Recipe
The `feima-design-menu` skill SHALL read a menu from text, a spreadsheet, a photo or PDF of a printed menu, or a website, ask only for what it cannot find (format, style), show the section order and what leads, and for photo, PDF and website sources show the extracted prices for confirmation before the first render.

#### Scenario: Menu from a photo
- **WHEN** the person attaches a photo of their current menu and asks for a new design
- **THEN** the agent SHALL show the extracted items and prices as a table to confirm before rendering
