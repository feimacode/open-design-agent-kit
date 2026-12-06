## ADDED Requirements

### Requirement: Board Skill And Routing

The kit SHALL ship a `feima-design-board` skill in every plugin and in VS Code. In hosts with no whiteboard of their own, asks for a whiteboard, brainstorm, retro, mind map, journey map, user flow, sitemap, affinity map, kickoff board or mood board SHALL route to it without opening questions. In Claude, the skill SHALL be used when the ask names Feima Design or leads into design work, and SHALL say in one line which board it used.

#### Scenario: Brainstorm in ChatGPT
- **WHEN** a person in ChatGPT with the kit asks "brainstorm onboarding ideas for a budgeting app on a whiteboard"
- **THEN** the agent creates a kit board, fills it with clustered ideas and shows it in the inline view

#### Scenario: Flow toward screens in Claude
- **WHEN** a person in Claude asks the kit for "a user flow for sign-up that we'll turn into screens"
- **THEN** the agent uses a kit board and says so in one line

### Requirement: Board Etiquette

The skill SHALL claim a region before writing, read the board before changing a board it did not make, write only what changes, keep the person's grouping, words and colours unless the ask concerns them, move neighbours rather than overlap, and put what it had to guess on the board as open questions with its guess shown as a placeholder answer.

#### Scenario: Extending a person's board
- **WHEN** the person asks to add ideas to a section they made
- **THEN** the agent adds notes inside that section with the same colour and size, shifts neighbours to make room, and leaves the existing notes unchanged

### Requirement: Board Recipes

The skill SHALL offer recipes for brainstorm and affinity map, retro, user flow, journey map, sitemap and mind map, decision board, plan, wireframe board and mood board. A recipe SHALL name the sections and layout ops and SHALL be filled only with the person's content, never with placeholder text.

#### Scenario: Plan as a timeline
- **WHEN** the person asks for a launch plan with dates
- **THEN** the board uses a timeline layout where distance is time, milestones sit along the top with their dates, and dependencies are arrows

#### Scenario: Mood board from a design system
- **WHEN** the person asks for a mood board using the active design system
- **THEN** the board shows the system's colour swatches, type specimens and any images grouped by feeling

### Requirement: Board Actions

The skill SHALL support regroup by theme, summarise under the title, find gaps between steps, draft action items, count votes, tidy, and turn a section into another form. Tidy SHALL fix the board check's findings with the fewest moves, keeping elements near where they were.

#### Scenario: Tidy
- **WHEN** the person asks to tidy a board with four overlap findings and two cut-off notes
- **THEN** the agent fixes all six findings, moves no element further than needed, and a new check reports none of them

### Requirement: Board To Design

The skill SHALL turn a wireframe board's sketches into app screens with the active design system, keeping the arrows as the screen flow; SHALL turn a board's Markdown outline into a deck through deck-from-source; and SHALL accept any board as a brief. A design made from a board SHALL record `metadata.board` with the board id and source element ids, and SHALL get a `link` card on the board beside its source.

#### Scenario: Wireframes into screens
- **WHEN** a board has four sketches joined by arrows and the person says "make these into screens"
- **THEN** four app screens are made in the active design system, linked as a flow in the order of the arrows, and four link cards appear beside the sketches

#### Scenario: Source changed
- **WHEN** a sketch a screen was made from changes on the board
- **THEN** reading that screen's artifact reports that its board source changed since it was made

### Requirement: Design To Board

The skill SHALL place an exploration's directions or a showcase's designs on a board as link cards with thumbnails, one section each, with an open question and dot votes. Reading the board back SHALL turn votes into a direction pick and board comments into the design's comments.

#### Scenario: Team picks a direction
- **WHEN** three directions are on a board and five people vote, four for direction B
- **THEN** reading the board reports direction B as picked with four votes, and the exploration records the pick
