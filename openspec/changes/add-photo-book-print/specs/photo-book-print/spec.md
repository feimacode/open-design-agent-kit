## ADDED Requirements

### Requirement: Photo Book Interior PDF
Exporting a photo book as `pdf` SHALL write one PDF with every page at trim plus bleed and TrimBox and BleedBox set per page, in plan order. It SHALL fail before rendering when the page count breaks the printer's or format's page rules, naming the nearest valid counts. Each photo SHALL be embedded at no more than the pixels needed for 300 dpi in its slot.

#### Scenario: 24-page square book
- **WHEN** a 24-page `photobook-square-20` book is exported as PDF
- **THEN** the PDF SHALL have 24 pages, each 200 mm square trim with bleed boxes set

### Requirement: Cover with Computed Spine
A plan with a `cover` SHALL export `<name>-cover.pdf` as one sheet of back, spine and front with bleed. The spine width SHALL come from the print-house profile's paper formula for the page count, or from a given `spineMm`. Without either, the export SHALL fail and ask for one. Spine text SHALL be dropped with a warning when the spine is narrower than the profile's minimum for text.

#### Scenario: No profile and no spine width
- **WHEN** a book with a cover is exported with no `printHouse` and no `spineMm`
- **THEN** the cover export SHALL fail, asking for a printer or a spine width

### Requirement: Photo Order Hand-off
Exporting a photo book as `photo-order` SHALL write a zip of the placed photos renamed in book order and a captions text file listing each page's captions.

#### Scenario: Order kept
- **WHEN** a book places photos 14, 17, 21 on its first pages
- **THEN** the zip SHALL list them first as `001-…-14`, `002-…-17`, `003-…-21`
