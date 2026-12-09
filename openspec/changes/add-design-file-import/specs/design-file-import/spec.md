## ADDED Requirements

### Requirement: File Import Tool

`import_feima_design_file` SHALL take a workspace path, base64 data with a name, or a Canva export link, detect the format from the file's bytes, and rebuild PPTX, PDF and SVG files as kit designs at their own page size. HTML SHALL be sent to the Claude page import, and a Canva design link to the Canva import.

#### Scenario: Flyer PDF
- **WHEN** the user imports a one-page A5 PDF flyer
- **THEN** one design is written at the page's size under `imports/file-<name>/`, with its text as real text

#### Scenario: Wrong extension
- **WHEN** a PNG file is named `flyer.pdf`
- **THEN** the tool treats it as a picture and says the name didn't match its content

### Requirement: Shared Layout Model

Every file reader SHALL produce pages of positioned elements (text runs, boxes, paths, pictures, tables, groups, background) that one renderer turns into fixed-size HTML, and the Canva import SHALL use the same writer, fonts, origin, re-import and fidelity code with no change in its results.

#### Scenario: Canva import unchanged
- **WHEN** the Canva import's tests run after the move
- **THEN** they pass unchanged

### Requirement: PowerPoint Layout

The PPTX reader SHALL place every shape from its own position and size with group transforms, rotation and flips applied, keep text frames with their runs, fonts, sizes, colours, alignment, spacing and bullets, apply placeholder styles from the layout and master and the theme's colours and fonts, keep picture crops, tables and notes, and make several slides one deck.

#### Scenario: Placeholder title
- **WHEN** a slide's title has no size of its own and the master sets titles at 44 pt
- **THEN** the rebuilt title is 44 pt at the master's position

#### Scenario: Unknown preset shape
- **WHEN** a slide holds a preset shape the reader doesn't draw
- **THEN** it is drawn from the reference picture in its box and reported as `import-flattened`

### Requirement: PDF Layout

The PDF reader SHALL read each page's size, text with font, size, colour and position, and pictures through pdf.js in the kit's browser, regroup text into lines and paragraphs, keep the rest of the drawing as one picture layer beneath the pictures and text, and send a page without a text layer to the picture route. It SHALL NOT extract embedded font files.

#### Scenario: Scanned page
- **WHEN** a PDF page is a scan with no text layer
- **THEN** that page gets the picture route's steps and the others are rebuilt

### Requirement: SVG Layout

The SVG reader SHALL remove scripts, event handlers, `foreignObject` and outside references, move embedded pictures to `assets/`, keep `<text>` as text and top-level groups as named parts, and report outlined text as `import-outlined-text`.

#### Scenario: Logo poster SVG
- **WHEN** an SVG poster with a script and live text is imported
- **THEN** the script is gone, the text stays editable and the reply names the removed script

### Requirement: Picture Rebuild

A PNG, JPEG or WebP SHALL get `needs-visual-rebuild` steps with the page size and palette; on callback with the agent's HTML the kit SHALL write it, save requested crops of the original to `assets/`, check it against the picture and mark it `origin.approximate`. The reply SHALL call it a reconstruction.

#### Scenario: Poster photo
- **WHEN** the user imports a photo of a printed poster
- **THEN** the steps ask the agent to rebuild it by eye, and the result is checked against the photo and marked approximate

### Requirement: Fidelity Check For Every Route

Every import SHALL render the rebuild and compare it with a reference picture (the file's own render, or a passed `reference`), reporting `import-fidelity` with the share that matches and the parts that differ most.

#### Scenario: PPTX with a gradient
- **WHEN** a slide's gradient background is rebuilt flat
- **THEN** the fidelity finding names the background as differing

### Requirement: Origin, Re-Import And Ownership

Every imported design SHALL record `metadata.origin` (kind, format, file, sha256, pages, import time, approximate), report pages as new, changed or unchanged when the same file is imported again, and ask once whether the user owns the file before a public link, a shop listing or a template, recording the answer.

#### Scenario: Same file twice
- **WHEN** the same PDF is imported again with one page changed
- **THEN** that page is reported changed and the others unchanged

#### Scenario: Template from an unknown file
- **WHEN** a design from a file with no ownership answer is saved as a template
- **THEN** the kit asks whether the user owns it before saving

### Requirement: Canva Downloads Without The Connector

A Canva PowerPoint or PDF download SHALL import through the file readers with `origin.kind` `canva-file`, and the reply SHALL ask once whether it uses Canva photos, recording the answer for the Canva licence guards.

#### Scenario: Canva PPTX download
- **WHEN** a user without the Canva connector imports a PPTX they downloaded from Canva
- **THEN** it is rebuilt, and the reply asks whether it holds Canva photos

### Requirement: Files In Hosted And Folderless Chats

`write_feima_design_file` SHALL accept `.pdf` and `.pptx` as base64 within its size limit, so an attached file can be imported where there is no folder.

#### Scenario: PDF attached in a hosted chat
- **WHEN** a user attaches a PDF in a chat on the hosted server
- **THEN** the agent writes it with `write_feima_design_file` and imports it
