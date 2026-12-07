# Restaurant menus

Make a menu for a restaurant, café or bar from the menu it already has. The agent turns it into one menu file; the kit sets it on a printed sheet (one page, folded, an insert or a table tent), a phone menu behind a QR code and a screen behind the counter, checks each, and keeps them the same when a price changes.

## Before you start

- An installed Chrome, Edge or Chromium, to fit the menu, check it and make PDFs ([why](export-images.md#before-you-start)). The hosted server has its own.
- The menu as it is now: typed out, a spreadsheet or point-of-sale export (Square's item library export works as it is), a photo or PDF of the old menu, or the restaurant's website.

## Start

> **In VS Code:** `/feima-design-menu Our café menu from ./square-items.csv, an A4 tri-fold and a QR menu`

> **In Claude Code / Codex:** just ask ("make a menu for Rosa's from this spreadsheet, a tri-fold and a menu for phones"). The `feima-design-menu` skill loads by itself for menu requests, or invoke it: `/feima-design:feima-design-menu` (plugin) or `/feima-design-menu` (`init`).

The agent asks, once, only what you didn't say: where the menu is now, what you need (printed, phone, screen) and the style.

Or start from one of the three [menu examples](remix-and-gallery.md#menus-and-photo-books-remix-from-their-source): "remix the trattoria menu example for my restaurant". The remix is a working menu with its own `menu.json`, changed like any other.

## One menu file

Everything comes from `menu.json` beside the printed menu: the sections, dishes, prices, marks, the restaurant's hours and address, and which outputs it has. The agent writes it from what you gave it and never invents a dish, a price, a dietary mark or a calorie count.

- **From a spreadsheet or export,** the kit guesses which column is the name, price, section, description and so on, and keeps that column map in the menu file, so a later refresh reads the file the same way. Square's variations (Small, Large; Glass, Bottle) become several prices on one dish.
- **From a photo, PDF or website,** the agent reads the menu and shows you every section with its prices in a short table to confirm before anything is printed.

Prices print in one style for the whole menu: plain (`24`, `16.50`), decimal (`24.00`) or with the currency sign (`$24`). Glass and bottle prices sit in columns under their heads; "market price" prints as MP.

## Marks and allergens

The kit knows dietary marks (vegetarian, vegan, gluten-free, dairy-free, halal, kosher, spicy) and the 14 allergens UK and EU rules name, with labels in English, Spanish, French, German, Italian and Chinese. A menu prints only the marks the restaurant gave, as small letter badges, with a key on each panel for the marks used there. The footer asks guests to tell staff about allergies unless you turn it off. When a menu marks allergens, the check points out dishes whose words suggest one that isn't marked (cream, prawns, walnuts), as a question for the restaurant, never as a mark.

## Formats

| Format | Id | Notes |
|---|---|---|
| One page, A4 or US Letter | `menu-a4`, `menu-letter` | Up to 4 pages with `pages` |
| One page, A3 or tabloid | `menu-a3`, `menu-tabloid` | Long menus, three columns |
| Insert, DL or 4×9 in | `menu-dl`, `menu-4x9` | Specials, drinks, desserts |
| Tri-fold, A4 or US Letter | `menu-a4-trifold`, `menu-letter-trifold` | Cover, back with hours and QR, four inside panels; the panel that folds in is a few millimetres narrower |
| Bi-fold, A3 or tabloid | `menu-a3-bifold`, `menu-tabloid-bifold` | Folds to A4 or Letter |
| Table tent, A6 or 4×6 in faces | `menu-a6-tent`, `menu-4x6-tent` | Both faces show the same when it fits on one |
| Screen, 1080p or 4K, landscape or portrait | `menu-board-1080p`, `menu-board-1080p-portrait`, `menu-board-4k`, `menu-board-4k-portrait` | Text sized to read from 3 metres |

Layouts: two columns for most menus, one for short menus and narrow panels, three for long menus on big sheets, a drinks list with price columns, a featured layout that boxes signature dishes, and a photo grid.

## How it fits

The kit fills the panels in reading order (on a tri-fold: the inside flap, then the three inside panels), keeps every section heading with at least its first two dishes, never splits a dish across columns or a fold, and keeps each panel's key of marks. If the menu doesn't fit, it sets the type a little smaller, never below 9 pt (7 pt for mark badges and the key; on screens, a size read from 3 metres), and then says what doesn't fit instead of shrinking further. The fix is yours to choose: shorter descriptions, a bigger or folded sheet, another page, or drinks on their own menu.

## Check and print

`check` on the printed menu finds dishes that don't fit, type below the floor, a dish across a fold, faint text (menus are read in dim rooms), mixed price styles, a section with no dishes, a dish listed twice, and a QR code that doesn't scan or opens the wrong page, with a screenshot of each side.

`export` with `pdf` writes a print-ready PDF: one page per side at its print edges, and on folded menus crop and fold marks outside the trim. Print a tri-fold double-sided, flipped on the short edge, and fold one copy to check before printing many.

## A phone menu and its QR code

Ask for a phone menu too and the kit writes `web/index.html` from the same file: sections as tabs, marks spelled out, a filter for vegetarian, vegan, gluten-free and dairy-free with a note to confirm allergens with staff, sold-out dishes shown as unavailable, hours and address, and the menu data search engines read ([schema.org Menu](https://schema.org/Menu)).

To put its QR code on the printed menu:

1. Publish the phone menu somewhere lasting: your own site, Netlify, Vercel, Cloudflare Pages or GitHub Pages ([Share and publish](share-and-publish.md)). Not a temporary link: printed codes must keep working.
2. Ask the agent to sync the menu with that link. The printed menu gets the QR code, and the link is recorded.

From then on the link never changes. If a publish would move the phone menu, sync stops and says so before your printed codes stop working.

## A screen behind the counter

Ask for a menu board and the kit lays the menu out for a screen, on up to 3 screens if it needs them. Open the board's page with `?play` on the screen's browser or player: it fills the screen, turns slowly from one screen to the next, and reloads itself every 10 minutes, so a new price shows up without anyone touching it. Export PNGs for players that only take images.

## Changes

Tell the agent what changed ("the risotto is 26 now", "we're out of the fish tonight", "add a vegan curry to mains", "today's specials are…"). It changes the menu file, never the HTML, and renders every output again: the printed menu, the phone menu, the board and any variants. Several changes in one request apply together or not at all; the last 20 can be undone.

**Today's specials** are a section only a specials version shows (a table tent by default), so changing a special is one small edit.

**Versions** of the menu (lunch, a Spanish copy, a drinks list) pick sections, change prices for some dishes, add dishes and set the language; each has its own outputs.

In the [browser preview](browser-preview.md), a comment on a menu keeps the dish and section it is on, so its pin finds the dish again after a change, and Send to agent asks for a menu edit.

When the phone menu is published, the agent republishes it to the same place after a change.

## Keep it fresh from the spreadsheet

For a menu made from a spreadsheet or till export, ask the agent to refresh it: the kit reads the file again through the kept column map, tells you which dishes are new, gone or re-priced, and renders everything. It stops before changing anything when a price moved by more than half or more than a quarter of the dishes disappeared (a broken spreadsheet more often than a new menu), and asks you first.

To refresh every week, set it up as a [recurring job](recurring-jobs.md). A job never goes past those stops by itself; it reports them.

## What it doesn't do

The kit doesn't send changes back to your till or POS, update delivery apps, take orders or payments, or work out calories or allergens: it prints what the restaurant gives it.

## Related

- Tools: [`render_feima_design_menu`](../reference/tools.md#render_feima_design_menu), [`edit_feima_design_menu`](../reference/tools.md#edit_feima_design_menu), [`sync_feima_design_menu`](../reference/tools.md#sync_feima_design_menu)
- [Posters and print](posters.md): QR codes, bleed and print PDFs in general
