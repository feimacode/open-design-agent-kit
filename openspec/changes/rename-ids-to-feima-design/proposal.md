## Why

PR #171 renamed the product to Feima Design in every place people read it, but kept the identifiers. So people still see "open-design" in Claude Desktop's Connectors list, in the skill list, in every command (`/open-design:open-design-poster`) and in tool permission prompts. Iven decided (2026-12-01) to rename the connector, the plugin and the skills now, while installs are few and before the awesome-copilot submission, rather than later.

Roadmap area: Hosts and distribution

## What Changes

- **Server key** `open-design` → `feima-design` in every plugin's `.mcp.json`/`mcp.json` (local, hosted, Copilot, ChatGPT), in what `init` writes to `.mcp.json` and `.codex/config.toml`, in the docs' `claude mcp add` / `codex mcp add` lines, and in the server's `serverInfo.name`. Tools become `mcp__feima-design__…` (plugin: `mcp__plugin_feima-design_feima-design__…`); MCP prompts `/mcp__feima-design__…`.
- **Plugin name** `open-design` → `feima-design`, `open-design-hosted` → `feima-design-hosted` (Claude local and directory plugins, Copilot plugin, ChatGPT plugin, both marketplace files). Commands become `/feima-design:…`; the critic agent `feima-design:design-critic`.
- **Skill names** `open-design` → `feima-design` and `open-design-<x>` → `feima-design-<x>` (18 workflow skills), in every generated skill tree and the VS Code prompt files (`/feima-design-poster`), including the three hand-written VS Code prompts. The `od-<mode>-<id>` curated skills keep their names.
- **Launch configuration** `open-design-preview` → `feima-design-preview`.
- **Migration:**
  - The Claude marketplace keeps `open-design` and `open-design-hosted` for one release. Both install `packages/claude-plugin-moved`: no server, one skill that tells the user how to switch, at a version above the last `open-design` release so installed copies update to it.
  - `init` replaces an `open-design` server entry in `.mcp.json` that it wrote itself (one that runs `@feimacode/open-design-agent-kit-mcp`), keeps a hand-made one, and replaces an `open-design-preview` launch configuration in place. Old generated skill folders are already removed by their marker. It still never rewrites `.codex/config.toml`: when that file registers `open-design`, it prints the new table and says to replace the old one.
  - `install chatgpt` removes `~/.codex/plugins/open-design` (when its `plugin.json` is ours) and its marketplace entry; `uninstall chatgpt` removes both names.
  - The recurring skill accepts "Run the Open Design job <path>" from jobs scheduled before the rename.
- **Docs:** a "Switching from the open-design plugin" section in troubleshooting, and every command and name updated.

Kept (tool names are renamed separately in [rename-tools-to-feima-design](../rename-tools-to-feima-design/)): the VS Code extension id, npm package names, the repository and marketplace name `open-design-agent-kit`, `OPEN_DESIGN_*` variables, `.open-design/`, the `Documents/Open Design` folder, the `.mcpb` manifest `name` (its identity; its display name already says Feima Design), the MCP registry name `io.github.feimacode/open-design`, the gateway's OAuth scope `open-design:projects`, and config and cache folders named `open-design`.

## Capabilities

### New Capabilities
- `feima-design-identifiers`: the names installs and commands use, and how installs from before the rename move over.

### Modified Capabilities
- `open-design-init-cli`: registers `feima-design` and replaces its own `open-design` entries.

## Impact

- Existing plugin users reinstall once (the placeholder tells them). Saved tool permissions ask again once.
- Store listings: the Claude directory plugin (`packages/claude-plugin`) and the ChatGPT plugin change their `name`; ask Anthropic whether this is an update or a new submission, and expect the ChatGPT review to restart. Submit awesome-copilot with the new name.
- Videos and posts show the old commands.
