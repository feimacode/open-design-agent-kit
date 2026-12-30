## 1. Manifests

- [x] 1.1 Add `"Interactive"` to `interface.capabilities` in `packages/chatgpt-plugin/plugin.template.json` and `packages/claude-plugin-local/.codex-plugin/plugin.json` (and the next-channel copies); assert it in `scripts/test-chatgpt-plugin.mjs`

## 2. Server

- [x] 2.1 `open_feima_design_home` in `session.ts`: app-only, global + thread entrypoints, accepts `{}`; returns `{ view: "home", starters, examples, designSystems, recent?, gallery }`. Built as two tools, `open_feima_design_home` (global) and `open_feima_design_home_tab` (thread), so the page knows where it was opened (the host calls both with `{}`); the browse cards open the existing pickers
- [x] 2.2 Recent designs: newest 6 from the active library index (title, kind, path, updated); omitted when there is no workspace
- [x] 2.3 Hosted: listed on the ChatGPT route with hosted wording; not on `/catalogue/mcp`; gateway tests (catalogue list unchanged, hosted descriptions name no hidden tool)

## 3. Home view

- [x] 3.1 `home` view in `mcpApp/main.ts` + `appCss.ts`: heading, starter chips, examples and design-system rows (existing pickers, compact), recent designs, footer links; fullscreen layout
- [x] 3.2 Message targets: starters `target: "new", send: false`; picks `target: "new"` from global, active thread from thread entrypoint (from host context or tool input); copy fallback with "Copied. Paste it into a chat."
- [x] 3.3 Unit tests for the home state and target choice; Chromium render of the view with a fake host

## 4. Skills and docs

- [x] 4.1 ChatGPT/Codex skill line: Feima Design is in the sidebar under More; `npm run sync-content`
- [x] 4.2 `docs/getting-started/chatgpt-desktop.md`, `codex.md`, CHANGELOG, ROADMAP (Hosts and distribution)

## 5. Live checks

- [ ] 5.1 ChatGPT desktop (Windows) with a dev zip: home under More (seen 23 Dec 2026 with test zip 0.7.0-sidebar.2, after removing an old `[mcp_servers.feima-design]` from config.toml); each starter opens a draft in a new chat; remix and use-system send; recent designs list the library; thread tab sends to its thread
- [ ] 5.2 Codex thread and ChatGPT thread both; re-run `scripts/probe-chatgpt-global-entrypoint` after the next app update
- [ ] 5.3 Hosted route after gateway redeploy: home under More once the plugin is connected
