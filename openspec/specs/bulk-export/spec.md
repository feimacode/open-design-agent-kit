# bulk-export Specification

## Purpose
Export one image, or one PDF page, per row of a CSV, XLSX or JSON file by filling the design's marked fields in the rendered page, with the data checked before rendering and the design file left untouched.

## Requirements

### Requirement: Data-Bound Export
`export_open_design_artifact` SHALL accept `data` (a workspace-relative CSV, XLSX or JSON-array file), an optional `sheet` (XLSX) and an optional `nameField`. For each row, the system SHALL fill every `[data-od-field="<column>"]` element in the served page with that row's value: `textContent` by default (line breaks in a value become `<br>`), `src` for `img`, `href` for `a`. It SHALL render a QR code of the value into every `[data-od-qr-field="<column>"]` element, then capture after fonts and images are ready. The artifact file on disk SHALL NOT be modified.

#### Scenario: Speaker cards from a spreadsheet
- **WHEN** an artifact with `data-od-field` elements `name`, `title` and `talk` is exported as PNG with `data: "speakers.xlsx"` holding 12 rows and `nameField: "name"`
- **THEN** 12 PNGs SHALL be written under `exports/`, named from each row's slugified `name`, and the HTML file SHALL be unchanged

#### Scenario: Duplicate names
- **WHEN** two rows produce the same slug
- **THEN** their file names SHALL be made unique with a numeric suffix

### Requirement: Print Bulk Output Is One Multi-Page PDF
For a PDF bulk export, the system SHALL write one PDF with one page per row in data order, with each page meeting the print-export requirements. `split: true` SHALL write one PDF per row instead.

#### Scenario: Certificates for print
- **WHEN** an A4 certificate is bulk-exported as PDF from 40 rows
- **THEN** one 40-page PDF SHALL be written

### Requirement: Validate Data Before Rendering
Before launching a browser, the system SHALL check that every `data-od-field` and `data-od-qr-field` in the artifact names an existing column. A missing column SHALL fail the export, listing the missing fields and the available columns. Columns no field uses SHALL produce a warning. More than 200 rows SHALL fail with a message to split the data. An empty cell SHALL be bound as empty text and reported as a warning with its row.

#### Scenario: Field with no matching column
- **WHEN** the artifact uses `data-od-field="company"` and the CSV has no `company` column
- **THEN** the export SHALL fail with `invalid-args`, naming `company` and listing the CSV's columns

### Requirement: Per-Row Preflight
Preflight SHALL run for every row of a bulk export, and each finding SHALL carry its row number and `nameField` value.

#### Scenario: One name too long
- **WHEN** row 7's name overflows its box
- **THEN** the result SHALL include an `overflow` finding for row 7 naming that row, and the other rows' files SHALL still be written

### Requirement: Rows Across Shapes
When `data` is combined with `presets` on a fluid design, the system SHALL export every row at every shape, naming each file `<base>-<rowSuffix>-<formatId>.<ext>`. Print shapes SHALL produce one multi-page PDF per shape (`<base>-<formatId>.pdf`), or one PDF per row and shape with `split`. Per-row preflight findings SHALL carry both the row and the shape. Before rendering, the system SHALL fail when rows × shapes exceeds 400 outputs, with a message to split the data or the shapes.

#### Scenario: Speaker cards for two platforms
- **WHEN** a fluid speaker card is exported with 12 rows, `nameField: "name"` and `presets: ["ig-portrait", "story"]`
- **THEN** 24 PNGs SHALL be written, such as `card-ada-lovelace-ig-portrait.png` and `card-ada-lovelace-story.png`

#### Scenario: Too many outputs
- **WHEN** 200 rows are exported with `presets` of 3 shapes
- **THEN** the export SHALL fail before rendering, saying 600 outputs exceeds the 400 limit

### Requirement: Backs With Rows
In a data-bound export, a back with no `data-od-field` SHALL be written once for the whole export as `<base>-back.<ext>`, and a back with fields SHALL be filled and written per row. Per-row preflight SHALL check both faces, and each finding SHALL say which face it is on.

#### Scenario: Card set with a shared back
- **WHEN** a trading card with a static back is exported as PNG from a 60-row spreadsheet
- **THEN** 60 front images and one back image SHALL be written

#### Scenario: Numbered backs
- **WHEN** the back has a `data-od-field="number"` element
- **THEN** a back image SHALL be written for every row, filled from that row
