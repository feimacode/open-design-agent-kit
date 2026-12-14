## ADDED Requirements

### Requirement: Book Check Runs Saved
Checking a photo book SHALL save a check run with the book's findings and up to 12 spread screenshots (the cover when there is one, the first and last spreads, and evenly spaced spreads between). The preview's Checks panel and check badge SHALL show that run, and the inline preview SHALL use its screenshots as its fallback.

#### Scenario: Checks panel after a book check
- **WHEN** a 12-page book is checked and the preview is open
- **THEN** the Checks panel SHALL show the run's findings and a screenshot per spread

### Requirement: Screen-Size Photo Copies
Importing photos SHALL write, for each photo, a screen copy no longer than 1,600 px on its long edge beside its thumbnail. A rendered photo book SHALL use screen copies on screen. Print exports and the resolution check SHALL use the original photos. Rendering a book whose set lacks screen copies SHALL make them first.

#### Scenario: Print keeps originals
- **WHEN** a book rendered with screen copies is exported as an interior PDF
- **THEN** each placed image SHALL come from the original photo, downsampled to 300 dpi in its slot

#### Scenario: Older set
- **WHEN** a set imported before screen copies existed is rendered
- **THEN** the render SHALL make the screen copies and the book SHALL reference them

### Requirement: Inline Book Preview Within Size
The inline preview of a photo book of up to 40 pages made from phone photos SHALL fit within the inline size limit by using screen copies. When a book still exceeds it, the inline preview SHALL show the saved spread screenshots with a note that the full book opens in the browser preview.

#### Scenario: Phone photo album
- **WHEN** a 24-page book uses 40 photos of 4 MB each
- **THEN** the inline preview SHALL show the live book, not a fallback

### Requirement: Hosted Copies Include Referenced Files
When the hosted viewer or publish copies a design, it SHALL also copy files the entry references by relative path that lie outside the entry's folder but inside the workspace, at the same relative location. Files outside the workspace SHALL be refused, and the per-file size cap SHALL apply.

#### Scenario: Book photos on a shared link
- **WHEN** a photo book is opened through the hosted viewer
- **THEN** every photo SHALL load, and no file outside the workspace SHALL be copied

### Requirement: Book Export Buttons
A photo book's manifest SHALL list `pdf` (the interior and cover PDFs) and `zip` (the photos in book order) among its exports, and SHALL NOT list PNG or PPTX. The inline preview SHALL offer "Print PDFs" and "Photos in order" for a book and SHALL NOT offer PNG or PPTX. A standalone HTML export of a book SHALL inline the screen copies, not the originals.

#### Scenario: Inline export
- **WHEN** a book is shown in the inline preview
- **THEN** its export buttons SHALL be print PDFs (interior and cover) and photos in order

### Requirement: No Agent Notes on Screen
A rendered photo book SHALL NOT show agent instructions on screen. The note that the book is made from `album.json` SHALL be kept in an HTML comment and in the manifest's notes for the agent.

#### Scenario: Viewing a book
- **WHEN** a person opens a book in any preview
- **THEN** the first thing on screen SHALL be the cover or first spread, with no text about `album.json`
