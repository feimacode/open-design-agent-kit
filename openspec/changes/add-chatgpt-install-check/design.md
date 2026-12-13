## Context

ChatGPT desktop runs plugins through the Codex it bundles. It reads the personal marketplace (`~/.agents/plugins/marketplace.json`), loads the plugin folder, and starts the stdio server from the plugin's MCP config with the thread's folder as working directory and its own PATH. When any step fails, the chat shows no error: the tools are just missing. Logs live in `~/.codex/logs_2.sqlite` (on Windows `C:\Users\<name>\.codex\`), with the Codex version as `client_version`.

Two install routes reach ChatGPT desktop today:

1. `install chatgpt`: the release zip (root `plugin.json`, `mcp.json`, bundled `server/`), unpacked to `~/.codex/plugins/feima-design/`.
2. The Claude marketplace plugin (`packages/claude-plugin-local`), which Codex installs from `.claude-plugin/marketplace.json`; since #261 it carries `.codex-plugin/plugin.json` and `.codex-mcp.json`.

The check covers route 1, which is the one the docs give ChatGPT users. The release gate covers both.

## Goals / Non-Goals

**Goals:** a person who sees no tools can run one command and learn why, in plain words, with the command that fixes it. A release can't ship a ChatGPT plugin that the current ChatGPT desktop can't start.

**Non-Goals:** fixing problems automatically, removing the Node.js requirement, the in-chat preview, ChatGPT web.

## Decisions

1. **A flag on `install`, not a new command.** `install chatgpt --check` sits next to the command people already have from the docs, and needs no new verb. It never writes. Alternative: a `doctor` command. Rejected for now because it would cover only one app.
2. **Start the server the way ChatGPT does.** The check reads the installed MCP config, substitutes the plugin folder, starts the command with the home folder as working directory and a PATH that holds no `node`, and completes `initialize` and `tools/list` within 20 seconds. This is what failed on Windows; checking `node --version` alone would have passed.
3. **Logs are optional evidence.** Reading the Codex version needs SQLite. The CLI has no SQLite dependency, and adding one for a hint isn't worth it. The check runs `sqlite3` if it is on the PATH, and otherwise says it couldn't read the version. It never fails on this item.
4. **Account-uploaded copies are reported, not removed.** Folders under `~/.codex/plugins/cache/` belong to ChatGPT. The check names the folder and tells the person to remove the plugin from their account in ChatGPT's Plugins page.
5. **WSL detection is a warning.** Running under WSL (`/proc/version` names Microsoft) with a `/mnt/c/Users/*/.codex` folder present means ChatGPT may run on Windows. The check says to run the install from a Windows terminal too. It can't know which app the person opens, so it doesn't fail.
6. **The release gate uses the Codex CLI from npm.** `npm i @openai/codex@<version>` gives the same Codex that ChatGPT desktop bundles. A temporary home with the plugin installed lets `codex mcp list` (or the closest command the pinned version has, settled in task 3.1) show whether the server was found and started. The version list is edited by hand when a new ChatGPT desktop build changes its bundled Codex; the check in decision 3 tells us when.

### Settled while implementing (2026-12-13)

- **Task 3.1, the gate command:** in a fresh home outside the system temp folder (Codex refuses to set up under it), `codex plugin add feima-design@personal` (after `install chatgpt --from`) or `codex plugin marketplace add <repo>` + `codex plugin add feima-design@open-design-agent-kit`, then `codex mcp list` must show an enabled `feima-design` row. Same commands in 0.146.0 and 0.177.1.
- **Task 4.1 result: the release zip was broken in both versions.** With the 0.5.1 layout (root `plugin.json` + `mcp.json`, Node pinned in `mcp.json`), neither Codex listed a server. Two causes: 0.146 reads only `.codex-plugin/`; 0.177 prefers the root `plugin.json` when present and drops a root `mcp.json` server whose command is an absolute path, so the pin from #213 hid it. Fix: the zip carries `.codex-plugin/plugin.json` + `.codex-mcp.json` (relative server path, `"cwd": "."`), and `install chatgpt` pins Node only in `.codex-mcp.json` (falling back to `mcp.json` for an older zip). The root files stay for the portable format and the hosted directory zip. Both versions then list the server.
- **Codex version without SQLite (decision 3):** the log files are read as bytes and `client_version` strings matched as text, so no `sqlite3` is needed and the item still never fails.
- **Two extra items:** `layout` (fails when the installed plugin has no `.codex-plugin/`) and `stale-copy` (warns when ChatGPT's own copy under `~/.codex/plugins/cache/personal/feima-design/<version>` is another version). That folder is ChatGPT's copy of this install and is not reported as an account upload.
- **Working directory:** the server check uses the config's `cwd` when it names one (`.codex-mcp.json` does: the plugin folder), else the home folder.


- **The Codex CLI may not load plugins the way the desktop app does.** It did for #258 and #261 (checked with 0.146.0 and 0.177.1), but that is two data points. Mitigation: keep the manual ChatGPT desktop run in the release checklist.
- **The pinned list goes stale.** Mitigation: the check prints the Codex version from the person's logs, so bug reports carry it.
- **More release time.** Two Codex installs add about a minute.
