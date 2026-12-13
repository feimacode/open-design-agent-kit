## 1. Install check

- [x] 1.1 `chatgptCheck.ts`: items for plugin folder and version, marketplace entry, pinned Node (exists, 18+), pre-rename leftovers, account-uploaded copies under `~/.codex/plugins/cache/`, WSL/Windows mismatch, Codex version via `sqlite3` when present
- [x] 1.2 Server start item: start the installed MCP command with the plugin folder substituted, home as working directory and a PATH without `node`; `initialize` + `tools/list` within 20 s
- [x] 1.3 `install chatgpt --check` in `chatgptCommand.ts`: one line per item, fix text, exit 1 on any failure, writes nothing
- [x] 1.4 Unit tests with temporary homes: each failure item, an all-pass run, unknown Codex version, nothing written

## 2. Install runs the server check

- [x] 2.1 `install chatgpt` runs item 1.2 after unpacking; on failure prints the server's first error line and the fix, exits 1, keeps the files
- [x] 2.2 Unit test with a plugin whose server exits at once

## 3. Release gate

- [x] 3.1 Find the command each pinned Codex version offers that shows a plugin's MCP server was found and started (`codex mcp list` worked for 0.146.0 and 0.177.1); record it in design.md
- [x] 3.2 `packages/chatgpt-plugin/codex-versions.json` with 0.146.0 (ChatGPT desktop 26.727 on Windows) and the latest
- [x] 3.3 `scripts/test-codex-plugins.mjs`: for each version, a temporary home with the zip installed by `install chatgpt --from` and the marketplace plugin added; fail with the version and plugin named
- [x] 3.4 Call it from `scripts/build-app-bundles.sh`, so release and dev-build both run it

## 4. Plugin layout

- [x] 4.1 Run 3.3 against the current zip. If Codex 0.146 doesn't find the server, add `.codex-plugin/plugin.json` and `.codex-mcp.json` to the zip (relative server path, `"cwd": "."`, pinned Node kept by `install chatgpt`), as #261 did
- [x] 4.2 Update `check-plugin-template.mjs` and `test-chatgpt-plugin.mjs` for the new files

## 5. Skill and docs

- [x] 5.1 Overview skill: the "tools aren't connected" reply gives the check command; routing test still passes
- [x] 5.2 `docs/getting-started/chatgpt-desktop.md`: "If the tools don't appear" section led by the check
- [x] 5.3 `docs/troubleshooting.md`: entries for Node not found, uploaded plugin without server, WSL and Windows, old bundled Codex
- [x] 5.4 `docs/reference/cli.md`: `--check`
- [x] 5.5 ROADMAP area 7: move to In progress, then Shipped (In progress until 6.1)

## 6. Live check

- [ ] 6.1 Iven runs `install chatgpt --check` on Windows and in WSL with the release build, before and after breaking the Node path on purpose
