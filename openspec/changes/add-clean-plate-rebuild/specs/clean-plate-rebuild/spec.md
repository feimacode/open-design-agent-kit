## ADDED Requirements

### Requirement: Clean Plate Input

The picture route of `import_feima_design_file` SHALL accept an optional clean plate: `cleanPlate` (path or base64) or, in ChatGPT, `plateFile` (a ChatGPT file). The plate SHALL be saved as `assets/plate-<page>.png`. The kit SHALL align it with the original, fit its colours, and find text blocks as regions where the original falls outside the plate's local range, merged by line, each with its box, median ink colour and stroke density.

#### Scenario: Poster with a plate
- **WHEN** an AI poster is imported with a text-free plate of the same image
- **THEN** the steps list one block per line of text with its box and ink colour, and say to use the plate as the background

#### Scenario: Slightly shifted plate
- **WHEN** the plate is a few pixels off and a little lighter than the poster
- **THEN** the same text blocks are found and drift stays under 2%

### Requirement: Drift Verdicts

The kit SHALL measure drift as the share of pixels outside the text blocks that changed, use the plate under 2%, use it with a `plate-drift` warning from 2% to 8%, and refuse it as `plate-redrawn` above 8% or when a changed region is too large to be text, falling back to another plate source.

#### Scenario: Editor redrew the art
- **WHEN** the editor recoloured a large shape while removing the text
- **THEN** the plate is refused as `plate-redrawn` and the steps offer Canva layers or the kit fill

### Requirement: Plate Sources By Host

Without a plate, the steps SHALL say how to get one, in order: an image editor the person has (with the exact request to paste, usable in a new chat), Canva's layer separation when the Canva connector is available, and the kit fill.

#### Scenario: Claude without Canva
- **WHEN** a person in Claude imports an AI poster with no plate and no Canva connector
- **THEN** the steps suggest asking ChatGPT or Gemini for a text-free copy, or the kit fill

### Requirement: Kit Fill

On request with text boxes (`plateFill`, boxes in page px), the kit SHALL fill each box from its surroundings when the detail around it is low, and SHALL refuse busy boxes with `plate-fill-busy`, naming them.

#### Scenario: Gradient background
- **WHEN** the headline sits on a smooth gradient
- **THEN** the kit fills its box and the plate shows no trace of the old words

#### Scenario: Textured background
- **WHEN** a text box sits on detailed illustration
- **THEN** that box is not filled and the reply suggests an editor or Canva

### Requirement: Plate Provenance

The manifest SHALL record `origin.plate` with its source (`editor`, `canva`, `kit-fill`), drift and block count.

#### Scenario: Recorded source
- **WHEN** a design is rebuilt with a kit-filled plate
- **THEN** `metadata.origin.plate.source` is `kit-fill`
