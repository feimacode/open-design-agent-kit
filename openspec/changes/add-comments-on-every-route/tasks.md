## 1. Shared layer

- [ ] 1.1 Move `comments.js` to `packages/core/src/preview/feedback/comments.js`; the ChatGPT web build copies it and fails when the copies differ; plugin test still passes
- [ ] 1.2 Unit test (jsdom): note on a `data-od-id` part, a part with `#id`, a plain part; copied text matches the format; no layer markup outside `.feima-ui`

## 2. Local route

- [ ] 2.1 Commentable copy writer: `<design folder>/.preview/<entry>.html` with `<base href="../">`, `data-feima-page`, layer before `</body>`; refreshed by register, check, export, open preview and show
- [ ] 2.2 Tests: exports, viewer copy and library sync skip `.preview/`; the design file is unchanged
- [ ] 2.3 Live preview shell: Copy feedback next to Send to agent, same format
- [ ] 2.4 Tool results on ChatGPT and Codex clients carry `previewLink` (live preview address, else the copy); voice.md Files list starts with "Preview (click to comment)" there; preview prompt opens it in the built-in browser; `npm run sync-content`

## 3. Hosted routes

- [ ] 3.1 Viewer injects the layer into `.html` entry responses; gateway test: entry has `feima-bar`, CSS/images untouched
- [ ] 3.2 MCP App: host-neutral labels; copy fallback when send is refused or missing, and Copy feedback always offered after send; update `mcpAppPreview.test.ts`
- [ ] 3.3 Hosted skill: "Feedback from the preview" section (shared with local)

## 4. Live checks

- [ ] 4.1 ChatGPT web, hosted plugin: viewer link in the side browser, note, copy, paste, applied; in-chat view send and copy
- [ ] 4.2 ChatGPT desktop (Windows) and Codex app, local plugin: Files list opens the preview first; comment round; note whether ChatGPT's own Annotate appears and reaches the agent
- [ ] 4.3 Side-browser fallback: close the preview server, open the `.preview/` copy, comment round

## 5. Docs

- [ ] 5.1 `docs/getting-started/chatgpt.md`, Codex page, CHANGELOG
