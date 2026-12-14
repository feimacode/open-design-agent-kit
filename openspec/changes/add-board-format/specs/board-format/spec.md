## ADDED Requirements

### Requirement: Board Artifact

A board SHALL be an artifact whose folder holds `board.json`, a generated `index.html` and its assets, registered with `metadata.surface: "board"`. `board.json` SHALL hold `formatVersion`, `title`, `version`, `pages` and `elements`. `index.html` SHALL be regenerated from `board.json` after every successful op batch. A board SHALL appear in the library index, previews, checks, exports and publishing like any other artifact.

#### Scenario: New board
- **WHEN** the agent calls `create_feima_design_board` with title "Onboarding ideas"
- **THEN** a board folder is created in the library with `board.json` at version 1, a rendered `index.html` and a manifest with `metadata.surface: "board"`

#### Scenario: Hand edit to the render
- **WHEN** `index.html` was edited by hand and an op batch is applied
- **THEN** `index.html` is regenerated from `board.json` and the reply warns that the hand edit was replaced

### Requirement: Board Elements

The format SHALL support the element types `note`, `shape`, `text`, `section`, `arrow`, `table`, `image`, `sketch`, `drawing`, `embed`, `link` and `vote`, each with an `id`, `type`, `rev`, `page` and its own fields. Element ids SHALL be short generated ids, never words from the content. Unknown fields SHALL be kept on read and write.

#### Scenario: Unknown field kept
- **WHEN** a board written by a newer kit has a field this kit does not know and an op changes another field of that element
- **THEN** the unknown field is still in `board.json` after the op

### Requirement: Arrows, Links And Embeds

An `arrow` SHALL join two element ids or an element and a point. A `link` SHALL point at a kit design by its manifest id and show its title and thumbnail. An `embed` SHALL run sandboxed with no network.

#### Scenario: Arrow to a missing element
- **WHEN** an op adds an arrow whose `to` names an element that does not exist
- **THEN** the batch is refused and the reply names the missing id

#### Scenario: Link card to a design
- **WHEN** an op adds a `link` to a design id in the same library
- **THEN** the render shows the design's title and latest check screenshot as the card's thumbnail, and opening it in the preview opens that design

### Requirement: Ops With Revisions

`update_feima_design_board` SHALL apply a batch of ops (`add`, `update`, `move`, `remove`, `order`, `group`, `layout`) all or nothing. Each op that changes an existing element SHALL carry the `rev` it read. If any `rev` is stale, the batch SHALL be refused and the reply SHALL include the current state of the stale elements.

#### Scenario: Person moved a note while the agent was working
- **WHEN** the agent sends an update to note `e7` with `rev` 2 and the person has since moved `e7` (now `rev` 3)
- **THEN** the batch is refused, the reply holds `e7` at `rev` 3, and nothing else in the batch is applied

#### Scenario: Removing an element removes its arrows
- **WHEN** an op removes `e4` and two arrows join `e4`
- **THEN** both arrows are removed in the same batch and listed in the reply

### Requirement: Board Version And Change Log

A successful op batch SHALL raise the board's `version` by one and each changed element's `rev`, and SHALL record the batch in a change log with who made it (the agent or a person's name) and when.

#### Scenario: Version after a batch
- **WHEN** a batch adding two notes is applied to a board at version 4
- **THEN** the board is at version 5 and the change log's last entry lists the two notes and who added them

### Requirement: Claims

An op batch MAY start with a `claim` naming a region or element ids, and MAY end with `release`. An active claim SHALL be returned in board context and drawn by the canvas as a labelled frame. A claim SHALL NOT block other writers. A claim SHALL expire two minutes after its last write.

#### Scenario: Claim shown to the person
- **WHEN** the agent claims a 1200 by 600 region and writes notes into it
- **THEN** a canvas showing the board draws a frame labelled with the agent's name around that region until the agent releases it or it expires

### Requirement: Layout Help

Ops SHALL accept relative placement (`near` an element with `side` and `gap`) and group layouts (`row`, `grid`, `flow`, `tree`, `timeline`) instead of coordinates. A `note` or `shape` without a size SHALL be sized to fit its words. Arrows SHALL be routed around other elements on the same page. Explicit coordinates SHALL take precedence over layout. When placement needs room, neighbours in the same section SHALL be shifted, keeping their gaps.

#### Scenario: Notes laid out as a grid
- **WHEN** an op adds nine notes to a section with `layout: { kind: "grid", columns: 3 }` and no coordinates
- **THEN** the notes are placed in three rows of three with equal gaps inside the section, and the section grows to hold them

#### Scenario: Placing beside a busy element
- **WHEN** an op places a note `near` `e3` on its right and another element already sits there
- **THEN** the elements to the right are shifted along by the new note's width plus the gap, and none overlap

### Requirement: Board Context

`get_feima_design_board` SHALL return an outline by default: title, summary, pages, sections with their element ids and first words, arrows as pairs, vote counts per element, open questions with any answers, comments, active claims, and the change log since `sinceVersion` when given. With `detail: "full"` or a list of ids it SHALL return full elements. When a canvas has reported the person's selection and viewport, they SHALL be included.

#### Scenario: What changed since the agent last looked
- **WHEN** the agent last read version 12 and a person then added three notes and voted on two
- **THEN** a read with `sinceVersion: 12` lists the three added notes and the two votes, with the person's name

### Requirement: Board Checks

`check_feima_design_artifact` on a board SHALL report overlapping elements, words cut off in their box, arrows that cross other elements or end on nothing, elements outside every section on a board that uses sections, more than four colour meanings with no key, and words too small to read when the board is fitted to a 1440 by 900 screen. Each finding SHALL name the element ids and suggest an op that fixes it.

#### Scenario: Cut-off words
- **WHEN** a note's words need more height than its box
- **THEN** the check reports the note's id and suggests an update that sizes it to fit

### Requirement: Board Exports

Export SHALL produce PNG, PDF and SVG of a page, a section or the whole board, and a Markdown outline that lists sections, notes in reading order, arrows as "A → B", open questions with answers, and vote counts.

#### Scenario: Board as a brief
- **WHEN** the agent exports a sectioned board as Markdown
- **THEN** each section is a heading, its notes are list items in reading order (top to bottom, left to right), and arrows between sections are listed under "Flow"
