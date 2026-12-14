## ADDED Requirements

### Requirement: Download Links For Hosted Files
On the hosted server, every tool that writes files for the user (`export_feima_design_artifact`, `export_feima_design_board`) SHALL end its reply with a signed HTTPS download link for each new or changed file of a downloadable type and for every new or changed file in an `exports/` folder, written as a Markdown link named by the file's name. A folder export (`site`, `claude-design`, `claude-slides`) SHALL be handed out as one zip of the folder instead of a link per file. The reply SHALL tell the agent to give the user the links and never a file or folder path, and SHALL contain no server path.

#### Scenario: Image export
- **WHEN** a hosted user exports a poster as PNG
- **THEN** the reply SHALL end with `- [<name>.png](https://…)` and fetching that link SHALL return the PNG as an attachment

#### Scenario: Site export
- **WHEN** a hosted user exports a design with format `site`
- **THEN** the reply SHALL give one link, to `site.zip`, holding every file of the site folder

#### Scenario: Board to Excalidraw
- **WHEN** a hosted user exports a board to Excalidraw
- **THEN** the reply SHALL give a download link to the `.excalidraw` file

### Requirement: Hosted Replies Name No Hidden Tools
On the hosted server, `show_feima_design_artifact` on a host that doesn't render MCP Apps SHALL point the agent to the viewer link in its reply, not to a browser preview tool, and no reply SHALL carry the cloud-sandbox note.

#### Scenario: ChatGPT without inline preview
- **WHEN** a host without MCP Apps shows a design on the hosted server
- **THEN** the reply SHALL include the viewer link and SHALL NOT name `open_feima_design_preview`
