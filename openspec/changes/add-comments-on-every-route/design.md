## Context

The web plugin's layer is plain browser JavaScript with no dependencies (about 10 KB). It draws a bottom bar (Comment, count, Copy feedback, Clear), outlines the part under the pointer, opens a note box beside the clicked part, puts numbered pins on noted parts, keeps notes in `localStorage` under `feima-notes:<page>`, and copies with `navigator.clipboard`, then `document.execCommand('copy')`, then a select-the-text box. ChatGPT's side browser refused `navigator.clipboard` and accepted `execCommand` in the comment probe.

## Decisions

1. **The layer is a page add-on, never part of the design.** It is added only to preview pages: the web plugin's `preview.html`, the local `.preview/` copy, viewer responses. Exports, checks and library copies are made from the design file. A test renders a design and asserts no `feima-bar` in its exports.
2. **Copy is the transport everywhere; send is a bonus.** Every route can copy text into the chat. Where a direct path exists (local preview server's Send to agent, the MCP App's send call) it stays, and Copy feedback sits next to it. One text format means one skill section.
3. **The commentable copy sits inside the design folder, in `.preview/`.** A `<base href="../">` keeps every relative image, font and stylesheet working from `file://` and from the side browser, without copying assets. Putting it beside the design (`name.preview.html`) was rejected: it shows up in the person's folder and in the Files list as a second design.
4. **Refreshed by the server, not by the agent.** On the local route the agent writes the design with its own file tools, so the server refreshes the copy at every tool call that names the design. The skills already require a check after every edit, so the copy is current when the agent links it. A stale copy is still commentable; the note text names the words, so a stale ref is caught when applied.
5. **ChatGPT and Codex are detected by client name** (`openai-mcp…` for ChatGPT, `codex…` for Codex), the same way `isChatGptClient` works now. Other clients keep their current Files list.
6. **Viewer injection is response-time.** The viewer copies the design when the link is made; the layer is added while serving `.html` entry responses, so updating the layer needs no new links. The viewer CSP already allows inline scripts.

## Risks

- ChatGPT desktop's built-in browser may have its own Annotate. Task 4.2 checks it; if it sends notes to the agent, the skill mentions both and the kit layer stays for pins and stable refs.
- The MCP App send call in ChatGPT may be ignored silently. The view then can't tell, so it always offers Copy feedback after sending.
