## ADDED Requirements

### Requirement: Canvas Export Format

`export_feima_design_artifact` with `format: "claude-design"` SHALL write `exports/claude-design/project/canvas.json` (`v: 3`, boards at the design's size 80 px apart) and one `.dc.html` artboard per page or screen. Each artboard SHALL follow the Design type's skeleton (the `support.js` head line, `<x-dc>` with `<helmet>`, a `data-dc-script` block with `$preview`), keeping the design's own inline styles and putting its style sheets (local files inlined) in `<helmet>`.

#### Scenario: Poster exported
- **WHEN** a 1587×2245 poster is exported as `claude-design`
- **THEN** the index has one board `Main.dc.html` with `w` 1587 and `h` 2245, and the artboard's root is fixed at that size

#### Scenario: Three-screen prototype
- **WHEN** a collection of three linked app screens is exported
- **THEN** three artboards are written in one row, and each screen's link to another becomes `href="<Other>.dc.html"`

#### Scenario: Fluid page
- **WHEN** a landing page is exported
- **THEN** its board has `expand: "fill"` and its root uses no fixed pixel width

### Requirement: Uploads And Fonts

Every picture and local font file the artboards use SHALL be listed in `uploads.json` with the placeholder used in the artboard, for the agent to upload and replace with the returned `/_blob/` URL. Google Fonts SHALL be linked from the artboard's `<helmet>`. Fonts that are neither on Google Fonts nor the person's own files SHALL be replaced by a listed substitute.

#### Scenario: Photo in a poster
- **WHEN** a poster holds `assets/hero.jpg`
- **THEN** `uploads.json` lists it with its placeholder, and no `data:` URI or file path stays in the artboard after the agent's publish steps

### Requirement: Canvas Limits Respected

The export SHALL NOT write outside scripts, CDN links, iframes, objects or embeds into an artboard. Parts that need them SHALL be exported as pictures with an `export-flattened` finding; a design that is mainly interactive SHALL get a reply recommending the `claude-artifact` plain page instead.

#### Scenario: Chart drawn by a library
- **WHEN** a dashboard's chart is drawn by a script from a CDN
- **THEN** the artboard shows the chart as a picture and an `export-flattened` finding names it

### Requirement: Decks To Slides

A deck exported with `format: "claude-slides"` SHALL follow the Slides type's published format. A slide that format can't hold faithfully SHALL be exported as one full-slide picture on its slide, so the deck keeps its order and notes, and the reply SHALL say which.

#### Scenario: Ten-slide deck
- **WHEN** a ten-slide kit deck is exported as `claude-slides`
- **THEN** the output holds ten slides in order, with speaker notes kept where the deck has them

### Requirement: Claude Design Publish Provider

`publish_feima_design_artifact` SHALL offer provider `claude-design` only where the agent has an Artifact tool. It SHALL return steps to create a canvas from the Design type (or update the one in `metadata.shares`), upload the listed files and publish the index and artboards, and SHALL record the canvas URL and version in `metadata.shares`.

#### Scenario: First publish
- **WHEN** a poster is published with `claude-design` for the first time
- **THEN** the steps create a new private canvas, and the canvas URL is recorded in `metadata.shares`

#### Scenario: Host without an Artifact tool
- **WHEN** the agent runs in ChatGPT
- **THEN** `claude-design` is not offered and the reply names the export folder instead

### Requirement: Canvas Edits Kept On Republish

Before updating a canvas, the steps SHALL have the agent read it and compare each artboard with the last published copy, and SHALL NOT overwrite an artboard the person edited without asking.

#### Scenario: Person edited the canvas
- **WHEN** the person retyped a headline on the canvas and the design is republished
- **THEN** the steps name that artboard as edited on the canvas and ask before replacing it

### Requirement: Design System On The Canvas

When the design uses a design system with a Claude Design build, the publish steps SHALL install it on the canvas as the Design type expects (`project/ds/<folder>/tokens.json` and a `designSystems` record).

#### Scenario: Branded poster
- **WHEN** a poster using a saved design system is published to a canvas
- **THEN** the canvas index has a `designSystems` record for that system

### Requirement: Round Trip With Canvas Import

Each exported canvas SHALL carry a note naming the kit design, its origin and a content hash per artboard, and each artboard root SHALL carry `data-od-export` with its kit design and hash. `import_feima_design_canvas` on that canvas SHALL recognise the kit's artboards, link each to the kit design it came from and report only artboards changed since the export, without overwriting the kit design.

#### Scenario: Canva to canvas and back
- **WHEN** a Canva import is exported to a canvas, one artboard is edited there, and the canvas is imported again
- **THEN** the import names the kit design each artboard came from and only the edited artboard as edited on the canvas
