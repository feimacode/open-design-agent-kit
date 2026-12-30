Roadmap area: Hosts and distribution

## Why

ChatGPT and the Codex app let a plugin add its own page to the sidebar (OpenAI MCP Extensions, a **global entrypoint**: `_meta["openai/ui"].entrypoints: [{ "type": "global" }]` on a tool whose `_meta.ui.resourceUri` names an MCP App page). Canva uses it for a "What will you design today?" home page. On 23 December 2026 Iven found Canva's page under **More** in the ChatGPT desktop app and asked whether we could ship one.

We probed it (`scripts/probe-chatgpt-global-entrypoint`), on Windows, ChatGPT desktop 26.1218.42203:

- A **local** plugin uploaded with Plugins → Add → Upload plugin showed up under More and opened fullscreen. No listing, no tunnel.
- The page could call our server (`callServerTool`), send a prompt to the thread, start a new chat, open a draft in a new chat (`ui/message` with `openai/message` `target: "new"` and `send: false`), update model context and open a link. The host offers `openai/message` with `draft`, `downloadFile`, `openLinks`, `openai/files` and fullscreen only.
- It did **not** show until the Codex manifest listed `"Interactive"` under `interface.capabilities` (as OpenAI's Bits & Bolts sample does), and the app had updated from 26.1215 to 26.1218. Either may have been the fix; we ship both conditions.

This matters beyond a nicer start:

- **ChatGPT threads hide our in-chat views.** The agent calls tools from code cells there, so pickers never render (openai/codex #36765). A page the person opens from the sidebar doesn't depend on the agent, so the examples and design-system pickers work in every thread type.
- **People who never typed a design prompt get a place to start.** The home page shows what Feima Design makes, with one click to a ready prompt.

## What Changes

- **New app-only tool `open_feima_design_home`** with a global entrypoint (sidebar, fullscreen) and a thread entrypoint (a "Feima Design" tab in a thread's side panel). It accepts `{}` and returns the home page state. Hidden from the model (`visibility: ["app"]`); Claude hosts ignore the `openai/ui` key.
- **Home page view** in the existing MCP App (`packages/core/src/preview/mcpApp`), a new `home` view beside `examples` and `design systems`:
  - "What will you design today?" with starter chips per surface (poster, social post, slide deck, landing page, dashboard, logo). A chip opens a **draft** in a new chat (`target: "new", send: false`) so the person adds their details before sending.
  - **Remixable examples** and **design systems** rows reusing the existing pickers. "Remix this" and "Use this design system" start a new chat with the named example or system; in a thread tab they send to that thread.
  - **Recent designs** from the active library (local only): title, kind, last change; "Continue" sends "Continue <design> (<path>)" to a new chat.
  - Footer links: gallery, docs, "Tell us what's missing" (issues).
  - Where the host has no `openai/message` (Claude, older ChatGPT), buttons fall back to copying the prompt with "Copied. Paste it into a chat."
- **Manifests:** `"Interactive"` added to `interface.capabilities` in every ChatGPT/Codex manifest we build (`packages/chatgpt-plugin/plugin.template.json`, `packages/claude-plugin-local/.codex-plugin/plugin.json`, next-channel copies). A check fails the build when it's missing.
- **Hosted gateway:** the ChatGPT route (`/mcp`) lists the tool too, without recent designs (no folder) and with the hosted description layer's wording. The read-only `/catalogue/mcp` route is unchanged, because the Claude connector listing compares its tools with the live server.
- **Skills:** one line in the ChatGPT/Codex sections: "If the person wants to browse, tell them Feima Design is in the sidebar under More." No tool call.

Not in this change: file viewers (`file` entrypoint for `.html` designs), composer @-mentions of designs, structured settings, the Claude serverless plugin (frozen for its directory appeal).

## Capabilities

sidebar-home-page

## Impact

- `packages/mcp-server/src/session.ts`, `tools.ts` (tool, state, recent designs from the library index), `remote.ts` (hosted description, catalogue untouched).
- `packages/core/src/preview/mcpApp/main.ts`, `appCss.ts` (home view, message targets, copy fallback).
- `packages/chatgpt-plugin/plugin.template.json`, `packages/claude-plugin-local/.codex-plugin/plugin.json`, `scripts/next-channel.mjs` check, `scripts/test-chatgpt-plugin.mjs` assertion.
- Skills (`packages/content` voice/overview), `npm run sync-content`.
- Docs: `docs/getting-started/chatgpt-desktop.md`, `codex.md`, CHANGELOG, ROADMAP.
- `scripts/probe-chatgpt-global-entrypoint/` kept as the probe of record.
