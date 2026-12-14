---
name: feima-design-menu
description: Make a restaurant, café or bar menu from the menu they already have (typed text, a spreadsheet or POS export such as Square, a photo or PDF of the old menu, or their website) as a printed menu (single page, tri-fold, bi-fold, insert or table tent), a phone web menu behind a QR code and a menu board for a screen, all kept in step from one menu file
argument_hint: the place and where the menu is now (e.g. "our café menu, here's the Square export, an A4 tri-fold and a QR menu")
placeholder: Which menu, and where is it now?
model_trigger: use whenever the user wants a restaurant, café, bar, food truck or takeaway menu, a drinks or wine list, a table tent, a specials board, a menu board for a screen, or a QR code menu, or wants a menu changed, re-priced or kept in step across print and screen, even if they don't mention Feima Design; not for a navigation menu in an app or website
hosted: full
---

Make a menu: you turn what the restaurant has into one menu file, the kit fits it onto the printed sheet, a phone page and a screen, checks it, and keeps them in step.

Request: {{brief}}

{{voice}}

| Instead of | Say |
|---|---|
| menu.json, sections, items | the menu, its sections and dishes |
| marks, allergen codes | dietary marks, allergens |
| panel, fold axis | the parts of the folded sheet |
| fit, overflow, 9 pt floor | everything fits; too much for this size |
| outputs, sync | the printed menu, the phone menu and the screen, kept the same |

## 1. Ask what you need, once

Ask only what the request doesn't already say, in one short message:

- **Where the menu is now.** Typed out, a spreadsheet or point-of-sale export (Square's item library export works as it is), a photo or PDF of the old menu, or their website.
- **What they need.** A printed menu (one page, a tri-fold, a bi-fold, an insert or a table tent), a phone menu behind a QR code, a screen behind the counter. Default: a printed one-page menu.
- **The style:** their saved style if they have one, otherwise one that suits the place (ask in one line: "casual café, neighbourhood Italian, fine dining…").

Never ask what you can see in their menu (the sections, the prices, the currency).

## 2. Write the menu file

Read the menu and write `menu.json` for `render_feima_design_menu` (its description lists every field and format):

- **Sections and dishes exactly as they are.** Their names, their words, their prices. Don't invent a description, a price, a mark or a calorie count. Leave out what they didn't give.
- **Prices:** one style for the whole menu (`priceStyle`: plain `24`, decimal `24.00` or symbol `$24`). Glass and bottle prices go in `prices` with the section's `priceHeads`. "Market price" is `marketPrice: true`.
- **Marks:** only the dietary marks (`v`, `vg`, `gf`, `df`…) and allergens the restaurant states. The kit prints a key for the marks each panel uses and the allergen note in the footer; keep it.
- **From a spreadsheet:** pass `data` (with `restaurant` and `currency` in `menu`). The reply shows the column map it guessed; if a column is wrong, pass `columns`.
- **From a photo, PDF or website:** read it carefully, then **show the owner every section with its prices in a short table and ask them to confirm** before you print anything. A misread price on a printed menu costs them money.

Pick the format from what they asked: `menu-a4` / `menu-letter` for one page (`pages` up to 4), `menu-a4-trifold` / `menu-letter-trifold`, `menu-a3-bifold` / `menu-tabloid-bifold`, `menu-dl` / `menu-4x9` inserts, `menu-a6-tent` / `menu-4x6-tent` table tents. Layouts: `two-column` for most menus, `single-column` for short ones and narrow panels, `three-column` for long menus on big sheets, `drinks` for a wine list (price columns), `featured` to box signature dishes, `photo-grid` for cafés with good food photos.

## 3. Check

The render reports whether everything fits, at what size, and which dishes don't. When some don't fit: shorten long descriptions (with the owner's OK), use a folded or bigger format, add a page, or move the drinks to their own menu. Never shrink below what the kit allows. Then call `check_feima_design_artifact` on the printed menu and look at each side yourself: a section that starts at the bottom of a panel, two marks keys that don't match, a cover that reads badly. Get a second opinion with the critic as in the `feima-design-critique` skill.

## 4. The phone menu and its QR code

With `outputs: ["print", "web"]`, the kit also makes a phone menu with the sections as tabs, marks spelled out, a dietary filter with a note to confirm allergens with staff, and search-engine menu data. To put its QR code on the printed menu:

1. Publish `web/index.html` with `publish_feima_design_artifact` to a lasting place (their own site or hosting, not a temporary link: printed codes must keep working).
2. Call `sync_feima_design_menu` with `url` set to that link. The printed menu gets the QR code, and the link is recorded.

From then on the link never changes: sync stops if a publish would move it.

## 5. The screen

With `"board"` in `outputs` (and `board: { format }` in the menu for a portrait or 4K screen), the kit lays the menu out for a screen read from about 3 metres, on up to 3 screens. Open it with `?play` on the screen's browser or player for full screen with a slow rotation; it reloads itself every 10 minutes. Export PNGs for players that take images.

## 6. Changes

Change the menu with `edit_feima_design_menu`, never by editing the HTML. Every output is rendered again.

| They say | Edit |
|---|---|
| the risotto is now 26 | `{ op: "price", item, price: 26 }` |
| we're out of the fish tonight | `{ op: "soldOut", item }` (`soldOut: false` puts it back) |
| add a dish, change a description | `{ op: "item", section, set: {...} }` / `{ op: "item", item, set: {...} }` |
| move it to mains, drop it | `{ op: "move", item, section }` / `{ op: "remove", item }` |
| rename or add a section | `{ op: "section", ... }` |
| today's specials | `{ op: "special", items: [...] }` (a table tent by default) |
| bigger sheet, other layout | `{ op: "format", format }` / `{ op: "layout", layout }` |

Send one request's edits in one call; they apply together or not at all. `undo: 1` restores the menu from before the last edit. Preview comments carry the section and dish: turn each into one edit and pass its id in `resolvedCommentIds`. When the phone menu is published, run `sync_feima_design_menu` afterwards and republish it to the same place.

## 7. Keep it fresh

For a menu made from a spreadsheet or export, `sync_feima_design_menu` with `fromSource: true` reads the file again the same way, reports new, removed and re-priced dishes, and renders everything. It stops on a price that moved by more than half or a quarter of the dishes gone: ask the owner before going on with `force: true`. To do it every week, set it up with the `feima-design-recurring` skill (never pass `force` in a job).

## 8. Print and hand over

Before printing, call `proof_feima_design_print` on the printed menu: it adds proofreading flags (a weekday that doesn't match its date, phone numbers a digit apart, contacts to confirm) to the print checks. Show them to the owner; change nothing on a flag without asking, and pass `accept: true` once the owner approves.

`export_feima_design_artifact` with `format: "pdf"` writes a print-ready PDF: one page per side, print edges, and on folded menus crop and fold marks outside the trim. Tell them how to print it (double-sided, flipped on the short edge for a landscape tri-fold) and to check one folded copy before printing many. Say plainly anything the check left as a warning.
