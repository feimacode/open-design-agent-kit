# open-design-agent-plugins

## Purpose

How agent hosts other than VS Code (Claude Code, Codex and other MCP clients) reach Open Design: the MCP server, the Claude Code plugin, generated skills, and discovery aids such as the remixable-examples reference and MCP prompts. The foundational requirements arrive with the agent-plugin-support change.

## Requirements

### Requirement: Remixable Examples Reference File
The Claude Code plugin's and Codex's `open-design` overview skill SHALL each include a generated `references/remixable-examples.md` listing every vendored remixable example (an entry with a non-empty `exampleArtifactPath`), grouped by `mode`, each entry naming its plain `id`, display name, and description. Each `SKILL.md` SHALL link to this file via a plain markdown link, so it is available to the calling model on demand without requiring a tool call to discover what's remixable. The reference file's content SHALL be generated from a single shared source shared by both platforms' generators, not independently derived per platform.

#### Scenario: Full example pool is covered
- **WHEN** the reference file is generated
- **THEN** it SHALL include every vendored example with a non-empty `exampleArtifactPath`, not only curated/featured ones

#### Scenario: Grouped by mode
- **WHEN** the reference file is generated
- **THEN** its entries SHALL be grouped under their `mode` heading (`prototype`, `deck`, `design-system`, `image`, `video`, `template`, `utility`, `audio`, or `other`)

#### Scenario: Linked from the overview skill
- **WHEN** a user or model reads the `open-design` overview skill's `SKILL.md`
- **THEN** it SHALL contain a markdown link to `references/remixable-examples.md`

#### Scenario: Identical content on both platforms
- **WHEN** the reference file is generated for both the Claude Code plugin and Codex's `.agents/skills/`
- **THEN** both copies SHALL contain identical example listings, sourced from the same generator

### Requirement: Remixable Example Prompts
The MCP server SHALL declare the `prompts` capability and expose one MCP prompt per vendored remixable example (catalog entries with `source: 'example'` and a non-empty `exampleArtifactPath`), so a Claude Code user can pick a starting example directly from the client's prompt picker rather than only through a tool call. Each prompt's `name` SHALL be the entry's namespaced public id with colons replaced by hyphens (e.g. `od-video-frame-liquid-bg-hero`). Selecting a prompt SHALL NOT write, generate, or register any file — it SHALL only return message text for the client to present to the user.

#### Scenario: Listing remixable example prompts
- **WHEN** an MCP client calls `prompts/list` on the server
- **THEN** the response SHALL include exactly one prompt entry per catalog entry with `source: 'example'` and a non-empty `exampleArtifactPath`, and no entries for skills or design-templates

#### Scenario: Prompt name is hyphenated
- **WHEN** a remixable example's public id is `od:video:frame-liquid-bg-hero`
- **THEN** its corresponding MCP prompt's `name` SHALL be `od-video-frame-liquid-bg-hero`

#### Scenario: Getting a prompt returns the example's brief
- **WHEN** an MCP client calls `prompts/get` with a valid remixable-example prompt `name`
- **THEN** the response SHALL contain a single user-role text message of the form `Use the OpenDesign skill "<publicId>" (<displayName>). <examplePrompt>`, with no file writes performed

#### Scenario: Unknown prompt name
- **WHEN** an MCP client calls `prompts/get` with a `name` that does not match any remixable example
- **THEN** the server SHALL return an error rather than a malformed or empty prompt result

### Requirement: MCP Server Tool Parity
The system SHALL provide a standalone MCP server (`packages/mcp-server`) exposing `list_open_design_skills`, `list_open_design_design_systems`, `prepare_open_design_brief`, `register_open_design_artifact`, `get_open_design_artifact`, `set_active_design_system`, `create_open_design_design_system`, `port_open_design_artifact_to_app`, and `remix_open_design_example` as MCP tools, matching the VS Code extension's `languageModelTools` of the same names in input parameters and returned data shape, so that guidance written for one host applies to the other without a tool-specific fork.

#### Scenario: Same tool name resolves the same request shape
- **WHEN** `prepare_open_design_brief` is invoked via the MCP server with a given `skillId`, optional `designSystemId`, and `brief`
- **THEN** the response SHALL include the same fields (`instructions`, `suggestedEntryPath`, resolved `designSystemId`/`designSystemName`) as the equivalent VS Code tool call

