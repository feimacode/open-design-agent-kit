## ADDED Requirements

### Requirement: Tool Names Carry the Feima Design Brand

Every tool the kit offers, over MCP, from the hosted gateway and in VS Code, SHALL be named with `feima_design` where it was named with `open_design` (for example `prepare_feima_design_brief`). No tool list SHALL contain a name with `open_design`.

#### Scenario: Listing tools
- **WHEN** a client lists the MCP server's tools
- **THEN** every kit tool name SHALL contain `feima_design` and none SHALL contain `open_design`

### Requirement: Old Tool Names Still Answer for One Release

For one release after the rename, the MCP server and the hosted gateway SHALL accept a call to a tool by its old `*_open_design*` name and SHALL run the tool with the matching `*_feima_design*` name, with the same arguments and limits. Old names SHALL NOT be listed.

#### Scenario: A skill from before the rename calls an old name
- **WHEN** a client calls `list_open_design_design_systems`
- **THEN** the server SHALL return the result of `list_feima_design_design_systems`, not an unknown-tool error
