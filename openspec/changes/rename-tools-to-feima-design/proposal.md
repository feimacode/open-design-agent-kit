## Why

After [rename-ids-to-feima-design](../rename-ids-to-feima-design/), the server, plugins and skills say `feima-design`, but all 59 tools still say `open_design` (`prepare_open_design_brief`, `check_open_design_artifact`, …). People see these names in tool-call chips and permission prompts, and in VS Code's tool list. That release already resets saved permissions and asks people to reinstall, so renaming the tools in the same release adds no second break. Iven decided this on 2026-12-01.

Roadmap area: Hosts and distribution

## What Changes

- **Every tool `*_open_design*` becomes `*_feima_design*`** with the same shape (for example `prepare_feima_design_brief`, `open_feima_design_preview`, `start_feima_design_project`), in the MCP server, the hosted gateway's own tools, the VS Code language-model tools, skills, prompts, docs, evals and tests. VS Code's short `#od-…` tool references stay.
- **Old names still work for one release, unlisted.** The MCP server (and so the gateway) maps a called `*_open_design*` name to its new name before dispatching, and the gateway's account check uses the mapped name. The tool list shows only the new names. This covers skills that lag the server, mainly the Claude directory's copy of the hosted plugin, which updates only after review, and old MCP App pages.
- Docs: the troubleshooting section on switching from the open-design plugin names the tool change; CHANGELOG.

Not changed: VS Code `toolReferenceName`s (`#od-…`), settings and `OPEN_DESIGN_*` variables, the `.mcpb` `user_config` keys (`open_design_browser_path` and the like), the `od:` entry ids.

## Capabilities

### New Capabilities
- `feima-design-tool-names`: tool names and the one-release alias for the old ones.

## Impact

- Breaks anything outside the kit that calls a tool by its old name after the alias release: users' own prompts, CLAUDE.md files, scripts. The CHANGELOG says so.
- OpenSpec specs and archived changes keep the old names as history.