#### Scenario: Preview-specific language is omitted outside VS Code
- **WHEN** a tool response would, on VS Code, reference an automatically-opened preview editor
- **THEN** the MCP server's equivalent response SHALL instead state only that the file was written and its path, without referencing a preview editor that does not exist in this host

### Requirement: MCP Server Workspace Root and Local Persistence
The MCP server SHALL choose its workspace root in this order: a folder the agent set with `set_open_design_workspace`; the `OPEN_DESIGN_WORKSPACE_ROOT` environment variable; the client's MCP roots, when the client advertises them; the `OPEN_DESIGN_DEFAULT_WORKSPACE` environment variable, when it names an existing directory; its own working directory (`process.cwd()` at launch). It SHALL persist the active design system id as a local JSON file (`.open-design/config.json` under the workspace root) rather than any editor-specific settings store. It SHALL keep that config file under the workspace's hidden `.open-design/` folder, and SHALL write generated artifacts, their manifests, exports, saved design systems, recurring job files and check history (in a hidden `.checks/`) under the workspace's designs folder: `.open-design/`, the same convention the VS Code extension uses by default, unless the visible layout applies.

#### Scenario: Default workspace root
- **WHEN** the MCP server is launched with neither `OPEN_DESIGN_WORKSPACE_ROOT` nor `OPEN_DESIGN_DEFAULT_WORKSPACE` set, the client advertises no roots, and the agent sets no folder
- **THEN** it SHALL treat its own process working directory as the workspace root for all file reads and writes

#### Scenario: Agent-set folder wins over roots
- **WHEN** the agent has called `set_open_design_workspace` and the client later reports different MCP roots
- **THEN** the server SHALL keep the agent's folder

#### Scenario: Default workspace replaces the working directory
- **WHEN** `OPEN_DESIGN_DEFAULT_WORKSPACE` names an existing directory, the client advertises no roots, and the agent sets no folder
- **THEN** the server SHALL use that directory instead of its working directory

#### Scenario: Active design system persists across tool calls
- **WHEN** `set_active_design_system` is invoked with a `designSystemId`, followed by a separate `prepare_open_design_brief` call with no explicit `designSystemId`
- **THEN** the second call SHALL resolve to the design system set by the first, read back from `.open-design/config.json`

#### Scenario: Stale active id degrades gracefully
- **WHEN** `.open-design/config.json` names a design system id no longer present in the vendored catalog
- **THEN** `prepare_open_design_brief` SHALL proceed as if no design system were active, rather than returning an error

#### Scenario: Classic layout in a project
- **WHEN** the server starts in a project folder (Claude Code, Codex, VS Code) and neither Desktop workspace tool is called
- **THEN** designs, manifests and exports SHALL go under `.open-design/` exactly as before

### Requirement: No Editor Dependency in the MCP Server
The MCP server SHALL run and serve all of its tools correctly with no VS Code (or any other editor) process present, using only `packages/core`, `packages/content`, Node's filesystem APIs, an MCP transport library and the MCP Apps SDK. It MAY provide preview and comment features that render in the host (MCP Apps) or in a browser it opens; WYSIWYG editing SHALL remain exclusive to the VS Code extension's webview-based editor.

#### Scenario: Runs standalone
- **WHEN** the MCP server is started via its `npx`-invocable binary in an environment with no editor or daemon process running
- **THEN** all of its tools SHALL function normally, sourcing content from `packages/content`'s bundled assets

#### Scenario: No preview/comment/edit tools are exposed
- **WHEN** an MCP client lists the tools this server provides
- **THEN** no tool for performing WYSIWYG edits SHALL be present; preview and comment tools (the browser preview, the MCP App preview and its app-only comment tool) MAY be present

