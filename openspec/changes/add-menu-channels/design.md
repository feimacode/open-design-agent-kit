## Context

add-menu-format renders a printed menu from `menu.json`. The kit already publishes pages (temporary links and the person's own Netlify, Vercel, Cloudflare Pages or GitHub Pages), generates and verifies QR codes, renders screen-size formats, and runs recurring jobs. This change connects those to one menu file.

## Decisions

**1. Outputs are recorded in the menu file.**

```json
"outputs": [
  { "kind": "print", "entryPath": "menus/rosa/rosa.html", "format": "menu-a4-trifold" },
  { "kind": "web", "entryPath": "menus/rosa/web/index.html", "url": "https://rosa.example/menu" },
  { "kind": "board", "entryPath": "menus/rosa/board.html", "format": "menu-board-1080p", "screens": 2 }
]
```

Sync renders each one from the current file. Nothing about a menu is kept outside the file and the outputs it lists, so another agent or host can pick it up.

**2. The web menu is generated, not designed per page.** It uses the same section order, ids and design system as the print menu, laid out for phones. Item ids become anchors (`#burrata`), so a QR code or a link can point at a section. Marks are spelled out in words beside icons, because a filter on a phone is used by people with allergies, and a mistake costs more than in print. The filter carries a fixed note that staff confirm allergens.

**3. The link never changes.** The QR code points at the published web menu. Sync republishes to the same place (the same site and path on the person's host; for temporary links, the existing re-publish of the same artifact). If a publish would change the link, sync stops and says so before the printed QR codes go stale.

**4. Boards size text from distance.** A board format carries its pixel size and a viewing distance. Body text is at least 1/27 of the screen height per 3 m of distance (40 px at 1080 px tall), headings larger, and the fitting engine from add-menu-format splits a long menu into up to three screens instead of going smaller. Rotation is a page with timed screens and no motion beyond a fade, so it stays calm above a counter.

**5. Consistency is checked across outputs.** The check reads every output's rendered text by item id and compares name, price and availability with the file. A difference is an error naming the output and the item. This is what catches a hand-edited output or a failed publish.

**6. Refresh is a sync with an import first.** `fromSource: true` re-imports the data file through its kept column map (add-menu-format), shows the change report, then syncs. As a recurring job, the run's report says what changed and where, and stops before publishing when a price changed by more than half or more than a quarter of items disappeared, since that is more often a broken spreadsheet than a new menu.

**7. Variants select and override.** A variant names the sections it includes, price overrides by item id, extra items and a language. Each variant has its own outputs. The daily specials board is a variant with one section, so changing a special is a one-item edit.

## Risks / Trade-offs

- Publishing to the person's host needs their credentials, which the kit never stores. Sync uses the same publish path as today and asks when a host needs signing in again.
- A display stick may cache the board page. The board page reloads itself on a timer and shows the menu file's last change time in a corner, small, so staff can see it is current.

## Open questions

- Should the web menu offer languages as a switch when the file has several? Proposed default: yes, one page with a language switch, and `?lang=` in the link.
- Should the stop-before-publishing thresholds in recurring refresh be settings? Proposed default: fixed for now; revisit with real menus.
