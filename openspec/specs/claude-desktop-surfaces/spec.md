# claude-desktop-surfaces Specification

## Purpose

TBD - created by archiving change add-claude-desktop-guide. Update Purpose after archive.

## Requirements

### Requirement: Supported Claude Desktop Surfaces
The kit SHALL support Claude Desktop's Code tab and Chat with a connected folder through the same Claude Code plugin. In Chat with a folder the MCP server runs on the user's machine and the agent sets the workspace with `set_open_design_workspace`. Chat without a folder SHALL be supported when the server is installed through the desktop extension (or `claude_desktop_config.json`): designs are written through the server's file tool into a folder per design under the Documents folder. With the plugin alone, the documentation SHALL say that Claude can only make a single page as a Claude artifact there, and how to install the extension or connect a folder.

#### Scenario: Chat with a folder
- **WHEN** the plugin is installed in Desktop and the person asks for a poster in a Chat with a connected folder
- **THEN** the skills SHALL load, the server SHALL start, and the design SHALL be written in that folder

#### Scenario: Chat without a folder
- **WHEN** the person asks for a design in a Chat with no folder and the desktop extension is installed
- **THEN** the design SHALL be saved in its own folder under `~/Documents/Open Design/`, and the reply SHALL name that folder once

#### Scenario: Chat without a folder, plugin only
- **WHEN** the person asks for a design in a Chat with no folder and only the plugin is installed
- **THEN** the documentation SHALL say Claude can make a single page as a Claude artifact, and how to install the extension or connect a folder to get files

### Requirement: Code Tab Path Hand-Off
After registering or updating a design, and after building an exploration's comparison page or contact sheet, the Claude skills SHALL give each file's workspace-relative path on its own line, so a click in the Code tab opens it in the Browser pane.

#### Scenario: Poster registered in the Code tab
- **WHEN** the agent registers `.open-design/coffee-poster/coffee-poster.html`
- **THEN** its reply SHALL contain that path on its own line
