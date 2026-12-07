## Context

The book is static HTML (`body[data-od-photobook]`, one `.row` per spread, each with `section.page.left|right[data-od-page][data-od-spread][data-od-layout]`). The browser preview shell wraps designs in an iframe and talks to them through the preview bridge; the inline MCP App, VS Code and the hosted viewer each have their own chrome. Fit and zoom today live in the shell (`applyFrame`, `applyZoom`) and only when a frame or size is chosen.

## Decisions

**1. The book shows itself; the browser preview mirrors it.** The spread view lives in the book's own page as a small screen-only script with no dependencies (`photobook/bookView.ts`), because a book opens in six places and only the browser shell has rich chrome. The book always shows its own controls (previous, next, the label, Play, zoom, Overview, All pages) and the spread strip, in every surface, so they work the same everywhere. The browser preview also mirrors the label in its toolbar and drives the book with plain window messages (`{ odBook: 'prev' | 'next' | 'go' | 'play' | 'overview' | 'all' | 'hello' }`); the book reports `{ odBook: 'state', index, total, label, chapter, playing, overview, all }` after every change. Hiding the book's controls inside a preview was dropped: the inline preview and VS Code have no room for a strip of their own, and two sets of controls that can disagree are worse than one that shows twice in the browser preview. Machine renders (checks, print) open the book with `#pages`, which leaves the script off.

**2. Fit is the default, measured per spread.** The stage fits the spread's trim box (bleed hidden on screen) inside the window minus the strip, with a 24 px margin. Zoom steps: fit, 50%, 100%; 100% means printed size at 96 css px per inch. Single-page spreads (cover, first and last pages) centre the page on its side, so the fold stays put while flipping.

**3. One switcher for screens and spreads.** The browser shell's switcher (Screen Switcher in preview-navigation) gains a book source: members are spreads, the label is "Spread N of M · pages a–b", and `[` / `]` work as before. Arrow keys also move by spread in book mode, since a book has no scrolling content to steal them from.

**4. Overview inside the book.** The book draws its own Overview (rows are chapters from the plan, `data-od-chapter` on each `.row`; thumbnails are live clones of the spreads scaled with CSS `zoom`, their `data-od-*` attributes removed so checks and comment anchors never see them). The strip and the Overview take badges by message (`{ odBook: 'badges', badges: { [row]: count } }`); the browser preview sends open comment counts once comments carry book anchors (add-photo-book-steering).

**5. Flip-through is a mode, not an export.** Play advances every 3 seconds, pauses on hover or any key, and stops on the last spread. The transition is a 400 ms page turn on the right page (a fade under `prefers-reduced-motion`). The showcase calls the same mode for book cards.

**6. Inert parts.** The placeholder page and the book's controls, strip and Overview carry `data-od-inert`. In Comment mode the bridge lets clicks on inert parts through (so the controls still work) and never picks or highlights them. The fold shading is a pseudo-element with `pointer-events: none`, so clicks there already reach the page under it. Pins of comments on spreads not showing get no place.

## Risks

- A script in the book could fail in a host that blocks inline scripts. The book still shows all pages as today when the script doesn't run, so nothing is lost.
- Large books in "All pages" are still heavy; screen copies keep them to roughly 200 KB per photo.

## Open questions

- Should "All pages" remain in the book's bar or move to a menu? Built as a toggle next to Overview.
- Autoplay speed: 3 seconds is a guess; adjust after the live check.
