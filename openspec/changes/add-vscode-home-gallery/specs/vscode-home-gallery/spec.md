## ADDED Requirements

### Requirement: Open Gallery Command
The VS Code extension SHALL contribute a command `openDesign.openGallery` titled "Open Gallery" in the "Feima Design" category, shown in the command palette and as a button on the title bar of the Gallery view. Running it SHALL open the Gallery panel, or reveal it when it is already open.

#### Scenario: From the Gallery section header
- **WHEN** the person clicks the home button on the Gallery view's header
- **THEN** the Gallery panel SHALL open in an editor tab

#### Scenario: From the command palette
- **WHEN** the person runs "Feima Design: Open Gallery" while the panel is open
- **THEN** the existing panel SHALL be revealed and no second panel SHALL open

### Requirement: Shared Home Page
The Gallery panel SHALL show the shared preview MCP App page on its home view, with the same state the MCP server's `open_feima_design_home` returns (entry `global`), and SHALL answer the page's tool calls from core. Tools the panel does not support SHALL return an error result.

#### Scenario: Browse examples
- **WHEN** the person clicks "Remixable examples" on the panel's home page
- **THEN** the examples picker SHALL show remixable examples with their previews

### Requirement: Chat Drafts
Every message the page sends SHALL open as an unsent draft in VS Code's chat, in a new chat when the page asks for one.

#### Scenario: Starter
- **WHEN** the person clicks the poster starter
- **THEN** a new chat SHALL open with the poster prompt in the input, not yet sent
