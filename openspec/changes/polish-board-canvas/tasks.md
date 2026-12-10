## 1. Canvas

- [x] 1.1 Selection outline over focus; dashed ring only for focus without selection
- [x] 1.2 Editor sized and styled from the element and zoom
- [x] 1.3 Colour popover; More menu below 760 px; no sideways scroll

## 2. Shell and server

- [x] 2.1 Hide the size picker for boards; one help button with board shortcuts (the shell's ? is hidden on boards; the board's ? lists Comment mode too)
- [x] 2.2 Board history from the change log; never 404 for a registered board (built: an empty history for any design with no saved versions, boards included; listing the change log as versions is left for later)

## 3. Render

- [x] 3.1 Link card: title or host, domain, favicon when held; no blank thumbnail (no favicon: the kit doesn't fetch or hold one yet)

## 4. Tests

- [x] 4.1 Unit: history route for a board, link card markup
- [x] 4.2 Chromium: toolbar at 700 px fits; selected and focused note shows its outline (checked by hand in Playwright screenshots; no automated test)
