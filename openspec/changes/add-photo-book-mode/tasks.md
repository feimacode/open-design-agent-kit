## 1. Book page

- [x] 1.1 Screen-only spread-view script and styles (`photobook/bookView.ts`, written in by `render.ts`): fit, zoom steps, All pages, own controls, `odBook` messages; all pages when the script doesn't run or with `#pages`; tests (the script is about 7 KB)
- [x] 1.2 `data-od-chapter` and `data-od-label` on rows, `data-od-inert` on the placeholder page and the book's controls; the bridge skips inert parts and lets their clicks through (the fold is a pseudo-element that clicks pass)
- [x] 1.3 Print guard: interior PDF page count, order and boxes unchanged for the sample book

## 2. Browser preview

- [x] 2.1 Browser preview: spread label, previous, next, Overview and Play in the toolbar, arrows and `[` `]` go to the book; the book's spread survives a live reload (its own controls stay, see design.md)
- [x] 2.2 Strip with chapter dividers; badges by message (open comment counts are sent with add-photo-book-steering's anchors; check findings per spread are not sent yet)
- [x] 2.3 Overview for books (chapters as rows), `O` toggle, click opens the spread
- [x] 2.4 Play / pause, reduced-motion fade; checked with Playwright at 1440×900 and 390×844 (the bar wraps on phones); a unit test covers fit, keys and `#pages`

## 3. Other surfaces

- [x] 3.1 Inline MCP App: the book's own controls work in the inline page (the script is inlined with the book)
- [x] 3.2 VS Code webview: same (the book's own controls)
- [x] 3.3 Showcase: a book's card is the live book in spread view with its Play control (the showcase already copies referenced photos); task 4.2 of add-photo-book-print points here
- [ ] 3.4 Live checks in Claude Desktop and ChatGPT (open until run)
