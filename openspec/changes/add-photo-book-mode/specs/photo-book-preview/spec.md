## ADDED Requirements

### Requirement: Spread View
A photo book SHALL open on screen one spread at a time, its trim box scaled to fit the window with a margin, the cover first when the book has one. Zoom SHALL offer fit, 50% and 100% (printed size). An "All pages" mode SHALL show every page in order as one scrolling page. Print and PDF output SHALL NOT change.

#### Scenario: Laptop window
- **WHEN** an 8.5 in square book is opened at 1440×900
- **THEN** the whole first spread SHALL be visible without scrolling

#### Scenario: Print unchanged
- **WHEN** the book is exported as an interior PDF after this change
- **THEN** the page count, page order and page boxes SHALL be the same as before

### Requirement: Spread Navigation
In spread view, previous and next buttons, the left and right arrow keys, and `[` and `]` SHALL move by one spread. The preview's switcher SHALL read "Spread N of M · pages a–b" and list every spread with its chapter. Previous SHALL be disabled on the first spread and next on the last.

#### Scenario: Next spread
- **WHEN** the person presses the right arrow on spread 2 of 6
- **THEN** spread 3 SHALL show and the switcher SHALL read "Spread 3 of 6 · pages 4–5"

### Requirement: Spread Strip and Overview
Spread view SHALL show a strip of spread thumbnails with chapter dividers, marking the current spread and spreads with check findings or open comments. `O` SHALL open an Overview of every spread grouped by chapter; clicking a spread SHALL open it in spread view.

#### Scenario: Jump to a chapter
- **WHEN** the person opens the Overview and clicks the first spread of the "Kyoto" chapter
- **THEN** spread view SHALL show that spread and the strip SHALL mark it

### Requirement: Flip-Through
A Play control SHALL turn spreads in order every 3 seconds with a page-turn transition, pausing on hover or any key and stopping on the last spread. When the person prefers reduced motion, the transition SHALL be a fade. The showcase SHALL use this mode for photo books.

#### Scenario: Reduced motion
- **WHEN** the person's system asks for reduced motion and they press Play
- **THEN** spreads SHALL change with a fade and no page-turn movement

### Requirement: Same Book View in Every Surface
Spread view SHALL work in the browser preview, the inline preview, the VS Code preview, the hosted viewer, published links and the standalone file, with the book's own previous, next, label, Play and strip in each. The browser preview SHALL also show the spread label in its toolbar and drive the book from its toolbar and keys. Checks and print SHALL open the book with every page showing. When the book's script cannot run, every page SHALL show as one scrolling page.

#### Scenario: Published link
- **WHEN** a person opens a published book link with no preview around it
- **THEN** the book SHALL open in spread view with its own controls

### Requirement: Non-Content Not Selectable
In Comment mode, the blank placeholder page, the fold shading and the book's own controls SHALL NOT be selectable as comment targets, and the book's controls SHALL keep working.

#### Scenario: Click on the fold
- **WHEN** the person clicks the shaded fold in Comment mode
- **THEN** the photo or page under it SHALL be selected, not the fold
