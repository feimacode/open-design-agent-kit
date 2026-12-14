## Why

On 7 December 2026 we asked whether restaurant menus are worth building now that photo books work. They are, at a smaller size. A menu shares the photo book's shape: structured content that has to look designed, fixed print geometry, and rules a printer or a diner will catch. An agent that hand-writes menu HTML gets the look right and the job wrong: prices drift out of line, a long description runs off the panel, a folded menu puts a dish in the crease, the vegan mark has no key, and the next price change means writing it all again.

Template tools (Canva, MustHaveMenus) already offer thousands of menu templates, so a template alone adds nothing. The kit's edge is the same split as photo books. The AI does the judgement: which dishes lead, how sections are ordered, what the descriptions say, which photos earn space, and a style from the restaurant's own brand. A deterministic engine does the precision: columns, aligned prices, text that fits, panels that fold right. And the data lives in one file, so the next change in add-menu-channels updates every output.

The difference from photo books is the hard part. A menu is mostly text, so the engine fits type, not photos: it sets every item at the largest size that fits its panel, never below a minimum print size, and says which section doesn't fit rather than shrinking it to nothing.

## What Changes

- **The menu file.** The agent writes `menu.json`: restaurant name, currency and price style, languages, sections in order, and for each item a name, price (or several, like glass and bottle), description, dietary and allergen marks, an optional photo number, and flags such as `signature` or `new`. It can also be made from a CSV, XLSX or JSON file with one row per item (a spreadsheet the restaurant keeps, or a till system's item export such as Square's item library CSV), with the columns mapped once and kept in the file. The menu file is the only thing the agent writes; it never writes menu HTML.
- **Menu formats.** Print formats for menus, each with trim, bleed, safe inset and, where it folds, panel lines: A4 and US Letter single page, A3 and tabloid, DL and 4×9 in (a narrow insert), A4 and Letter tri-fold (three panels a side), A3 and tabloid bi-fold, and A6 and 4×6 in table tents (folded, two faces). The poster catalog gains `panels` (fold positions and panel order) for folded formats.
- **Menu layouts.** A small set of layouts as data, like the photo book's: a single column, two and three columns, a grid of dishes with photos, a featured block (a hero dish or a set menu) with a list beside it, and a drinks list (several prices per row with column heads like Glass and Bottle). Price placement is a choice per layout: right-aligned with dot leaders, right-aligned without, or after the name. Colours, fonts and spacing come from the design system.
- **Type fitting.** The engine flows sections into the format's pages or panels in order, keeps a section's heading with at least its first two items, never splits an item, and sets text at the largest size that fits up to the design system's sizes. Below the minimum (9 pt body, 7 pt for marks and footnotes) it stops and says which section on which panel doesn't fit, so the agent can shorten descriptions, move a section, or choose a bigger format.
- **Marks and the key.** Dietary and allergen marks (vegetarian, vegan, gluten-free, contains nuts, spicy, and the EU and UK 14 allergens as letters or icons) come from a fixed set with labels in the menu's languages. Any mark used puts its key on the same page or panel. An optional footer line says where full allergen information can be found.
- **`render_feima_design_menu`.** Builds the menu from `menu.json` (or a data file) into a normal artifact: one HTML file with every page or panel at trim plus bleed, ready to check, preview, and export as print PDF with the existing poster print pipeline (trim and bleed boxes, crop marks, the printer's profile). Re-rendering after a change says which pages changed.
- **Menu checks.** `check_feima_design_artifact` gets menu findings:
  - **fit:** a section that doesn't fit its panel at the minimum size (error)
  - **type-size:** text below 9 pt in print (error), or below the design system's body size (warning)
  - **price:** an item with no price and no "market price" flag, mixed currency signs, or mixed decimal styles (`12` beside `12.50`)
  - **marks:** a mark with no key on its page or panel, an unknown mark, or a dish name that suggests an allergen (peanut, prawn, sesame) with no mark (warning, worded as a prompt to check, never a claim)
  - **fold:** text or a price across a fold or panel line
  - **repeats:** the same dish twice, a section with no items
  - **legibility:** contrast on the menu's own paper colour, and dot leaders that don't reach the price
  - **look:** the critic sees each page or panel side.
- **Recipe `feima-design-menu`.** The skill asks only what it can't find (the menu text or file, the format, the style), reads a menu from a photo or PDF of the current one, a spreadsheet, a website (the redesign extraction already collects prices) or plain text, shows the section order and what leads, then writes `menu.json`, renders, checks and shows it. Clear requests go straight in, as the routing rules already say.
- **`edit_feima_design_menu`.** Like the photo book's edit tool: change prices, rename or move items, mark sold out, add a special, change a layout or format, as plan edits applied together or not at all, with undo, and only the changed pages checked again. Preview comments on a menu anchor by section and item id, so a pin stays on its dish after a re-render.

Not in this change: the web menu, screen boards and keeping outputs in sync (add-menu-channels); till system connections that write back; nutrition or calorie values (the kit never computes them; a calorie column the restaurant supplies is printed as given); translation (the agent translates; the engine sets each language).

## Capabilities

### New Capabilities
- `restaurant-menu`: the menu file, menu layouts, type fitting, marks and their key, rendering, edits and menu checks.

### Modified Capabilities
- `poster-formats`: menu formats, and panel lines for folded formats.
- `artifact-visual-check`: menu findings and panel screenshots for the critic.

## Impact

- `packages/core/src/poster/formats.ts`: menu formats, `panels`.
- `packages/core/src/menu/` (new): `menu.json` schema and validator, data-file mapping, layouts, the fitting engine, renderer, checks, edits.
- MCP, gateway and VS Code tools: `render_feima_design_menu`, `edit_feima_design_menu`; CLI `menu render`. `prepare_feima_design_edit` points menus to the edit tool.
- Content: `feima-design-menu` skill in every plugin package, routing tests, a menu marks table with labels.
- Preview: comment anchors and verbs for menus reuse the photo book's book-anchor approach (section and item instead of spread and slot).
- Docs: a menu guide, tools reference, CHANGELOG. Roadmap: Professional workflows, Next.
