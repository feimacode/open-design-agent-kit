## Context

Probe results (23 December 2026, Windows, ChatGPT desktop 26.1218.42203, local plugin uploaded as a zip, cached in `~/.codex/plugins/cache/created-by-me-remote/`):

| Check | Result |
|---|---|
| Listed under More, opens fullscreen | Yes (after "Interactive" + app 26.1218) |
| Tool input when opened | `{ "arguments": {} }` |
| `callServerTool` from the page | ok |
| `ui/message` to the active thread | ok |
| `ui/message` `target: "new"` | ok |
| `ui/message` `target: "new", send: false` (draft) | ok |
| `ui/update-model-context` | ok (`openai/modelContext.updateId` returned) |
| `ui/open-link` | ok |
| Display modes | `fullscreen` only |
| Host capabilities | `openai/message {draft}`, `openai/modelContext`, `openai/find`, `openai/files`, `openai/selfDeepLinks`, `downloadFile`, `openLinks`, `serverTools`, `serverResources`, empty CSP lists |

Earlier failures, same machine: v0.1 (no "Interactive", app 26.1215) uploaded, a custom MCP server through a tunnel, all absent from the sidebar. OpenAI's published Bits & Bolts Remote showed (with a Connect dialog).

"ok" means the call returned without error. Whether each message visibly landed is checked again in task 5.1.

## Decisions

1. **One MCP App, a new view.** The page reuses `ui://open-design/preview` and its pickers, so CSP, theming and the example/design-system code stay in one place. The tool result carries `{ view: "home", ... }` the way the pickers carry theirs. A versioned URI is not needed: the view switches on state, not on the URI.
2. **Starters open drafts in a new chat.** A home page is not a conversation, and a poster prompt needs the person's details. `send: false` puts the prompt in the composer of a new chat. Picks (remix, use system, continue) are complete instructions, so they send. In a thread tab (thread entrypoint) everything targets the active thread.
3. **Copy fallback everywhere.** When `openai/message` is missing or a send fails, the same text goes to the clipboard (`execCommand('copy')`, then async clipboard), with "Copied. Paste it into a chat." Claude hosts show the page only if a model calls the tool, which none will (app-only), so the fallback is mostly for older ChatGPT builds.
4. **Recent designs from the library index, local only.** The local server already keeps the library index (`find_feima_design_designs`). The home state lists the newest 6 entries (title, kind, path, updated). Hosted servers have no folder and omit the row.
5. **Catalogue route unchanged.** `/catalogue/mcp` is what the Claude connector listing reviews against; adding a tool there changes the listing. The ChatGPT hosted route (`/mcp`) gets the tool; its ChatGPT directory resubmit carries it.
6. **"Interactive" in every ChatGPT/Codex manifest.** It costs nothing where unused, and the probe only showed with it. `test-chatgpt-plugin.mjs` asserts it.

## Risks

- **Undocumented gating.** Neither the spec nor the docs mention "Interactive" or a minimum app version. If a later build changes the rule, the page silently disappears and nothing else breaks. Task 5.2 re-runs the probe on the next app update.
- **Hosted directory review.** A new hidden tool must follow the 6.1 rule from the 0.5.0 rejection (descriptions name no hidden tool). The gateway test that checks hosted descriptions covers it.
- **Tool-search cap.** The tool is app-only, so it doesn't add to the model's tool list.
