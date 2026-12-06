## ADDED Requirements

### Requirement: Board Files In And Out

`import_feima_design_board` SHALL read Excalidraw (`.excalidraw`) and tldraw (`.tldr`) files and Mermaid flowcharts and mind maps into a kit board. `export_feima_design_board` SHALL write a kit board as an Excalidraw or tldraw file. Both SHALL work in the local server and, through upload, in the hosted gateway.

#### Scenario: Excalidraw file in
- **WHEN** the person gives an `.excalidraw` file with rectangles, text and arrows
- **THEN** a kit board is created with shapes, text and arrows joined to the same elements, and the reply lists anything not carried over

#### Scenario: Open a kit board in tldraw
- **WHEN** the person asks to export a board for tldraw
- **THEN** a `.tldr` file is written whose sections are frames and whose notes and arrows keep their places and links

### Requirement: Connector Boards Through The Agent

For Miro, Claude Whiteboards and FigJam, `export_feima_design_board` SHALL return the board in that service's own shape for the agent to send with its host's tools, and `import_feima_design_board` SHALL accept what the agent read with those tools. The kit SHALL NOT hold credentials for these services or call them itself. When the needed connector is not connected, the skill SHALL say which one and offer the file route.

#### Scenario: Send to Miro from ChatGPT
- **WHEN** a person in ChatGPT with the Miro plugin asks to send a board to Miro
- **THEN** the agent gets canvas SVG from `export_feima_design_board` and creates the board with Miro's canvas tool

#### Scenario: No Miro connector
- **WHEN** the person asks to send a board to Miro and the host has no Miro connector
- **THEN** the agent says the Miro connector is needed and offers an Excalidraw or tldraw file instead

### Requirement: Mapping Without Silent Loss

Every import and export SHALL map notes, shapes, sections or frames, arrows with labels, tables, images, sketches and link cards to the nearest element of the target, and SHALL return a list of elements that changed shape or were not carried over, with the reason.

#### Scenario: Kanban from Miro
- **WHEN** a Miro board with a kanban is imported
- **THEN** each column becomes a section of notes, and the reply says the kanban became sections

### Requirement: Origin And Round Trips

An imported board SHALL record `metadata.origin` with the service, board URL and time, and each element SHALL keep its source id. A re-import SHALL update matching elements in place. An export back to the same board SHALL send only elements changed since the import, using the target's update path where one exists.

#### Scenario: Re-import after edits in Miro
- **WHEN** a board imported from Miro is imported again after two notes were edited there
- **THEN** the same two kit elements are updated and no duplicates are created
