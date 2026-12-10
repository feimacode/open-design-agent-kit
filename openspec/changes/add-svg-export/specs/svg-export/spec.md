## ADDED Requirements

### Requirement: SVG Export of Drawings

`export_feima_design_artifact` with `format: "svg"` SHALL write one `.svg` per element matched by `selector` or `part` in any HTML-based design, where each element is an `<svg>` or an element whose only visible content is one `<svg>`. An element with other visible content SHALL be refused with `svg-not-a-drawing`, naming PNG or PDF as the alternative, and no file SHALL be written for it.

#### Scenario: Chart from a dashboard
- **WHEN** a dashboard is exported with `format: "svg"` and `selector: "[data-od-chart]"`
- **THEN** one `.svg` per chart is written, each with its colours as literal values

#### Scenario: Text block
- **WHEN** the selector matches a heading
- **THEN** the export is refused with `svg-not-a-drawing` and suggests PNG or PDF

#### Scenario: No selector on a page
- **WHEN** an `html` design is exported with `format: "svg"` and no selector or part
- **THEN** the export fails, saying SVG export takes parts of a page and listing the drawings it found

### Requirement: Diagram SVG

A diagram SHALL export as one SVG after its layout runs, with groups and nodes as shapes with their fills, borders and corner radius, labels as text, and connectors and arrowheads as drawn.

#### Scenario: Architecture diagram
- **WHEN** a diagram with three groups and twelve nodes is exported with `format: "svg"`
- **THEN** the file holds twelve labelled node shapes inside three group shapes and every connector

### Requirement: Clean Delivery Copy

Every exported SVG SHALL have a `viewBox`, `width`, `height` and `<title>`, paint written as presentation attributes from the rendered page, unique ids, and no scripts, event handlers, `foreignObject`, outside references or unused definitions.

#### Scenario: Chart with design tokens
- **WHEN** a chart drawn with `var(--chart-1)` is exported with the `office` profile
- **THEN** the file holds the resolved colour and no `var(` or `<style>`

### Requirement: Target Profiles

The export SHALL take `svgProfile` of `web`, `office`, `figma`, `canva` or `print` (default `web`) and apply its text, colour, style and size rules. `canva` SHALL refuse files over 3 MiB and report gradients and textures; `figma` SHALL name groups from `data-od-id` or `aria-label`.

#### Scenario: Canva logo
- **WHEN** a logo with live text is exported with `svgProfile: "canva"`
- **THEN** its text is written as paths and the file is SVG 1.1

#### Scenario: Font not readable
- **WHEN** outlining is needed and the font file can't be read
- **THEN** the text stays live and the result reports `svg-text-live` with the font's name

### Requirement: SVG Guidance

The main skill SHALL offer SVG export for logos, icons, charts, diagrams and QR codes going to Figma, Office, Canva, a website or a printer, and SHALL keep posts, slides, pages and email on PNG, PDF or HTML.

#### Scenario: Chart for a deck elsewhere
- **WHEN** the user asks for "the chart as a file I can put in my PowerPoint"
- **THEN** the agent exports the chart with `format: "svg"` and `svgProfile: "office"` and mentions Convert to Shape
