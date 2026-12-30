## 1. Panel

- [x] 1.1 Read slots at build; panel on design pages with slots
- [x] 1.2 Apply words, colours and photo in the page's frame

## 2. Carry on

- [x] 2.1 Values in Open in Claude and Remix links (fragment); remix tool accepts them
- [x] 2.2 Tests, guide (mark your slots), roadmap and CHANGELOG

## Deviations

- Slots are the `data-od-field` elements templates already use (text and image); link and QR slots aren't offered. Colours are the page's own `--accent`, `--bg`, `--fg` (or `--primary`, `--ink`, `--paper`), at most three.
- A design shown as pictures (posters, cards) turns into its live page in the same sandboxed frame when the panel is first used.
- The tried values travel in the page's `#try=` fragment and in the remix prompt; the Open in Claude and ChatGPT links carry that prompt as the chat app's own link does.
- `values` is taken by the MCP server and VS Code; the CLI's `remix` doesn't take values yet, and menu and photo book examples ignore them.
- The readiness list doesn't suggest slots yet; the guide does. Two examples got slots: the gig night and café opening posters.
