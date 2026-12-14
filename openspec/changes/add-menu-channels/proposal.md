## Why

A restaurant's menu lives in several places at once: the printed menu on the table, a web menu behind a QR code, a screen above the counter, and often a PDF on the website. Today each is made separately, so a price change means four edits, and one is always forgotten. The diner sees $24 on the table and $22 on their phone.

add-menu-format makes `menu.json` the source of the printed menu. This change makes the same file drive the other outputs and keeps them in step, which is what a template tool can't do and the reason a restaurant would keep using the kit after the first design.

This change depends on add-menu-format.

## What Changes

- **Web menu.** `render_feima_design_menu` gains `outputs`, and `web` writes a phone-first menu page from the same file and design system: section tabs that stay at the top, each item with its marks spelled out (not only icons), a filter for dietary marks (vegetarian, vegan, gluten-free) with a note that the filter is a guide and staff confirm allergens, sold-out items shown as unavailable rather than hidden, and the restaurant's hours and address when the file has them. It carries schema.org `Menu` JSON-LD so search engines can read it, and passes the page checks (contrast, targets, reflow, phone layout) like any page. It publishes through the existing publish tools.
- **QR code to the web menu.** Once the web menu has a link, the printed menu and table tent get a QR code to it (the existing QR tool), placed in a slot the layout reserves, and the check decodes it and confirms it matches the link.
- **Screen menu board.** `board` writes a menu board for a TV or display: 1920×1080 and 1080×1920, and 3840×2160 and 2160×3840. Text sizes come from a viewing distance (default 3 m: body text at least 40 px on a 1080 px tall screen), one to three screens when the menu is long, and an optional slow rotation between them. It exports as PNG per screen or as a full-screen page a display stick can open. Board formats join the format catalog.
- **One file, every output.** The menu records which outputs exist and where they were written or published. `sync_feima_design_menu` (or any edit through `edit_feima_design_menu`) renders every output again from the current file and reports per output what changed. A published web menu is updated in place, so the QR code never changes. The check compares every output against the file: a price or item that differs between outputs is an error.
- **Refresh from the spreadsheet.** When the menu came from a data file, `sync_feima_design_menu` with `fromSource: true` imports it again first, shows the change report (new, removed, re-priced), and then updates every output. The existing recurring job can run this on a schedule (for example every morning before opening), so a restaurant that edits its spreadsheet sees every output follow.
- **Specials and variants.** A `variants` list in the menu file (lunch, dinner, a branch, a language) selects sections, overrides prices and adds items. Each variant renders to its own outputs, and the daily specials board is a variant of one section.

Not in this change: writing back to a till system or delivery platforms (Uber Eats, DoorDash); online ordering or payments; hosting a menu permanently on the kit's own server (the web menu publishes to the person's own host or the existing temporary links); computing nutrition.

## Capabilities

### New Capabilities
- `menu-channels`: the web menu, QR codes to it, screen menu boards, keeping outputs in step with the menu file, refresh from the source spreadsheet, and variants.

### Modified Capabilities
- None. The menu formats and checks come from add-menu-format; the publish, QR and recurring-job capabilities are used as they are.

## Impact

- `packages/core/src/menu/`: web and board renderers, output records in `menu.json`, sync, cross-output consistency check, variants.
- `packages/core/src/poster/formats.ts`: menu board formats (four sizes) with viewing distance.
- MCP, gateway and VS Code tools: `outputs` on `render_feima_design_menu`, new `sync_feima_design_menu`.
- The `feima-design-menu` skill gains the web menu, QR, board and refresh steps; the recurring skill gains a menu refresh job.
- Docs: menu guide sections for the web menu, board and refresh; tools reference; CHANGELOG.