### Requirement: Claude Code Plugin Bundle
The system SHALL provide a Claude Code plugin (`packages/claude-plugin`) bundling an MCP server registration for `packages/mcp-server`, one skill document (`skills/open-design/SKILL.md`) describing the end-to-end OpenDesign workflow, and a generated set of slash commands for curated vendored entries — mirroring, respectively, the VS Code extension's tool registration, its single `chatInstructions` document, and its generated `chatPromptFiles`. The server registration SHALL start the server through the Plugin Server Launcher, so the same plugin works in Claude Code and in Claude Desktop. The plugin SHALL be installable directly from this repository via a root-level `.claude-plugin/marketplace.json`. The system SHALL NOT generate an individual Claude Skill per vendored OpenDesign skill or design-template.

#### Scenario: Plugin installs from the repo directly
- **WHEN** a user adds this repository as a Claude Code plugin marketplace and installs the OpenDesign plugin
- **THEN** the MCP server, the overview skill document, and the generated per-entry skills SHALL all become available in that Claude Code session without any manual MCP configuration step

#### Scenario: Plugin installs in Claude Desktop
- **WHEN** a user installs the same plugin in Claude Desktop and opens a Chat with a connected folder
- **THEN** the skills SHALL load and the MCP server SHALL start, without the user running `npm install`

#### Scenario: One overview skill document, not one per full-catalog entry
- **WHEN** the Claude Code plugin is installed
- **THEN** exactly one OpenDesign overview skill document SHALL be present, and the long tail of vendored skills/design-templates beyond the curated subset SHALL remain reachable only through the `list_open_design_skills` MCP tool, not as individually registered Claude Skills

#### Scenario: Curated entries get their own explicit-only skill
- **WHEN** a vendored catalog entry carries the same curation signal (`featured`, `recommended`, or `od.default_for`) that drives a VS Code prompt file today
- **THEN** the Claude Code plugin's `skills/` directory SHALL include a corresponding `disable-model-invocation: true` skill generated from that same signal, invocable as `/open-design:<id>`

