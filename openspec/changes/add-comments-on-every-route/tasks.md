## 1. Shared layer

- [x] 1.1 Move `comments.js` to `packages/core/src/preview/feedback/comments.js`; the ChatGPT web build copies it and fails when the copies differ; plugin test still passes
- [x] 1.2 Unit tests for placement, base, copy writer (no jsdom in the repo); Chromium run on a `.preview/` copy from `file://`: image loads through the base, note on `data-od-id` part, clipboard refused, execCommand copy gives `Feedback on poster.html:` text, no page errors

## 2. Local route

- [x] 2.1 Commentable copy writer: `<design folder>/.preview/<entry>.html` with `<base href="../">`, `data-feima-page`, layer before `</body>`; refreshed by register, check, export, open preview and show
- [x] 2.2 Tests: exports, viewer copy and library sync skip `.preview/`; the design file is unchanged
- [x] 2.3 Live preview shell: Send to agent already copies an instruction (comments are read from the sidecar); its copy now falls back to `execCommand('copy')` where the async clipboard is refused
- [x] 2.4 Tool results on ChatGPT and Codex clients (`codex…`, `openai…`) carry a "Commentable preview" line (live preview address, else the copy); voice.md Files list starts with "Preview (click to comment)" there; preview prompt opens it in the built-in browser; `npm run sync-content`

## 3. Hosted routes

- [x] 3.1 Viewer injects the layer into `.html` entry responses; gateway test: entry has `feima-bar`, CSS/images untouched
- [x] 3.2 MCP App: host-neutral labels; copy fallback when send is refused (an always-on Copy button after send deferred to the live check 4.1)
- [x] 3.3 Shared voice line (local and hosted skills): apply pasted `Feedback on <page>:` notes

## 4. Live checks

- [ ] 4.1 ChatGPT web, hosted plugin: viewer link in the side browser, note, copy, paste, applied; in-chat view send and copy
- [ ] 4.2 ChatGPT desktop (Windows) and Codex app, local plugin: Files list opens the preview first; comment round; note whether ChatGPT's own Annotate appears and reaches the agent
- [ ] 4.3 Side-browser fallback: close the preview server, open the `.preview/` copy, comment round

## 5. Docs

- [x] 5.1 `docs/getting-started/chatgpt.md`, Codex page, CHANGELOG
