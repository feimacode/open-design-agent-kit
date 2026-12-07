## ADDED Requirements

### Requirement: Web Menu
`render_feima_design_menu` with output `web` SHALL write a phone-first menu page from the menu file and its design system, with section navigation, marks spelled out in words beside icons, a dietary filter with a note that staff confirm allergens, sold-out items shown as unavailable, and schema.org `Menu` data. The page SHALL pass the kit's page checks like any page and SHALL publish through the existing publish tools.

#### Scenario: Vegan filter
- **WHEN** a diner turns on the vegan filter
- **THEN** only items with the vegan mark SHALL show, and the note that staff confirm allergens SHALL stay visible

### Requirement: QR Code to the Web Menu
Once the web menu has a published link, printed menu outputs SHALL be able to carry a QR code to it in a slot the layout reserves, and the check SHALL decode it and confirm it matches the published link.

#### Scenario: Table tent with QR
- **WHEN** a table tent is rendered after the web menu is published
- **THEN** the table tent SHALL carry a QR code that decodes to the web menu's link

### Requirement: Screen Menu Boards
Output `board` SHALL render the menu for a display in 1920×1080, 1080×1920, 3840×2160 or 2160×3840, sizing text from a viewing distance (default 3 m, body text at least 40 px per 1080 px of height), splitting a long menu across up to three screens instead of shrinking text, and SHALL export a PNG per screen or a full-screen page with optional slow rotation.

#### Scenario: Long menu on a landscape screen
- **WHEN** a 60-item menu does not fit one 1920×1080 screen at 40 px body text
- **THEN** the board SHALL use two or three screens and keep body text at 40 px or more

### Requirement: Outputs Kept in Step
The menu file SHALL record its outputs. `sync_feima_design_menu`, and every edit through `edit_feima_design_menu`, SHALL render every output again from the current file, republish a published web menu at the same link, and report per output what changed. If republishing would change the link, sync SHALL stop and say so.

#### Scenario: One price change
- **WHEN** the price of Burrata changes from 24 to 26
- **THEN** the print menu, the web menu at its same link and the board SHALL all show 26, and the report SHALL list the change per output

### Requirement: Cross-Output Consistency Check
Checking a menu with several outputs SHALL compare every output's items by id with the menu file and SHALL report as an error any name, price or availability that differs, naming the output and the item.

#### Scenario: Hand-edited web menu
- **WHEN** the web menu's HTML was edited by hand to show 22 for an item the file prices at 24
- **THEN** the check SHALL report an error naming the web menu and the item

### Requirement: Refresh From the Source Spreadsheet
`sync_feima_design_menu` with `fromSource: true` SHALL import the menu's data file again through its kept column map, report new, removed and re-priced items, then sync every output. Run as a recurring job, it SHALL stop before publishing when any price changed by more than half or more than a quarter of the items disappeared, and say why.

#### Scenario: Broken spreadsheet
- **WHEN** a scheduled refresh finds 30 of 40 items missing from the spreadsheet
- **THEN** the job SHALL not publish, and its report SHALL say that most items disappeared and ask for a check

### Requirement: Menu Variants
A menu file SHALL be able to define variants that select sections, override prices by item id, add items and set a language. Each variant SHALL render to its own outputs.

#### Scenario: Lunch menu
- **WHEN** a lunch variant selects three sections and lowers two prices
- **THEN** the lunch outputs SHALL show only those sections with the lower prices, and the dinner outputs SHALL be unchanged
