## ADDED Requirements

### Requirement: Visible Selection

A selected board element SHALL show its selection outline whether or not it has keyboard focus. The in-place text editor SHALL cover the element's on-screen box with its text at the element's size times the zoom.

#### Scenario: Click a note
- **WHEN** the person clicks a note
- **THEN** the note shows the selection outline, the resize handle and the link dot

#### Scenario: Edit at 50%
- **WHEN** the person double-clicks a note at 50% zoom
- **THEN** the editor sits exactly over the note with the note's fill and text size

### Requirement: Toolbar At Any Width

The board toolbar SHALL fit its surface without sideways scrolling. Colours SHALL be one button with a popover. Below 760 px wide, the less used tools SHALL move into a More menu.

#### Scenario: MCP App inline view
- **WHEN** a board shows in a 700 px wide inline view
- **THEN** Note, Undo, zoom, List and More are visible and every tool can be reached

### Requirement: Board Chrome In The Shell

For a board, the browser preview shell SHALL NOT show the size picker, and SHALL show one help button that lists the board shortcuts. The history route SHALL answer for a board (and any design with no saved versions) with its versions, or an empty list, never with 404.

#### Scenario: Opening a board
- **WHEN** the person opens a board in the browser preview
- **THEN** no size picker shows and the console has no failed requests
