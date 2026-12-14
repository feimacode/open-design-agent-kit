Roadmap area: Hosts and distribution

## Why

When the ChatGPT desktop plugin fails, it fails silently. The person turns on Feima Design, asks for a poster, and gets no Feima Design tools. Before the 5 December skill fix, the model even imitated them by writing its own `library.json` and `tokens.css`. Nothing tells the person what went wrong or what to run.

Every failure we have seen so far was a setup problem, not a bug in the design tools:

| Seen | Cause | Fix so far |
|---|---|---|
| 8 Nov, WSL | Folder guard refused the thread's folder | #127, released in 0.5.0 |
| 5 Dec, Windows | Plugin uploaded to the ChatGPT account: skills arrived, the server didn't | Docs only |
| 5 Dec, Windows | ChatGPT's PATH holds only its bundled runtime, so `"command": "node"` never starts | #213 pins the Node that ran the install (on `dev`, not released) |
| 11–12 Dec, Windows | ChatGPT desktop 26.727 bundles Codex 0.146, which reads a different plugin layout from the Codex we test with | #258, #261 for the marketplace plugin (on `dev`, not released) |
| 8 Nov and 5 Dec | Plugin installed in WSL while ChatGPT runs on Windows, or the reverse | Advice in the thread only |

Each was found by Iven reading ChatGPT's logs by hand. ChatGPT users are our largest download group (the ChatGPT zip had 103 downloads for 0.4.0 and 31 for 0.5.0, against 27 and 16 for the Claude Desktop `.mcpb`), and most of them can't read those logs. The ChatGPT gap survey of 12 December 2026 ranks this the top gap: every other ChatGPT effort sends people into this install.

There is also no release gate. The release smoke test (`scripts/test-chatgpt-plugin.mjs`) starts the server directly, not through Codex. The release zip still uses the root `plugin.json` and `mcp.json` layout that #261 found Codex 0.146 ignores for the marketplace plugin. Whether `install chatgpt` works in ChatGPT desktop 26.727 is not known.

## What Changes

- **`install chatgpt --check`.** A read-only check that prints one line per item, with a plain fix for each failure, and exits non-zero when anything fails:
  - plugin folder present, and its version against this CLI's;
  - marketplace entry present and pointing at that folder;
  - the Node in the plugin's `mcp.json` exists and is 18 or later;
  - the server starts from the plugin folder the way ChatGPT starts it and lists the Feima Design tools;
  - leftovers that hide the real plugin: the pre-rename `open-design` folder or entry, and account-uploaded copies under `~/.codex/plugins/cache/` that carry the skills without the server;
  - which side ChatGPT runs on: under WSL, a Windows `.codex` folder means ChatGPT probably runs on Windows and won't see a plugin installed in the Linux home;
  - the Codex version ChatGPT last ran, read from its logs when they can be read, compared with the versions the release was tested with.
- **Install ends with the same server check.** `install chatgpt` no longer reports success when the server it just installed can't start; it prints the failing item and its fix.
- **Release gate on the Codex that ChatGPT bundles.** A pinned list of Codex versions (the one in current ChatGPT desktop builds, plus the latest) in `packages/chatgpt-plugin/codex-versions.json`. The release and dev-build workflows install each version and check that it loads both the ChatGPT zip and the marketplace plugin and starts their server. A failure stops the release.
- **Layout that bundled Codex reads.** If the gate shows Codex 0.146 ignores the zip's root `plugin.json`, the zip also gets `.codex-plugin/plugin.json` and a `.codex-mcp.json`, as #261 did for the marketplace plugin.
- **Missing-tools advice names the check.** The overview skill's "tools aren't connected" reply tells the person to run `npx @feimacode/open-design-agent-kit install chatgpt --check` in a terminal.
- **Docs.** The ChatGPT desktop guide and Troubleshooting list the check and the top failures in the existing format.

Not in this change: a ChatGPT install without Node.js (bundling a runtime, or a desktop installer), the in-chat preview (`chatgpt-mcp-apps-compat`), and the hosted route.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `chatgpt-plugin`: install check, server check at install, Codex version release gate, plugin layout for bundled Codex.

## Impact

- `packages/cli/src/chatgptSetup.ts`, `packages/cli/src/chatgptCommand.ts`, a new `packages/cli/src/chatgptCheck.ts`, and their unit tests.
- `packages/chatgpt-plugin/` (layout, `codex-versions.json`), `scripts/build-app-bundles.sh`, `scripts/test-chatgpt-plugin.mjs`, a new Codex smoke test, `.github/workflows/release.yml` and `dev-publish.yml`.
- `packages/content` overview skill (one line).
- Docs: `docs/getting-started/chatgpt-desktop.md`, `docs/troubleshooting.md`, `docs/reference/cli.md`, `docs/ROADMAP.md`.
