## ADDED Requirements

### Requirement: Picking Board Elements For Comments

In Comment mode on a board, the preview SHALL pick board elements, never the canvas's own controls or layers. The element under the pointer SHALL be resolved by the canvas: the topmost note, shape, text, table, image, link card or arrow (by its stroke), or a section when none of its children is under the pointer. The toolbar, Ask box, panels, overlay and toasts SHALL NOT be pickable. This SHALL hold in the browser preview, the MCP App view and the VS Code preview.

#### Scenario: Commenting on a note
- **WHEN** the person turns on Comment mode and clicks a sticky note inside a section
- **THEN** the note is outlined and the comment composer opens for it, not for the section or the canvas

#### Scenario: Toolbar is not a target
- **WHEN** the person hovers or clicks the board toolbar in Comment mode
- **THEN** nothing is highlighted and no composer opens

#### Scenario: Arrow
- **WHEN** the person clicks on an arrow's line
- **THEN** the arrow is picked

### Requirement: Moving Around While Commenting

In Comment mode the person SHALL be able to pan by dragging empty canvas and to zoom with the wheel, pinch, fit and 100%. The board's edit tools and the Ask box SHALL be hidden while Comment mode is on.

#### Scenario: Comment on an element off screen
- **WHEN** the element the person wants is off screen in Comment mode
- **THEN** they drag the canvas to it and click it, and Comment mode stays on

### Requirement: Board Anchors On Comments

A comment made on a board SHALL store a board anchor: the element's id, type, page and the start of its text, or a page and point in board coordinates when made on empty canvas. Pins SHALL be placed from the anchor and follow pan and zoom. A comment whose element no longer exists SHALL show as detached. Ask from the board SHALL save the same kind of comment.

#### Scenario: Pin follows zoom
- **WHEN** the person zooms out after commenting on a note
- **THEN** the pin stays on the note

#### Scenario: Element removed
- **WHEN** the agent deletes the note a comment was on
- **THEN** the comment shows as detached in the Comments list

### Requirement: Board Comment Panel And Agent Instructions

On a board the comment panel SHALL NOT offer the design style verbs. Send to agent for a board SHALL tell the agent to read the board, apply each comment with board ops using the element ids on the comments, never edit the rendered HTML, and resolve the comments through `update_feima_design_board` (`resolvedCommentIds`). `get_feima_design_artifact` on a board SHALL say that it is a board and list its comments with their anchors.

#### Scenario: Sending comments on a board
- **WHEN** the person presses Send to agent with two open comments on a board
- **THEN** the message names `update_feima_design_board` and the two element ids, and says not to edit index.html
