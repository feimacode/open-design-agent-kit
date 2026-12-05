## ADDED Requirements

### Requirement: Feima Design Identifiers

The kit's MCP server SHALL be registered under the key `feima-design` in every plugin and in every configuration `init` writes, and SHALL report `feima-design` as its `serverInfo.name`. The marketplace plugins SHALL be named `feima-design` (local server) and `feima-design-hosted` (hosted server), and the Copilot and ChatGPT plugins `feima-design`. The overview skill SHALL be named `feima-design` and every workflow skill `feima-design-<workflow>`, in every generated skill tree and as VS Code prompt files. The Claude Desktop launch configuration SHALL be named `feima-design-preview`. MCP tool names, the `.open-design/` folder, the `Documents/Open Design` folder, npm package names and the VS Code extension id SHALL NOT change.

#### Scenario: Commands use the new names
- **WHEN** a user installs the `feima-design` plugin from the marketplace
- **THEN** its workflow commands SHALL be `/feima-design:feima-design-<workflow>` and its server SHALL appear as `feima-design`

#### Scenario: No old skill names are generated
- **WHEN** the skill trees are regenerated
- **THEN** no generated skill folder or VS Code prompt file SHALL be named `open-design` or `open-design-<workflow>`

### Requirement: Placeholder Under the Old Plugin Names

For one release after the rename, the Claude marketplace SHALL keep entries named `open-design` and `open-design-hosted` that install a placeholder plugin with no MCP server and one skill. That skill SHALL trigger on design requests and on mentions of Open Design, and SHALL tell the user to uninstall the old plugin and install `feima-design` or `feima-design-hosted`. The placeholder's version SHALL be higher than the last version released as `open-design`.

#### Scenario: An existing install updates to the placeholder
- **WHEN** a user with `open-design` 0.4.0 installed updates their plugins
- **THEN** they SHALL get the placeholder, and their next design request SHALL get the switch instructions

### Requirement: ChatGPT Installer Removes the Old Plugin

`install chatgpt` SHALL remove `~/.codex/plugins/open-design` when its `plugin.json` names `open-design`, and the personal marketplace entry named `open-design` whose path is `./.codex/plugins/open-design`, keeping every other plugin and field. `uninstall chatgpt` SHALL remove both the new and the old folder and entry.

#### Scenario: Upgrading from the old name
- **WHEN** `install chatgpt` runs where the `open-design` plugin is installed
- **THEN** only the `feima-design` folder and entry SHALL remain for this kit

### Requirement: Old Job Prompts Still Run

The recurring-design skill SHALL treat "Run the Open Design job <path>" the same as "Run the Feima Design job <path>".

#### Scenario: A job scheduled before the rename
- **WHEN** a scheduler sends "Run the Open Design job .open-design/jobs/weekly.job.md"
- **THEN** the agent SHALL run that job
