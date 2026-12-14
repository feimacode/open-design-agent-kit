## ADDED Requirements

### Requirement: Hosted Field on Every Skill Source

Every task prompt, hand-written skill, overview and curated example entry SHALL declare `hosted` as `full`, `partial` or `none`, and the content check SHALL fail when any source has no value or another value.

#### Scenario: New prompt without the field
- **WHEN** a contributor adds `local/prompts/flyer.md` with no `hosted` front matter
- **THEN** the content check SHALL fail and name the file

### Requirement: Hosted Builds Leave Out Unavailable Skills

Every hosted build (the Claude hosted plugin, the Claude directory copy, the ChatGPT hosted zip and the hosted server's MCP prompts) SHALL leave out skills marked `none`. Local builds SHALL keep them.

#### Scenario: Site audit
- **WHEN** the plugins are generated
- **THEN** `feima-design-site-audit` SHALL be in `packages/claude-plugin-local/skills` and `.agents/skills`, and SHALL NOT be in `packages/claude-plugin/skills`, the directory copy or the ChatGPT hosted zip

#### Scenario: Hosted MCP prompts
- **WHEN** a remote session lists prompts
- **THEN** the list SHALL NOT include a prompt marked `none`

### Requirement: Local and Hosted Regions

Skill text SHALL support `<!-- local-only -->…<!-- /local-only -->` and `<!-- hosted-only -->…<!-- /hosted-only -->` regions, inline or over several lines. Hosted renders SHALL drop `local-only` regions and keep `hosted-only` text without its markers. Local renders SHALL do the reverse. Nested or unclosed regions SHALL fail the content check.

#### Scenario: Document source
- **WHEN** a prompt says `<!-- local-only -->Pass the file path as a source.<!-- /local-only --><!-- hosted-only -->Ask the person to attach the file.<!-- /hosted-only -->`
- **THEN** the local skill SHALL say only "Pass the file path as a source." and the hosted skill SHALL say only "Ask the person to attach the file."

#### Scenario: Local output unchanged
- **WHEN** a skill marked `full` with no regions is rendered for both variants
- **THEN** both renders SHALL be identical to today's output

### Requirement: No Hidden Tools in Hosted Skills

A build check SHALL render every hosted skill and fail when its text names, as a whole word, any tool in the hosted server's hidden-tool list, naming the skill and the tool.

#### Scenario: Hosted text names a hidden tool
- **WHEN** a `partial` skill's hosted render still mentions `read_feima_design_source`
- **THEN** the check SHALL fail with that skill and tool

### Requirement: ChatGPT Hosted Zip Uses the Hosted Render

`build-chatgpt-plugin.ts --hosted` SHALL write the hosted Codex render into the zip's `skills/` instead of copying `.agents/skills/`, and the local ChatGPT zip SHALL keep matching `.agents/skills/`.

#### Scenario: Hosted zip contents
- **WHEN** the hosted zip is built
- **THEN** its `skills/` SHALL equal the hosted Codex render and SHALL NOT contain `feima-design-recurring`
