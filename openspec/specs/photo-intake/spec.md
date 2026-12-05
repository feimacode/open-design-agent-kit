# photo-intake Specification

## Purpose

TBD - created by archiving change add-photo-intake. Update Purpose after archive.

## Requirements

### Requirement: Photo Sets from Any Source
`import_feima_design_photos` SHALL add photos to a named photo set in a project from `file`, `folder` (local only), `url`, `data` and `upload` (hosted only) sources. It SHALL record each photo's source, pixel size after orientation, capture date and file type, and SHALL return the set's photo count and any photos that failed, each with a reason.

#### Scenario: Folder on a local server
- **WHEN** a local server imports `{ kind: "folder", path: "photos/japan-2026" }` holding 120 JPEGs
- **THEN** the set SHALL hold 120 photos, ordered by capture date, each with its pixel size

#### Scenario: Link that needs sign-in
- **WHEN** a `url` source returns a sign-in page instead of an image
- **THEN** that photo SHALL fail with a reason saying the link needs sign-in, and the other photos SHALL still import

#### Scenario: Upload page on the gateway
- **WHEN** a hosted server imports `{ kind: "upload" }`
- **THEN** it SHALL return a link valid for 30 minutes, tied to that project and set, and photos uploaded there SHALL join the set

### Requirement: Large Photos Do Not Pass Through the Model
A `data` source SHALL be refused above 4 MB, and a call SHALL take at most 10 `data` sources. The refusal SHALL name `file`, `url` or `upload` as the way to send larger photos.

#### Scenario: Big base64 photo
- **WHEN** a `data` source of 6 MB is imported
- **THEN** it SHALL be refused, naming the other source kinds

### Requirement: Photo Metadata Read, Then Stripped
The import SHALL read capture date, orientation and pixel size before removing metadata. No stored copy, design or export SHALL contain camera or location metadata. Location SHALL be used only for grouping when the user allowed it.

#### Scenario: Location never leaves the set
- **WHEN** a photo with GPS data is imported and later placed in a photo book that is exported as PDF
- **THEN** neither the stored copies nor the PDF SHALL contain the GPS data

### Requirement: Photo Facts and Contact Sheets
`get_feima_design_photo_set` SHALL return, for every photo, its number, date, orientation, pixel size, source kind, duplicate group and quality flags (blurry, too dark, blown out). It SHALL return contact sheets of at most 24 numbered thumbnails each, grouped by day.

#### Scenario: Duplicates marked
- **WHEN** a set holds three near-identical burst shots
- **THEN** they SHALL share one duplicate group in the list and be marked on the contact sheet

### Requirement: Preview-Size Photos Flagged
A photo whose long side is under 1500 px SHALL be flagged `small` in the facts. When it came from a `url` source, the result SHALL say the link may be a preview and suggest fetching the original.

#### Scenario: Connector thumbnail
- **WHEN** a `url` photo is 512×384 px
- **THEN** it SHALL be flagged `small`, with a note to fetch the original
