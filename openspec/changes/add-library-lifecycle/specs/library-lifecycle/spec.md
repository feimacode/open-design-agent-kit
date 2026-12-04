## ADDED Requirements

### Requirement: No Question First

The agent SHALL NOT ask about libraries before making the first design of a request. Library offers SHALL come only as a closing next step, at most once per design.

#### Scenario: First poster
- **WHEN** a new user asks for a poster in a folder with no library
- **THEN** the poster is made without any library question, and at most one library offer appears at the end

### Requirement: Managed Folder Is My Designs

In Desktop Chat without a folder, the managed folder SHALL be a library named "My designs", made the default library when there is none, and the agent SHALL say in one sentence where the designs are kept.

#### Scenario: First managed design
- **WHEN** a design is saved in `~/Documents/Open Design` for the first time
- **THEN** the folder holds a marker named "My designs" and it is the default on the per-user list

### Requirement: Library Status

`prepare_feima_design_brief` and `get_feima_design_artifact` SHALL return the library status: `linked` with the library, `available` with candidate libraries, or `none`. The status SHALL be worked out without scanning the disk beyond the per-user store, the known homes and the folders the host reports.

#### Scenario: Repo with no library, personal library exists
- **WHEN** a brief is prepared in a repo with no marker and My designs is on the per-user list
- **THEN** the reply has status `available` with My designs as a candidate

### Requirement: Product Routing

When a brief names a product found in a listed library's index, the brief reply SHALL name that library, and the agent SHALL work in it and say so in one sentence at the start.

#### Scenario: Another screen for a known product
- **WHEN** the person asks for "another screen for the Bloom app" and Bloom app is in the repo library
- **THEN** the design is made in that library and the agent says so at the start

### Requirement: Closing Offers

At the end of a finished design not in a library, the agent SHALL offer either to set up a library (when this is the second design in the folder, the person mentions another device, app, version or teammate, or orphans exist) or to add the design to a listed library. "Always" SHALL store `autoLink`, after which new designs are added and only mentioned. "Not now" SHALL be remembered per folder for 30 days or until a trigger recurs.

#### Scenario: Not now remembered
- **WHEN** the person declines the offer and makes another design in the same folder the next day
- **THEN** no library offer is made

#### Scenario: Always
- **WHEN** the person answered "always add new designs to My designs"
- **THEN** later designs made elsewhere are copied into My designs and the agent mentions it in one line

### Requirement: Set Up A Library

`set_up_feima_design_library` with `kind: "folder"` SHALL make or use a folder, write the marker, add the library to the per-user list and, when asked, make it the default.

#### Scenario: New folder library
- **WHEN** the person asks for a library in `~/Design Work`
- **THEN** the folder holds a marker and appears on the per-user list

### Requirement: One-Time Import

The kit SHALL offer once, and again whenever asked, to bring orphan designs from the seen folders and known homes into a chosen library, listing them by folder, newest first. Imported designs SHALL be copies; originals SHALL stay; duplicates SHALL be skipped; nothing SHALL be kept in sync afterwards.

#### Scenario: Gather designs
- **WHEN** the person says "put all my designs in My designs" and 14 orphans exist in 3 folders
- **THEN** the 14 are copied in, the originals stay, and the reply lists any skipped as duplicates

### Requirement: Adopt Orphans

`add_to_feima_design_library` SHALL either link a designs folder in place as a library, or copy a design into a library with its entry, manifest, supporting files, comments, sources and custom design system, rewriting relative paths, recording `metadata.origin`, and saving a first version with step `import`. A design whose id is already in the library SHALL become a new version of it.

#### Scenario: Repo linked in place
- **WHEN** the person adopts a repo's `.open-design/` in place
- **THEN** a marker is written there and no file moves

#### Scenario: Same design copied twice
- **WHEN** a design already copied into My designs is copied again after edits
- **THEN** My designs holds one design with a new version, not two designs
