## Context

The book is static HTML (`body[data-od-photobook]`, one `.row` per spread, each with `section.page.left|right[data-od-page][data-od-spread][data-od-layout]`). The browser preview shell wraps designs in an iframe and talks to them through the preview bridge; the inline MCP App, VS Code and the hosted viewer each have their own chrome. Fit and zoom today live in the shell (`applyFrame`, `applyZoom`) and only when a frame or size is chosen.

## Decisions

**1. The book shows itself; the previews steer it.** The spread view lives in the book's own page as a small screen-only script (under 6 KB, no dependencies), because a book is opened in six places and only the browser shell has rich chrome. Without a preview around it (a published link, the standalone file) the book shows its own minimal controls: previous, next, the spread label, Play and the strip. Inside a preview, the shell sends `od-book:go`, `od-book:mode` and `od-book:play` over the bridge and hides the book's own controls; the book reports `od-book:state` (spread, total, pages, chapter).

**2. Fit is the default, measured per spread.** The stage fits the spread's trim box (bleed hidden on screen) inside the window minus the strip, with a 24 px margin. Zoom steps: fit, 50%, 100%; 100% means printed size at 96 css px per inch. Single-page spreads (cover, first and last pages) centre the page on its side, so the fold stays put while flipping.

**3. One switcher for screens and spreads.** The browser shell's switcher (Screen Switcher in preview-navigation) gains a book source: members are spreads, the label is "Spread N of M · pages a–b", and `[` / `]` work as before. Arrow keys also move by spread in book mode, since a book has no scrolling content to steal them from.

**4. Overview reuses the flow overview's grid.** Rows are chapters from the plan (`data-od-chapter` on each `.row`), thumbnails are the screen-size spreads scaled down live, and badges come from the latest check run (fix-photo-book-previews) and open comments.

**5. Flip-through is a mode, not an export.** Play advances every 3 seconds, pauses on hover or any key, and stops on the last spread. The transition is a 400 ms page turn on the right page (a fade under `prefers-reduced-motion`). The showcase calls the same mode for book cards.

**6. Inert parts.** The placeholder page and the fold shading get `data-od-inert`, and the bridge's element picker skips inert elements and picks what lies under them.

## Risks

- A script in the book could fail in a host that blocks inline scripts. The book still shows all pages as today when the script doesn't run, so nothing is lost.
- Large books in "All pages" are still heavy; screen copies keep them to roughly 200 KB per photo.

## Open questions

- Should "All pages" remain in the toolbar or move to a menu? Proposed default: a toggle next to Overview.
- Autoplay speed: 3 seconds is a guess; adjust after the live check.
