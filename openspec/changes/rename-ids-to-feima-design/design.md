## Context

Three names reach users: the MCP server key (shown in Desktop's Connectors list and in every tool name), the plugin name (the `/<plugin>:` prefix and the install id), and the skill names. The assessment (Claude Doc "Renaming the open-design connector and skills", 2026-12-01) compared renaming none, two or all three; Iven chose all three.

## Decisions

- **One name, `feima-design`, for all three.** Skills keep the `feima-design-` prefix even inside the plugin, because `init` projects, Codex and VS Code list skills without the plugin prefix, where a bare `poster` could collide with a user's own skill.
- **A placeholder plugin, not the old content, under the old names.** Keeping the full plugin under two names doubles every release and keeps the old commands alive. An empty plugin with one skill that triggers on design requests tells each user once, in the chat, what to run. Both old entries point at the same folder (entry name and manifest name may differ in a marketplace). Its version (0.4.1) is above the last `open-design` release (0.4.0), so installed copies update to it.
- **`init` removes only what it wrote.** An `open-design` entry in `.mcp.json` is replaced only when its args run `@feimacode/open-design-agent-kit-mcp`; a hand-made entry under that name stays. `.codex/config.toml` stays read-only, as before.
- **The `.mcpb` keeps `name: open-design`.** That name is the extension's identity; a new one would install a second extension beside the old. Its display name already reads Feima Design, and Desktop shows the display name.
- **The registry name stays.** MCP registry names are permanent and nobody sees them.

## Risks

- Users who ignore the placeholder lose the tools until they switch. Mitigation: the placeholder's skill triggers on any design request.
- The Claude directory may treat the new `name` as a new plugin. Ask before the next submission.
