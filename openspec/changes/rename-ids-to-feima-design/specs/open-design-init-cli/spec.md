## MODIFIED Requirements

### Requirement: Claude Code Setup Writes Standalone Skills and Merges MCP Registration
When `claude` is selected, the command SHALL write `.claude/skills/feima-design/SKILL.md` and one `.claude/skills/<id>/SKILL.md` per curated entry into the target path, using the same generated content as `packages/claude-plugin/skills/`, and SHALL merge a `feima-design` entry into the target path's `.mcp.json` (creating it if absent) without altering any other entry already present there, except an `open-design` entry that runs `@feimacode/open-design-agent-kit-mcp`, which an earlier version wrote and which SHALL be removed.

#### Scenario: Fresh project, no existing .mcp.json
- **WHEN** `claude` is selected and the target path has no `.mcp.json`
- **THEN** a new `.mcp.json` SHALL be created containing only the `feima-design` MCP server entry

#### Scenario: Existing .mcp.json with other servers
- **WHEN** `claude` is selected and the target path's `.mcp.json` already registers one or more other MCP servers
- **THEN** those entries SHALL remain unchanged, and a `feima-design` entry SHALL be added or updated alongside them

#### Scenario: Entry from before the rename
- **WHEN** the target path's `.mcp.json` has an `open-design` entry whose args run `@feimacode/open-design-agent-kit-mcp`
- **THEN** that entry SHALL be removed and a `feima-design` entry written; an `open-design` entry that runs anything else SHALL be kept

#### Scenario: Skill content matches the Claude Code plugin
- **WHEN** `claude` is selected
- **THEN** the written `.claude/skills/feima-design/SKILL.md` and per-curated-entry skill files SHALL contain the same content as `packages/claude-plugin/skills/`'s corresponding files

### Requirement: Codex Setup Copies Generated Skills and Conditionally Writes MCP Registration
When `codex` is selected, the command SHALL copy this repo's generated `.agents/skills/` tree into the target path's `.agents/skills/`, and SHALL write a project-scoped `.codex/config.toml` containing an `[mcp_servers.feima-design]` table only when that file does not already exist at the target path; when it does exist, the command SHALL print the registration snippet instead of modifying the file, and when that file registers `open-design`, SHALL say to replace that table with the snippet.

#### Scenario: Fresh project, no existing .codex/config.toml
- **WHEN** `codex` is selected and the target path has no `.codex/config.toml`
- **THEN** a new `.codex/config.toml` SHALL be created containing the `[mcp_servers.feima-design]` table

#### Scenario: Existing .codex/config.toml is never rewritten
- **WHEN** `codex` is selected and the target path already has a `.codex/config.toml`
- **THEN** that file SHALL NOT be modified, and the command SHALL print the `[mcp_servers.feima-design]` snippet for the user to add themselves

#### Scenario: Config from before the rename
- **WHEN** the existing `.codex/config.toml` has an `[mcp_servers.open-design]` table and no `feima-design` one
- **THEN** the file SHALL NOT be modified, and the command SHALL print the snippet and say to replace the `open-design` table with it

#### Scenario: Codex skill content matches the generated .agents/skills/
- **WHEN** `codex` is selected
- **THEN** the copied `.agents/skills/` tree SHALL match this repo's own generated `.agents/skills/` content, including the per-curated-entry `agents/openai.yaml` sidecars

### Requirement: Re-running `init` Is Safe
The command SHALL be safe to run more than once against the same target path. Generated skill files SHALL be fully regenerated on every run without requiring the user to remove old ones first, including skill folders generated under names from before the rename. Any existing `.mcp.json` or `.codex/config.toml` content not belonging to the `feima-design` entry, or to an `open-design` entry this command wrote, SHALL never be lost across repeated runs.

#### Scenario: Re-running after a content update
- **WHEN** `init` is run a second time against a target path that already has the kit's Claude Code and/or Codex files set up
- **THEN** the skill files SHALL be refreshed to the current generated content, and no previously-added, non-kit entries in `.mcp.json` SHALL be removed
