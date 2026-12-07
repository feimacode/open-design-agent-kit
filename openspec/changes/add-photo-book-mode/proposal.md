## Why

The photo book survey (7 December 2026, [survey](https://claude.ai/artifact/C1BNzs1EQq6y56B8qa5VhC)) found that no preview shows a book as a book. Spreads render at their printed size: one 8.5 in square spread is about 1,548 px wide, so at 1440×900 it scrolls sideways, and a 12-page book is a page about 11,000 px tall. A 40-page book is four times that. The preview's fit and zoom only appear inside a device frame or a chosen size, and the screen switcher and Overview from #199 only know collections and flows.

People judge a photo book one spread at a time and by flipping through it. That is also how they show it to family before ordering. The showcase's flip-through for books was left open as task 4.2 of add-photo-book-print.

This change depends on fix-photo-book-previews (screen-size photos make spread switching fast and keep the inline preview within its limit).

## What Changes

- **Spread view by default.** A book opens one spread at a time, scaled to fit the window (cover first, when there is one). A zoom control goes to 100% (printed size) and back to fit. The long scrolling page stays available as "All pages".
- **Spread navigation.** Previous and next buttons, arrow keys and `[` / `]` move by spread. The toolbar switcher reads "Spread 3 of 6 · pages 4–5". The browser preview's existing switcher drives it, so the same controls work for screens and spreads.
- **Thumbnail strip and Overview.** A strip of spread thumbnails under the stage, with chapter names as dividers and badges for spreads with findings or open comments. `O` opens an Overview grid of every spread grouped by chapter, the book version of the flow overview.
- **Flip-through.** A Play button turns spreads in order with a page-turn transition (a plain fade when the person prefers reduced motion). It is the same mode the showcase uses for books, which closes task 4.2 of add-photo-book-print.
- **Works in every surface.** The spread view is a small screen-only script in the rendered book, so it runs in the browser preview, the inline preview in Claude Desktop and ChatGPT, VS Code, the hosted viewer, published links and the standalone file. The previews talk to it through the bridge to sync the switcher, strip and comments. Print and PDF output are unchanged.
- **Comment targets.** In Comment mode the blank placeholder page and the shaded fold can't be selected.

Not in this change: comments anchored to slots and book verbs (add-photo-book-steering), and a 3D page curl.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `photo-book-preview` (from fix-photo-book-previews): spread view, navigation, strip, overview and flip-through, added as new requirements.

## Impact

- `packages/core/src/photobook/render.ts`: screen-only spread-view script and styles; `data-od-chapter` on rows; placeholder and fold marked `data-od-inert`.
- `packages/core/src/preview/shell/` (main.ts, overview.ts) and `preview/bridge.ts`: book detection, switcher and Overview for spreads, strip, inert targets.
- `packages/core/src/preview/mcpApp/main.ts` and the VS Code webview: switcher and strip through the same bridge messages.
- `packages/core/src/export/showcase.ts`: books use flip-through as their moment.
- `openspec/changes/add-photo-book-print/tasks.md`: task 4.2 points here.
- Tests: fit at 1440×900 and 390×844, keyboard navigation, reduced motion, print output unchanged (PDF page count and boxes).