### Requirement: Single Shared Vendored Content Source
The system SHALL sync skill/design-template/design-system/craft/example content from upstream exactly once, into `packages/content`, consumed by `packages/core`'s content index via an explicit root path. Neither `packages/vscode` nor `packages/mcp-server` SHALL run its own independent sync from the upstream source. A host package MAY hold a mechanically-produced, drift-guarded mirror of `packages/content`'s assets when its own packaging model requires the content to be physically present inside its own distributable (as VS Code's `.vsix` packaging does); such a mirror SHALL be regenerated as part of the same sync pass that refreshes `packages/content`, and SHALL be checked for drift against the canonical copy as part of that package's lint/check step.

#### Scenario: Both hosts read the same synced content
- **WHEN** the vendored content is refreshed by the shared sync script
- **THEN** both the VS Code extension (via its regenerated mirror) and the MCP server (reading `packages/content` directly) SHALL reflect the updated catalog, without either package running its own separate sync from upstream

#### Scenario: A stale mirror is caught, not silently shipped
- **WHEN** `packages/content`'s assets are refreshed but a dependent package's own mirrored copy is not regenerated to match
- **THEN** that package's drift-check step SHALL fail with a clear message naming the mismatch, rather than silently packaging stale content

### Requirement: Shared Curated-Entry Generation
The system SHALL generate slash-command/skill artifacts for both the VS Code extension and the Claude Code plugin from one shared generator and one shared curation signal, rather than two independently maintained generators.

#### Scenario: Regenerating updates both outputs consistently
- **WHEN** the shared content-sync pass is run after upstream content changes which entries are curated
- **THEN** both the VS Code `prompts/featured/` output and the Claude Code plugin's `skills/` output SHALL be regenerated from the same curation signal in the same run

### Requirement: Codex Integration Documentation
The system SHALL document, in `docs/codex.md`, how to register the MCP server with Codex CLI (both the `codex mcp add` command and the equivalent `~/.codex/config.toml` `[mcp_servers.open-design]` table) and how to make the OpenDesign skill available to Codex by copying `packages/claude-plugin/skills/open-design/SKILL.md` into a project's `.agents/skills/open-design/SKILL.md`, as manual steps a user performs themselves. The system SHALL NOT automatically modify a user's global Codex configuration, a project's `.agents/skills/`, or any file outside the current workspace. This requirement covers documentation and the already-generic MCP server/skill file only; it does not commit to building against Codex's separate, account-level shared plugin directory (distributed jointly with ChatGPT), which requires a submission process outside this repo's control.

#### Scenario: Documented Codex registration works with the existing MCP server
- **WHEN** a user follows the documented `codex mcp add` command or `config.toml` snippet to register the MCP server with Codex CLI
- **THEN** Codex SHALL be able to invoke the same nine tools as any other MCP client, with no Codex-specific server code required

#### Scenario: The same skill file works for both hosts
- **WHEN** a user copies `packages/claude-plugin/skills/open-design/SKILL.md` into their project's `.agents/skills/open-design/SKILL.md`
- **THEN** Codex SHALL be able to discover and invoke it without any rewrite of its frontmatter or body

#### Scenario: No automatic global config changes
- **WHEN** any part of this system runs (sync scripts, the MCP server itself, or the Claude Code plugin)
- **THEN** none of them SHALL write to `~/.codex/config.toml`, a project's `.agents/skills/`, or any other file outside the current project workspace on the user's behalf

### Requirement: Managed Workspace for Chats Without a Folder
The MCP server SHALL provide `use_open_design_managed_workspace` (MCP only) with a required `name`. It SHALL create, or reopen, a folder named by the slug of `name` under `OPEN_DESIGN_MANAGED_ROOT`, else under `OPEN_DESIGN_DEFAULT_WORKSPACE` (the desktop extension's default design folder) when that names an existing folder, else under `Open Design` in the user's home folder. It SHALL make that folder the session's workspace root as `set_open_design_workspace` does, mark the workspace as managed, and return the folder's absolute path.

#### Scenario: First design in a chat with no folder
- **WHEN** the agent calls `use_open_design_managed_workspace` with `name: "Coffee poster"`
- **THEN** the server SHALL create `~/Open Design/coffee-poster/`, later tools SHALL work there, and the result SHALL give that absolute path

#### Scenario: Continuing in a later chat
- **WHEN** a later session calls the tool with the same name
- **THEN** the server SHALL reopen the existing folder without removing anything in it

### Requirement: Home-Folder Guard Names the Managed Workspace
When the home-folder guard refuses a tool, its message SHALL also say that if the user has no folder, the agent can call `use_open_design_managed_workspace`.

#### Scenario: Agent in a chat with no folder skips the step
- **WHEN** the server runs in the home folder with nothing set and the agent calls `prepare_open_design_brief`
- **THEN** the refusal SHALL name both `set_open_design_workspace` and `use_open_design_managed_workspace`

### Requirement: Scoped File Write in a Managed Workspace
The MCP server SHALL provide `write_open_design_file` (MCP only) with a required workspace-relative `path`, a required `content`, and an optional `encoding` of `"base64"`. It SHALL write `content` unchanged, never generating or altering design content, and SHALL return the path, byte count and SHA-256 of what it wrote. When the session's workspace is not managed it SHALL refuse, write nothing, and tell the agent to write the file with its own file tools.

#### Scenario: Agent writes a poster in a managed workspace
- **WHEN** the agent calls `write_open_design_file` with `.open-design/coffee-poster/coffee-poster.html` and its HTML
- **THEN** the file SHALL contain exactly those bytes, and a following `register_open_design_artifact` for that path SHALL succeed

#### Scenario: Refused in a user's folder
- **WHEN** the workspace was set with `set_open_design_workspace` or comes from the working directory or MCP roots
- **THEN** the tool SHALL refuse and say to use the agent's own file tools

### Requirement: Write Tool Limits
`write_open_design_file` SHALL refuse, writing nothing, when the path resolves outside the workspace's output directory (including through `..` or a symlink), when the file is server-owned (`*.artifact.json`, `*.comments.json`, `config.json`, export output, check screenshots), when its extension is not a design text, image or font type (`.html .htm .css .js .mjs .json .svg .md .txt .csv .png .jpg .jpeg .webp .gif .woff .woff2`), or when the decoded content exceeds 5 MiB.

#### Scenario: Escape refused
- **WHEN** the path is `../../.bashrc`
- **THEN** the tool SHALL refuse and SHALL NOT write anything

#### Scenario: Sidecar refused
- **WHEN** the path is `.open-design/coffee-poster/coffee-poster.html.artifact.json`
- **THEN** the tool SHALL refuse and point to `register_open_design_artifact`

#### Scenario: Oversize refused
- **WHEN** the decoded content is 6 MiB
- **THEN** the tool SHALL refuse and name the 5 MiB limit

### Requirement: Folderless Tool Listing
The MCP server SHALL list `use_open_design_managed_workspace` and `write_open_design_file` only when it has no folder of its own: its working directory is the user's home folder (or it runs as the desktop extension, whose working directory is never the user's folder), `OPEN_DESIGN_WORKSPACE_ROOT` is unset, and the client reported no usable MCP root after the first roots lookup.

#### Scenario: Claude Code project
- **WHEN** Claude Code starts the server in a project folder
- **THEN** neither tool SHALL appear in `tools/list`

#### Scenario: Desktop Chat with the server installed directly
- **WHEN** Claude Desktop starts the server in the home folder with no roots
- **THEN** both tools SHALL appear in `tools/list`

### Requirement: Artifact Publishing From a Managed Workspace
When `publish_open_design_artifact` runs with `provider: "claude-artifact"` in a managed workspace, the instructions SHALL carry the standalone page's content as text for the agent to publish with its Artifact tool, instead of a file path, when the page is at most 2 MiB; above that they SHALL say the page is too large to publish from this chat and give the file's absolute path. In any other workspace the provider SHALL behave as before.

#### Scenario: Small poster
- **WHEN** a 300 KB poster is published as a Claude artifact from a managed workspace
- **THEN** the result SHALL carry the page's content and SHALL NOT ask the agent to publish a file path

#### Scenario: Normal project unchanged
- **WHEN** the same call runs in a Claude Code project
- **THEN** the instructions SHALL still ask the agent to publish the file by its path

### Requirement: Managed Workspace Guidance
The `open-design` overview skill for the Claude plugin and its generated copies SHALL tell the agent that in Claude Desktop Chat with no folder, when `use_open_design_managed_workspace` is available, it calls that tool first, tells the user the folder's absolute path, writes design files with `write_open_design_file`, and shows designs with `show_open_design_artifact` instead of a per-round Claude artifact preview.

#### Scenario: Copies stay in sync
- **WHEN** the skills are generated or checked for drift
- **THEN** every copy of the overview skill SHALL name `use_open_design_managed_workspace` and `write_open_design_file`

### Requirement: No-Server Fallback Guidance
The `open-design` overview skill and its generated copies SHALL tell the agent that when it has no Open Design tools at all, it says what's missing (connect a folder, or install the Open Design desktop extension) and, only if the user wants to go ahead, makes one self-contained page and publishes it with its own Artifact tool.

#### Scenario: Web chat with only the plugin's skills
- **WHEN** a claude.ai web chat loads the skill and no Open Design tools are present
- **THEN** the skill SHALL direct the agent to explain what's missing before making anything

### Requirement: No Plugin Settings in the Server Registration
The Claude Code plugin's `.mcp.json` SHALL NOT refer to plugin settings (`${user_config.*}`), because Claude Desktop does not start a plugin server whose registration does. The plugin's lint step SHALL fail when it does.

#### Scenario: Plugin server starts in Claude Desktop
- **WHEN** the plugin is installed in Claude Desktop and a Chat with a connected folder starts
- **THEN** the `open-design` server SHALL NOT be reported as `not_started` with reason `user_config_unsupported`

#### Scenario: Regression caught
- **WHEN** someone adds `"${user_config.figma_token}"` to `.mcp.json`
- **THEN** the plugin lint SHALL fail and name the offending reference

### Requirement: First-Run Welcome Without Tools
When the overview skill runs in Claude Desktop Chat or claude.ai and none of the Open Design tools are available, it SHALL tell the agent to reply, before making anything, with one plain sentence on what's missing, two numbered setup options, and the question "What's it for?". If the user wants to go ahead without setting up, the agent SHALL keep the single self-contained Claude artifact fallback.

#### Scenario: Plain Chat with only the plugin
- **WHEN** a user in Desktop Chat with no folder and no extension asks "help me make something for my café"
- **THEN** the agent's reply SHALL say Open Design can't save or check designs in this chat yet, give both options as numbered steps, and ask what the design is for

#### Scenario: User goes ahead anyway
- **WHEN** the user answers "just make it here"
- **THEN** the agent SHALL make one self-contained page and publish it as a Claude artifact

### Requirement: Setup Options Name the Clicks
The two setup options in the welcome SHALL name the actual steps: connect a folder through the chat's **+** menu, or download the desktop extension from the releases page, double-click it and start a new chat. They SHALL NOT name file extensions, package names, commands or tool names.

#### Scenario: No technical names
- **WHEN** the agent gives the setup options
- **THEN** the reply SHALL NOT contain `.mcpb`, `npx`, `npm` or any `*_open_design_*` tool name

### Requirement: Say Where Designs Are Saved
In Claude Desktop, after the agent first sets the workspace in a session (`set_open_design_workspace` or `use_open_design_managed_workspace`), the overview skill SHALL tell it to say once, in one sentence, where the user's designs will be saved and that they can open that folder at any time. It SHALL NOT repeat this for later designs in the same session.

#### Scenario: Managed workspace
- **WHEN** the agent calls `use_open_design_managed_workspace` for "Seed swap flyer"
- **THEN** its next reply SHALL name the folder's absolute path once

#### Scenario: Second design in the same chat
- **WHEN** the user asks for another design later in the same session
- **THEN** the agent SHALL NOT repeat where designs are saved

### Requirement: Relayable Home-Folder Guard
When a tool refuses because the server would work in the user's home folder, its message SHALL begin with a sentence the agent can pass to the user unchanged ("I need a folder to save your designs in."), followed by the agent-facing instructions naming `set_open_design_workspace` and, when listed, `use_open_design_managed_workspace`.

#### Scenario: Guard text
- **WHEN** the server runs in the home folder with nothing set and the agent calls `prepare_open_design_brief`
- **THEN** the refusal SHALL begin with "I need a folder to save your designs in." and SHALL still name the workspace tools

### Requirement: Plugin Server Launcher
The Claude Code plugin SHALL start its MCP server through a launcher script in the plugin (`scripts/open-design-mcp.mjs`) that has no dependencies of its own. The plugin SHALL NOT ship a top-level `bin/` directory, which claude.ai refuses to sync. When the pinned server package is installed in the plugin's `node_modules`, the launcher SHALL run it with the current Node. Otherwise it SHALL run `npx -y @feimacode/open-design-agent-kit-mcp@<pin>`, where `<pin>` is the version the plugin's `package.json` depends on. It SHALL pass stdio through, exit with the server's exit code, forward SIGINT and SIGTERM, and print an error naming the command when it can't be started.

#### Scenario: Claude Code install
- **WHEN** the plugin is installed by Claude Code, which installs its locked dependencies
- **THEN** the launcher SHALL run the server from `node_modules` and SHALL NOT call npx

#### Scenario: Claude Desktop install
- **WHEN** the plugin is installed in Claude Desktop, which installs no plugin dependencies
- **THEN** the launcher SHALL run the same pinned version through npx, and the server's tools SHALL appear in the chat

#### Scenario: Node missing
- **WHEN** the fallback command can't be started
- **THEN** the launcher SHALL exit non-zero with a message saying Node.js 18 or later must be on PATH

### Requirement: Shared Voice Block in Prompts and the Overview Skill
The extension SHALL keep one voice block (`packages/content/local/voice.md`) with rules and a glossary for anything the agent says to the user. Every local prompt and the overview skill SHALL include it through a `{{voice}}` placeholder that the generators replace with the block's text, identically on every host. The content sync check SHALL fail, naming the file, when a local prompt or the overview skill's source lacks the placeholder.

#### Scenario: New prompt without the block
- **WHEN** a contributor adds `packages/content/local/prompts/menu.md` without `{{voice}}`
- **THEN** the content sync check SHALL fail naming `menu.md`

#### Scenario: Same text on every host
- **WHEN** the prompts are generated for Claude Code, Codex and VS Code
- **THEN** the voice block SHALL read the same in each generated copy

### Requirement: Plain Words in Replies
The voice block SHALL tell the agent to use the user's own terms when they use technical ones and plain terms otherwise, and never to put tool names, kit ids, internal file names, or the words "register", "manifest", "sidecar", "entry" or "surface" in a reply unless the user used them. It SHALL include a glossary mapping kit terms (artifact, design system, surface, workspace, bleed, trim size, preflight findings, export, inline preview) to plain ones.

#### Scenario: Non-technical user in Desktop Chat
- **WHEN** a user who has used no technical terms asks for a flyer and the agent saves, checks and exports it
- **THEN** the agent's replies SHALL say "your design" and "your style" rather than "artifact" and "design system", and SHALL contain no tool name or `.open-design` path

#### Scenario: Developer in Claude Code
- **WHEN** the user writes "register the artifact and export a PNG"
- **THEN** the agent MAY use "artifact" and "register" in its reply and SHALL give the PNG's path

### Requirement: Explain Once and Point to the Next Step
The voice block SHALL tell the agent to explain a print term such as bleed in one short clause the first time it comes up, to describe where a file is the way the user would find it (a raw path only where the host makes paths clickable or the user asks), and to end each reply that completes a step with one line on what the user can do next, offering at most two options.

#### Scenario: First print export
- **WHEN** the agent exports a flyer as a print PDF for a non-technical user
- **THEN** its reply SHALL explain the print edge once, say where the PDF is in the user's folder, and end with one next step

#### Scenario: Second print export
- **WHEN** the agent exports another print PDF in the same conversation
- **THEN** it SHALL NOT explain the print edge again

### Requirement: Visible Designs Folder in Claude Desktop
When the workspace is set by `set_open_design_workspace` or `use_open_design_managed_workspace`, the server SHALL use the visible layout: designs, manifests and exports go in `Open Design/` in a connected folder (or in the workspace root itself in a managed workspace), while state stays in `.open-design/`.

#### Scenario: New connected folder
- **WHEN** the agent calls `set_open_design_workspace` on a folder with no `.open-design/` and then makes a poster named "Seed swap flyer"
- **THEN** the entry SHALL be written under `Open Design/seed-swap-flyer/` and `config.json` SHALL be under `.open-design/`

### Requirement: Classic Layout Takes Precedence
The server SHALL keep the classic layout, even when a Desktop workspace tool set the workspace, when `OPEN_DESIGN_OUTPUT_DIR` is set (that directory is then the designs folder) or when the workspace's `.open-design/` already holds a registered artifact.

#### Scenario: Folder with existing designs
- **WHEN** the folder's `.open-design/` already holds a `*.artifact.json`
- **THEN** new designs SHALL also go under `.open-design/`

#### Scenario: Explicit override
- **WHEN** `OPEN_DESIGN_OUTPUT_DIR` is `designs`
- **THEN** designs SHALL go under `designs/` regardless of how the workspace was set

### Requirement: One Managed Folder With a Subfolder per Design
In a chat with no folder, `use_open_design_managed_workspace` SHALL make the managed root the workspace: `OPEN_DESIGN_MANAGED_ROOT`, else `OPEN_DESIGN_DEFAULT_WORKSPACE` when it names an existing folder, else `Open Design` in the user's Documents folder when that exists, else `Open Design` in the home folder. It SHALL put each design in its own subfolder named by the slug of its name. Its result SHALL give that subfolder's absolute path.

#### Scenario: First design with no folder
- **WHEN** the agent calls `use_open_design_managed_workspace` with `name: "Seed swap flyer"`
- **THEN** the design SHALL be written as `~/Documents/Open Design/seed-swap-flyer/seed-swap-flyer.html` and the result SHALL give `~/Documents/Open Design/seed-swap-flyer/` as an absolute path

### Requirement: Legacy Managed Folders Reopen in Place
A per-design folder created by an earlier release, under the managed root or under the old default `~/Open Design/`, whose `.open-design/` holds registered artifacts, SHALL be reopened where it is, as its own workspace in the classic layout.

#### Scenario: Legacy managed folder
- **WHEN** `~/Open Design/coffee-poster/.open-design/coffee-poster/coffee-poster.html.artifact.json` exists and the agent asks for "Coffee poster"
- **THEN** the server SHALL reopen `~/Open Design/coffee-poster/` with its existing layout
