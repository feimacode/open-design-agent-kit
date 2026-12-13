## ADDED Requirements

### Requirement: Install Check

`install chatgpt --check` SHALL write nothing, SHALL report each check item as passed, failed or unknown with a one-line fix for every failure, and SHALL exit with status 1 when any item failed and 0 otherwise.

#### Scenario: Items covered
- **WHEN** the check runs
- **THEN** it SHALL report the plugin folder and its version against the CLI's, the marketplace entry, the Node named in the plugin's MCP config (present and 18 or later), a server start, pre-rename leftovers, account-uploaded copies under `~/.codex/plugins/cache/`, a WSL and Windows mismatch, and the Codex version from ChatGPT's logs

#### Scenario: Node moved after install
- **WHEN** the Node path pinned in the plugin's MCP config no longer exists
- **THEN** the check SHALL fail that item, say the server can't start, and give the command to install again from a terminal where `node --version` is 18 or later

#### Scenario: Account-uploaded copy
- **WHEN** a folder under `~/.codex/plugins/cache/` holds a `feima-design` plugin without a server
- **THEN** the check SHALL name the folder and tell the person to remove the uploaded plugin from ChatGPT's Plugins page, and SHALL NOT change the folder

#### Scenario: Installed in WSL, ChatGPT on Windows
- **WHEN** the check runs under WSL and a Windows user folder has a `.codex` folder
- **THEN** it SHALL warn that ChatGPT on Windows won't see this install and give the Windows command

#### Scenario: Logs can't be read
- **WHEN** `sqlite3` isn't available
- **THEN** the Codex version item SHALL be unknown, and the exit status SHALL not depend on it

### Requirement: Server Start Check

The install check and the end of `install chatgpt` SHALL start the server from the installed MCP config the way ChatGPT desktop does (plugin folder substituted, home folder as working directory, a PATH without `node`) and SHALL complete an MCP `initialize` and `tools/list` within 20 seconds. `install chatgpt` SHALL NOT report success when this fails; it SHALL print the failing item and its fix and exit with status 1, leaving the installed files in place.

#### Scenario: Server starts
- **WHEN** the plugin is installed with a working Node
- **THEN** `tools/list` SHALL include `use_feima_design_managed_workspace` and `register_feima_design_artifact`, and install SHALL report success

#### Scenario: Server fails at install
- **WHEN** the server exits before answering `initialize`
- **THEN** install SHALL print the server's first error line and the fix, and exit with status 1

### Requirement: Bundled Codex Release Gate

The release and dev-build workflows SHALL, for every Codex version listed in `packages/chatgpt-plugin/codex-versions.json`, install that Codex CLI and check that it finds the ChatGPT zip's server and the marketplace plugin's server and that each starts. A failure for any listed version SHALL stop the release.

#### Scenario: Layout not read by an older Codex
- **WHEN** a listed Codex version doesn't find the zip's MCP server
- **THEN** the build SHALL fail and name the version and the plugin

### Requirement: Missing Tools Advice

When the overview skill tells the person that the Feima Design tools aren't connected in ChatGPT desktop, it SHALL give the `install chatgpt --check` command to run in a terminal.

#### Scenario: Tools missing
- **WHEN** a ChatGPT desktop thread has the Feima Design skills but none of its tools
- **THEN** the reply SHALL say the tools aren't connected, SHALL NOT imitate them, and SHALL give the check command
