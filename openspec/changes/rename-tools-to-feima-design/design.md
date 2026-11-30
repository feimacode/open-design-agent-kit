## Decisions

- **Keep the brand in each name.** Claude prefixes tools with the server (`mcp__feima-design__…`), but VS Code, ChatGPT and agents' tool search see bare names, where `prepare_brief` would collide with other servers and rank worse.
- **One mechanical rule, `_open_design` → `_feima_design`,** so the alias is the same rule run backwards: `canonicalToolName()` in `packages/mcp-server/src/session.ts`, no table to maintain.
- **Aliases are call-only.** Listing both names would double the tool list and confuse tool search. A model that knows only the old name gets it from an old skill, which also tells it to call it, so the call path is enough.
- **No alias in VS Code.** The extension's tools come from its own `package.json`, updated with the extension, and its skills ship in the same package.
- **Remove the alias** in the release that removes the `open-design` placeholder plugin.
