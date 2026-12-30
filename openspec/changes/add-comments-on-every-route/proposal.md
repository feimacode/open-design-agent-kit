Roadmap area: Hosts and distribution

## Why

The comment layer for the ChatGPT web plugin (`packages/content/serverless-chatgpt/scripts/comments.js`, PR #311) was verified on 19 December 2026: Iven clicked a word in a poster's headline in ChatGPT's side browser, wrote a note, pressed **Copy feedback**, pasted it into the chat, and ChatGPT changed only that word. The other routes ChatGPT and Codex users reach Feima Design by don't have the same loop:

- **Hosted viewer link** (`packages/mcp-gateway/src/viewer.ts`): a read-only copy of the design. No way to point at a part.
- **Hosted in-chat view** (MCP App, `packages/core/src/preview/mcpApp/main.ts`): has Comment mode, but every label says Claude ("Ask Claude to apply", "Sent to Claude"), there is no copy fallback when the host refuses to send a message for the view, and it has never been checked live in ChatGPT.
- **Local plugin in ChatGPT desktop and Codex**: on 19 December Iven ran `feima-design-next` 0.7.0-dev.43 on Windows. The side panel opened the raw design file (`Saturday-Jazz.html`) by default. The kit preview, which has Comment mode, opened only when he asked for it.

Iven decided (19 December): take the recommendations (hosted viewer comments, host-neutral in-chat view, kit preview as the default on ChatGPT and Codex desktop), and, because the host's side browser is the fallback in every route, put the comment layer in whatever page the side browser opens, on every route.

## What Changes

- **One comment layer, one feedback format.** `comments.js` moves to `packages/core/src/preview/feedback/comments.js` as the single source. The ChatGPT web plugin build copies it from there (byte-identical, checked by the build). Its copied text, `Feedback on <page>:` followed by numbered lines `<ref> "<words>": <note>`, is the one format every route's skills know how to apply.
- **A commentable copy beside every local design (side-browser fallback).** The local server keeps `<design folder>/.preview/<entry>.html`: the design with `<base href="../">` and the comment layer added. It is refreshed whenever the server touches the design (register, check, export, open preview, show). Hidden folders are already skipped by exports, the viewer copy and the library, and this change adds tests that they stay skipped. The design file itself never changes.
- **Kit preview first on ChatGPT and Codex desktop.** When the client is ChatGPT or Codex, the closing **Files** list starts with a **Preview (click to comment)** link: the live preview address while the preview server runs, otherwise the commentable copy. The design file and exports follow. The finished-design step opens that link in the built-in browser instead of the raw file. The live preview's **Send to agent** copy falls back to `execCommand('copy')` where the async clipboard is refused.
- **Hosted viewer link.** The viewer injects the comment layer into HTML entry pages it serves (the design's own copy on the server stays as made). Notes stay in the viewer's browser storage; **Copy feedback** names the page by its file name, so the hosted skill can apply it with the edit tools. A design shared by link can be commented on by anyone who opens it; their notes reach the agent only when they paste them.
- **In-chat view in any host.** Labels name no host ("Send to chat", "Sent."). When the host refuses the send call, the view copies the same text and says "Copied. Paste it into the chat." Checked live in ChatGPT web, including whether sending from the view reaches the conversation.
- **Skills.** One shared section, "Feedback from the preview", in the local and hosted skills (the web plugin already has it): apply each note to the referenced part, check, refresh the preview, answer one line per note.

Not in this change: the Claude serverless plugin (`packages/claude-plugin-serverless`) stays frozen while its directory appeal is open; Claude Desktop's Browser pane and the VS Code Artifact Preview keep their own comment tools.

## Capabilities

feedback-layer

## Impact

- New `packages/core/src/preview/feedback/comments.js`; `packages/content/serverless-chatgpt/scripts/comments.js` becomes a build copy; `scripts/build-chatgpt-serverless-plugin.mjs` reads the shared file.
- `packages/core` (commentable copy writer, used by register/check/export/preview/show), `packages/core/src/preview/shell` (Copy feedback), `packages/core/src/preview/mcpApp/main.ts` (labels, copy fallback).
- `packages/mcp-gateway/src/viewer.ts` (inject into HTML entry responses).
- `packages/content/local/voice.md` (Files list row for ChatGPT desktop and Codex), `local/prompts/preview.md`, a shared feedback section; `npm run sync-content`.
- Docs: `docs/getting-started/chatgpt.md`, Codex page, CHANGELOG.
