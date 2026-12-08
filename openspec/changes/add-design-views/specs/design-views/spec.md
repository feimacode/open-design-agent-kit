## ADDED Requirements

### Requirement: Views Never Change The Design

A view SHALL only decorate how a design is shown. Showing a view SHALL NOT write to the design's files or inject styles into its document, and the design's print, upload and code exports SHALL be the same with any view selected.

#### Scenario: Guides on, export unchanged
- **WHEN** the person turns on print guides for an A3 poster and exports a print PDF
- **THEN** the PDF is identical to one exported with guides off

### Requirement: One Layer Registry

Frames, overlays and scenes SHALL come from one registry shared by the browser preview, the MCP App, VS Code and export capture. Each layer SHALL declare the designs it applies to from the design's manifest facts (kind, canvas format, source skill, device). Device shells SHALL be a frame in this registry.

#### Scenario: Same frame everywhere
- **WHEN** a deck is opened in the browser preview, in Claude Desktop's inline preview and in VS Code
- **THEN** each shows the same slide frame

### Requirement: Default Frame Per Kind

Each design SHALL open in its kind's default view: a paper sheet for print formats, a slide for decks, a neutral feed card for social formats, an inbox for email, the device shell for device screens, and the plain page otherwise. The person SHALL be able to switch to any view that applies, and the choice SHALL be remembered per kind.

#### Scenario: Poster on paper
- **WHEN** the person opens an A3 poster whose background is the same grey as the stage
- **THEN** it shows as a sheet with a visible edge and shadow, sized to its trim

#### Scenario: Neutral feed card
- **WHEN** the person opens an Instagram portrait post
- **THEN** it shows inside a greyscale card with placeholder name and handle, and no platform's name or logo

### Requirement: Comments In Framed Views

Hover boxes, selection boxes and comment pins SHALL land on their elements in frame and overlay views at any zoom. Comment mode SHALL be off in scene views, with a note saying why.

#### Scenario: Pin on a framed slide
- **WHEN** the person comments on a headline in a deck shown in the slide frame at 75% zoom
- **THEN** the pin sits on the headline

### Requirement: Print Guides

Print formats SHALL offer a guides overlay showing the trim line, the bleed edge, the safe area and any fold lines, taken from the canvas format table.

#### Scenario: Tri-fold menu
- **WHEN** guides are on for a tri-fold menu
- **THEN** the two fold lines and each panel's safe area are drawn

### Requirement: Mockup Scenes

The kit SHALL offer mockup views that place the live design on a surface in a bundled CC0 photo or a photo the person provides, updating as the design changes. Every bundled photo SHALL record its licence and source.

#### Scenario: Poster on a wall
- **WHEN** the person picks the "poster on a wall" mockup for an A2 poster
- **THEN** the poster appears on the wall in perspective and changes when the design is edited

### Requirement: View Exports

`export_feima_design_artifact` SHALL accept a `view` and write a presentation image of the design in that view beside the design, recorded in the manifest. Presets for print houses, shops and platforms SHALL refuse a view.

#### Scenario: Mockup image for a portfolio
- **WHEN** the agent exports a poster with `view: "mockup:poster-wall"`
- **THEN** a PNG of the mockup is written and listed in the manifest's exports with its view

#### Scenario: Print export refuses a view
- **WHEN** the agent exports with a print-house preset and a view
- **THEN** the export fails with a message that views are for presentation images only
