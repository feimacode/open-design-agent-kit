## ADDED Requirements

### Requirement: Refine Round After A Picture Import

After any picture is rebuilt, the skills SHALL offer one refine round (not when the person asked for a faithful copy) that applies the active or a recommended design system's type, a clear headline and readable details, spacing on the system's scale and the usual checks. The rebuilt replica SHALL stay as the first version, the result SHALL be shown with a before and after against it, and the import-fidelity score SHALL NOT be used to judge the refined version.

#### Scenario: Photo of a printed flyer
- **WHEN** a photo of a printed flyer is rebuilt
- **THEN** the refine round is offered as for an AI-made poster

#### Scenario: Refining a ChatGPT poster
- **WHEN** the person accepts the refine round on a rebuilt ChatGPT poster
- **THEN** the poster uses the design system's fonts, the before and after is shown, and the replica can be restored from the library

### Requirement: Contrast Over Images

The contrast check SHALL measure text placed on image and gradient backgrounds by rendering the page with text hidden and testing the text colour against the light and dark ends of the pixels under it, and SHALL suggest a scrim, a shadow or a quieter position when it fails. Text over backgrounds that can't be rendered SHALL still be reported as unchecked.

#### Scenario: White headline on busy art
- **WHEN** a white headline sits over a mid-tone, detailed part of the plate
- **THEN** the check reports a contrast failure for that headline with suggested fixes

#### Scenario: Dark plate
- **WHEN** light text sits on a uniformly dark part of the plate
- **THEN** the check passes it

### Requirement: Art Provenance

A picture import SHALL record `metadata.origin.generator`: the maker named in the file's C2PA credentials (`chatgpt`, `gemini`), otherwise the person's answer (`chatgpt`, `gemini`, `other`, `not-ai` or `unknown`), asked once. The skills SHALL NOT crop, cover or remove a visible watermark.

#### Scenario: Gemini watermark
- **WHEN** the plate keeps a visible Gemini watermark
- **THEN** the design keeps it, and the agent tells the person rather than covering it

### Requirement: Print Size Up Front

When a plate is saved, the reply SHALL state the largest print size the plate supports at 150 ppi and at 300 ppi.

#### Scenario: 1024 × 1536 image
- **WHEN** a 1024 × 1536 px plate is saved
- **THEN** the reply says it prints up to about 17 × 26 cm at 150 ppi and about 9 × 13 cm at 300 ppi
