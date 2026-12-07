## 1. Book page

- [ ] 1.1 Screen-only spread-view script and styles in `render.ts` (fit, zoom steps, All pages, own controls, `od-book:*` messages); falls back to all pages when the script doesn't run; size under 6 KB; tests
- [ ] 1.2 `data-od-chapter` on rows, `data-od-inert` on the placeholder page and fold; comment picker skips inert parts
- [ ] 1.3 Print guard: interior PDF page count, order and boxes unchanged for the sample book

## 2. Browser preview

- [ ] 2.1 Detect books; switcher with spreads ("Spread N of M · pages a–b"), arrows and `[` `]`; hide the book's own controls
- [ ] 2.2 Strip with chapter dividers and badges from the latest check run and open comments
- [ ] 2.3 Overview for books (chapters as rows), `O` toggle, click opens the spread
- [ ] 2.4 Play / pause, reduced-motion fade; Playwright tests at 1440×900 and 390×844

## 3. Other surfaces

- [ ] 3.1 Inline MCP App: switcher and Play through the bridge; test with the inline state
- [ ] 3.2 VS Code webview: same
- [ ] 3.3 Showcase: books use flip-through; point task 4.2 of add-photo-book-print here
- [ ] 3.4 Live checks in Claude Desktop and ChatGPT (open until run)
