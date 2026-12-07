## Context

Photo books proved the split: the agent writes a plan (`album.json`), the kit places, checks and renders it, and every later change is a plan edit (add-photo-book-layout, add-photo-book-steering). A menu is the same kind of job with the weights reversed: few photos, a lot of text, small pages, and content that changes every week. This change brings the plan, engine and checks; add-menu-channels adds the outputs that make one file worth keeping.

## Decisions

**1. `menu.json` is the source of truth.**

```json
{
  "format": "menu-a4-trifold",
  "designSystem": "trattoria-rosa",
  "restaurant": "Trattoria Rosa",
  "currency": "AUD",
  "priceStyle": "plain",
  "languages": ["en"],
  "layout": "two-column-leaders",
  "sections": [
    { "id": "antipasti", "title": "Antipasti", "items": [
      { "id": "burrata", "name": "Burrata", "description": "Heirloom tomato, basil oil", "price": 24, "marks": ["v", "gf"], "signature": true },
      { "id": "arancini", "name": "Arancini", "description": "Saffron, mozzarella, three pieces", "price": 16, "marks": ["v"] }
    ] },
    { "id": "wine", "title": "Wine", "layout": "drinks", "priceHeads": ["Glass", "Bottle"], "items": [
      { "id": "chianti", "name": "Chianti Classico", "prices": [16, 72] }
    ] }
  ],
  "footer": { "allergens": "Ask our team about allergens before you order." },
  "source": { "file": "menu.csv", "columns": { "name": "Item", "price": "Price", "section": "Category" } }
}
```

Ids are stable (from the name on first write) so edits, comments and the web menu's links survive renames. Prices are numbers; `priceStyle` (`plain` 24, `decimal` 24.00, `symbol` $24) decides how they print, so one file prints consistently. A validator names any unknown layout, mark, format, or a missing price, before anything renders.

**2. Data files map once.** A CSV, XLSX or JSON file becomes `menu.json` through a column map the agent proposes and the person confirms (`Item` → name, `Category` → section). The map is kept in `source`, so the next import of the same spreadsheet needs no questions and reports what changed (new items, removed items, price changes). Square's item library export is one known shape with a ready map; other till exports are mapped like any spreadsheet.

**3. Layouts are data, like the book's.** A layout is a column grid per page or panel, the price placement, where a section heading sits, and an optional photo slot. They live in code with a unit test that sets every layout in every menu format with the sample menu. The design system supplies the look.

**4. Fitting is deterministic and refuses to cheat.** The engine flows sections in order into the format's panels (in reading order for folded formats, from the `panels` order). It measures text in the browser (fonts loaded), then picks the largest body size from the design system's scale that fits, at most two steps down, never below 9 pt for body and 7 pt for marks. A section that still doesn't fit is reported with its panel and how many lines over it is. The engine never shrinks one section alone, never splits an item, and keeps a heading with at least two items.

**5. Folded formats know their panels.** A tri-fold has six panels, in an order that isn't left-to-right (the cover is the right panel of the outside, and the inside flap is narrower by a few millimetres). The format carries panel widths, the fold positions and the reading order, so the engine fills panels in the order a diner sees them, and the fold check can find text across a crease.

**6. Marks are a fixed table, never inferred as fact.** Marks come from `menu-marks.json` with a code, an icon and labels per language, including the 14 allergens that UK and EU rules name. The engine prints only marks the menu file gives. The allergen-name check only asks the agent to confirm with the restaurant; the kit never states that a dish is safe. A footer line about allergen information is offered by default, because many places require that information to be available even when it isn't printed.

**7. Calories are printed, never computed.** Some places require calories on menus for larger businesses (England, for businesses with 250 or more employees; the US, for chains with 20 or more locations). A `kcal` field per item is printed as given, with a note line when it is present. The kit doesn't calculate or check the values.

**8. Edits and comments follow the photo book.** `edit_feima_design_menu` takes ops (`price`, `item`, `move`, `remove`, `soldOut`, `section`, `layout`, `format`, `special`), applies them together or not at all, keeps the last 20 menu files for undo, renders, and checks the changed pages. Preview comments carry a `menu` anchor (section id, item id) the same way book comments carry a book anchor.

## Risks / Trade-offs

- Folded formats are where print goes wrong. Panel sizes come from common printer templates and are listed per format with their source; the print PDF marks the folds outside the trim.
- A menu read from a photo can carry OCR mistakes in prices. The recipe shows the extracted prices as a table for the person to confirm before the first render.
- Long multi-language menus may not fit any format. The fit report is the honest answer; the recipe suggests a second page or a separate drinks list.

## Open questions

- Should `edit_feima_design_menu` merge into a general "plan edit" tool shared with photo books? Proposed default: no, separate tools with the same shape; revisit after both have real use.
- Should the first-render confirmation of prices be skipped for a spreadsheet source (already typed by the restaurant)? Proposed default: yes, show the table only for photo, PDF and website sources.
