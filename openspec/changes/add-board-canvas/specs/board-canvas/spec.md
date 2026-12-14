## ADDED Requirements

### Requirement: Board Canvas In Every Preview

An artifact with `metadata.surface: "board"` SHALL open as an editable canvas in the browser preview, the MCP App view (inline and fullscreen) and the VS Code preview. The canvas SHALL draw the same markup as the board's static render. Where a surface cannot edit (a published read-only copy), it SHALL show the static render with pan and zoom.

#### Scenario: Board in ChatGPT
- **WHEN** the agent shows a board in ChatGPT through the hosted gateway
- **THEN** the inline view shows the board fitted to the view with pan, zoom and a fullscreen button, and the person can edit it

#### Scenario: Board in Codex CLI
- **WHEN** the agent opens a board with `open_feima_design_preview` from Codex CLI
- **THEN** the browser preview shows the editable canvas

### Requirement: Person's Edits

The canvas SHALL let the person select one or many elements, move, resize, edit words in place, add a note, shape, text or section, connect two elements with an arrow, recolour, delete, group into a section, vote, comment, add a page, and undo or redo their own changes. Every edit SHALL be sent as an op batch with the revisions the canvas holds. A refused batch SHALL show the server's state and who changed it.

#### Scenario: Connecting two notes
- **WHEN** the person drags from the edge handle of note `e2` and drops on note `e5`
- **THEN** an arrow from `e2` to `e5` is added through an op batch, routed around other elements

#### Scenario: Conflicting edit
- **WHEN** the person moves a note the agent changed a moment earlier
- **THEN** the move is refused, the note shows the agent's version, and a short note says the agent updated it

#### Scenario: Undo skips what changed since
- **WHEN** the person undoes a recolour of a note that the agent has since edited
- **THEN** that undo step is skipped and the person is told why

### Requirement: Live Board Updates

A canvas SHALL show changes made elsewhere without a reload: from the event stream in the browser and VS Code previews, and by asking for changes since its version every two seconds while visible, and on focus, in the MCP App view. Active claims SHALL be drawn as labelled frames.

#### Scenario: Agent adds notes while the board is open
- **WHEN** the agent claims a region and adds six notes
- **THEN** an open canvas shows the claim frame and the six notes within two seconds, without moving the person's viewport

### Requirement: View Reported To The Agent

The canvas SHALL report the person's selection, viewport, page and the element being edited through `report_feima_design_board_view`, at most twice a second and only on change. `get_feima_design_board` SHALL include a view reported in the last ten minutes. Where the host supports updating model context from an MCP App, the view SHALL also send a one-line summary of the selection.

#### Scenario: "Make these bigger"
- **WHEN** the person selects three notes and writes "make these bigger" in the chat
- **THEN** the agent's board read includes the three selected ids, and the agent changes only those

### Requirement: Ask From The Board

With elements selected, the canvas SHALL offer an "Ask" box. In the MCP App view it SHALL send the request and a summary of the selection to the chat. In the browser and VS Code previews it SHALL save the request as a comment addressed to the agent on the selected elements and offer a one-line prompt to paste.

#### Scenario: Ask in Claude Desktop
- **WHEN** the person selects a section and asks "group these by theme"
- **THEN** a chat message is sent with the request and the section's id and title

### Requirement: Accessible Board

The canvas SHALL offer a list view of sections and elements in reading order, move focus between elements with Tab, edit the focused element with Enter, and label every toolbar control. Keyboard shortcuts SHALL be listed in a help panel.

#### Scenario: Screen reader
- **WHEN** a screen reader user opens a board and switches to the list view
- **THEN** each section is a heading and each note is a list item with its words, colour name and vote count
