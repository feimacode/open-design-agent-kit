## ADDED Requirements

### Requirement: Sidebar Home Entrypoint
The local server and the hosted ChatGPT route SHALL list an app-only tool `open_feima_design_home` whose `_meta` names the preview MCP App as `ui.resourceUri`, sets `ui.visibility` to `["app"]`, and sets `openai/ui.entrypoints` to a global and a thread entrypoint. The tool SHALL accept `{}`. The read-only catalogue route SHALL NOT list it.

#### Scenario: Opened from the sidebar
- **WHEN** the person opens Feima Design from the ChatGPT or Codex sidebar
- **THEN** the host SHALL call `open_feima_design_home` with `{}` and the page SHALL show the home view

#### Scenario: Catalogue route
- **WHEN** a client lists tools on `/catalogue/mcp`
- **THEN** `open_feima_design_home` SHALL NOT be in the list

### Requirement: Home View
The home view SHALL show starter prompts per surface, the remixable examples and design systems pickers, and, on the local server, up to six recent designs from the active library. A starter SHALL open a draft in a new chat. Remix, use-design-system and continue SHALL send a complete instruction to a new chat from the global entrypoint, and to the active thread from the thread entrypoint.

#### Scenario: Starter chip
- **WHEN** the person clicks "Poster" on the home page opened from the sidebar
- **THEN** a new chat SHALL open with a poster prompt in the composer, not yet sent

#### Scenario: Remix from a thread tab
- **WHEN** the person clicks "Remix this" on an example in the thread tab
- **THEN** the active thread SHALL receive a message naming the example's skill id

### Requirement: Copy Fallback
When the host does not offer `openai/message`, or a send fails, every home view button SHALL copy its text to the clipboard and say "Copied. Paste it into a chat."

#### Scenario: Host without message sending
- **WHEN** the host's capabilities have no `openai/message` and the person clicks a starter
- **THEN** the prompt SHALL be copied and the page SHALL say so

### Requirement: Interactive Capability
Every ChatGPT and Codex plugin manifest the kit builds SHALL list `"Interactive"` in `interface.capabilities`, and the plugin test SHALL fail when it is missing.

#### Scenario: Release zip
- **WHEN** `scripts/test-chatgpt-plugin.mjs` checks a built zip whose `.codex-plugin/plugin.json` lacks "Interactive"
- **THEN** the test SHALL fail
