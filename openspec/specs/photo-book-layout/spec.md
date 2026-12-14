# photo-book-layout Specification

## Purpose

TBD - created by archiving change add-photo-book-layout. Update Purpose after archive.

## Requirements

### Requirement: Album Plan
A photo book SHALL be described by an `album.json` plan naming a book format, a design system, a photo set, and chapters of spreads. Each spread SHALL name a layout and fill its slots with photo numbers (with an optional focal point) or text. The plan validator SHALL reject an unknown layout, a missing or extra slot, an unknown photo number, or text over a slot's limit, naming the spread and slot.

#### Scenario: Unknown photo
- **WHEN** a plan places photo 412 and the set holds 300 photos
- **THEN** validation SHALL fail, naming the spread, the slot and photo 412

### Requirement: Spread Layout Library
The content SHALL include spread and page layouts with named slots. Each slot SHALL state an aspect range, a minimum print width in mm, whether it may cross the fold, and for text slots a character limit. Layouts SHALL take colours, fonts and spacing from the active design system's tokens. A content guard SHALL fail on a slot outside the page, an unmarked slot crossing the fold, or a layout that overflows with any shipped design system.

#### Scenario: Same layout, two styles
- **WHEN** the same plan is rendered with two different design systems
- **THEN** photo slot geometry SHALL be identical and colours and fonts SHALL follow each design system

### Requirement: Render a Photo Book from the Plan
`render_feima_design_photo_book` SHALL build one HTML artifact with every page at trim plus bleed, each photo cropped to fill its slot around its focal point (centre by default), and a spread view pairing facing pages. Re-rendering after a plan edit SHALL rebuild only the spreads that changed.

#### Scenario: Focal point respected
- **WHEN** a landscape photo is placed in a portrait slot with focus [0.8, 0.5]
- **THEN** the crop SHALL keep the point at 80% across inside the slot

### Requirement: Photo Book Checks
Checking a photo book SHALL report:
- an error for a photo printed under 150 effective dpi, and a warning under 250
- a focal point inside the gutter on a fold-crossing slot
- a crop removing more than 40% of a photo
- a page count outside the format's or printer's rules
- text outside the safe area or overflowing its slot
- the same photo or duplicate group used twice
- the same layout on three spreads in a row
- a chapter with no hero photo

#### Scenario: Low-resolution photo
- **WHEN** a 1200 px wide photo fills a 200 mm wide slot
- **THEN** the check SHALL report an error giving about 152 dpi and naming the photo and spread

#### Scenario: Page count step
- **WHEN** a book renders to 31 pages and the format's step is 2
- **THEN** the check SHALL report the page count and the nearest valid counts

### Requirement: Photo Book Recipe
The `feima-design-photo-book` skill SHALL ask, in one message, the occasion, where the photos are, the book size or printer, a rough page count and a style, skipping what the request already says. It SHALL import photos, view contact sheets, propose a story outline for approval on books over 24 pages, then write the plan, render, check and show a spread preview.

#### Scenario: Photos in Dropbox
- **WHEN** the user says the photos are in a Dropbox folder and a Dropbox connector is connected
- **THEN** the recipe SHALL fetch download links through the connector and pass them to `import_feima_design_photos` as `url` sources
