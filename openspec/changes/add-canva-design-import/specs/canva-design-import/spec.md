## ADDED Requirements

### Requirement: Canva Read Instructions

`import_feima_design_canva_design` called with a Canva link or design id and no page data SHALL return `status: "needs-canva-read"` with steps for the agent's Canva connector: resolve the design id, list the pages, read each chosen page's structure (at most 10 a call), and export those pages as PPTX and PNG. The server SHALL NOT contact Canva.

#### Scenario: Design link
- **WHEN** the tool is called with `https://www.canva.com/design/DAHXIhXhUfw/view`
- **THEN** it returns `needs-canva-read` naming design `DAHXIhXhUfw`, and the steps include `open_transaction: true` followed by `finalize: "cancel"`, and never `commit`

### Requirement: Read-Only Transactions

The steps SHALL read page structure with `read-design` and `open_transaction: true`, and SHALL cancel each transaction with `edit-design` `finalize: "cancel"` before any other Canva call. They SHALL say never to apply operations to or commit the transaction.

#### Scenario: Steps never commit
- **WHEN** the read steps are composed for any design
- **THEN** every `open_transaction: true` is followed by `finalize: "cancel"`, and the text never asks for `commit` or operations

#### Scenario: Public template link
- **WHEN** the tool is called with a `canva.com/templates/...` link
- **THEN** it returns steps asking the person to open the template with "Customize this template" and send that design's link, and no read steps

#### Scenario: Brand template
- **WHEN** the tool is called with a brand template id
- **THEN** the steps say to create a design from it with `create-design-from-brand-template` only after the person agrees, then read that design

### Requirement: Rebuild From Page Structure

Called back with each page's `design_content` and Canva export links, the tool SHALL write one fixed-size HTML design per page at its pixel size: background, each element at its box with rotation, opacity and order, text as real text with each run's formatting, shapes and lines as inline SVG, and image fills cropped as in Canva. A multi-page design SHALL become a collection; a presentation SHALL become a deck. Export links on any other host SHALL be refused.

#### Scenario: Poster page rebuilt
- **WHEN** a page holds a 887 px centred headline with line height 0.68 and four 22 px bold text blocks at given boxes
- **THEN** the design places each block at its box with those values, as editable text

#### Scenario: Two pages
- **WHEN** a two-page design is imported
- **THEN** two designs are registered in one collection

#### Scenario: Foreign export link
- **WHEN** a callback names an export link on a host other than Canva's export host
- **THEN** that file is refused and the reply says which

### Requirement: Fonts From The PowerPoint Export

The tool SHALL map each font ref to a family name by matching text elements with the PPTX text runs. A family available from Google Fonts SHALL load from there; any other SHALL be replaced by the nearest open family and listed under `substitutions` with the original name, which SHALL also be kept in `metadata.fonts`. The tool SHALL NOT fetch or embed font files from Canva.

#### Scenario: Canva-only display font
- **WHEN** a page uses Extenda 30 Deca
- **THEN** the design uses an open condensed family, and `substitutions` names Extenda 30 Deca and its stand-in

### Requirement: Pictures And Flattened Elements

Pictures SHALL come from the PPTX media matched to the page's media ids, else be cropped from the PNG export, and be saved with the design. An element the page structure doesn't describe well enough to rebuild SHALL be drawn as a picture cropped from the PNG export in its box and reported as an `import-flattened` finding naming it.

#### Scenario: Effect on an element
- **WHEN** an element carries an effect the converter doesn't know
- **THEN** it appears as a cropped picture in its box and an `import-flattened` finding names it

### Requirement: Fidelity Check Against Canva

After rebuilding, the tool SHALL render each page and compare it with the Canva PNG export, returning `import-fidelity` findings with the element boxes where the difference passes a threshold.

#### Scenario: Font substitution shifts a headline
- **WHEN** the stand-in font makes a headline wider than in Canva
- **THEN** an `import-fidelity` finding names the headline's box

### Requirement: Origin And Re-Import

Each imported design SHALL record `metadata.origin` with kind `canva`, the design id, link, pages, read time and a content hash, and SHALL mark each picture whose Canva owner is not the person (Canva stock media). Importing the same design again SHALL update the same designs and report which pages changed.

#### Scenario: One page edited in Canva
- **WHEN** the person edits page 2 in Canva and imports the design again
- **THEN** the reply names page 2 as changed and page 1 as unchanged, and no duplicate designs are made

### Requirement: Structure Pass For Remixing

The reply SHALL give the agent a structure step: group the rebuilt elements into named regions with flex or grid inside the same fixed page, mark varying text and pictures with `data-od-field`, and keep the replica as the first library version, then show a before/after that proves nothing visible changed.

#### Scenario: Restructured poster resized
- **WHEN** a structured import is adapted to an Instagram post size
- **THEN** the regions reflow instead of being cropped or overlapping

### Requirement: Licence Guards On Imported Designs

A design whose origin is Canva and holds Canva stock media SHALL NOT be offered as a remixable example, submitted to the gallery or saved as a brand template; the tool refusing SHALL say why. Publishing such a design to a public link, a shop or (once the kit hands off to one) print-on-demand SHALL warn once that Canva stock media is licensed for the person's own designs.

#### Scenario: Save as template refused
- **WHEN** the agent calls `save_feima_design_template` on an import holding Canva stock media
- **THEN** the call is refused with the licence reason

#### Scenario: Public publish warns
- **WHEN** such a design is published as a temporary public link
- **THEN** the reply carries one licence warning and the publish continues if the person agrees
