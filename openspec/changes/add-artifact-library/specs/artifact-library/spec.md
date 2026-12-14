## ADDED Requirements

### Requirement: Library Marker

A library SHALL be a designs folder that holds `feima-library.json` with an id, a name, a layout (`hidden` or `visible`), a backend and a format version. The kit SHALL find a workspace's library by walking up from the workspace and from its designs folder to the first marker. A library SHALL NOT contain another library. A designs folder SHALL become a library, keeping the layout it already has, when the person sets one up or links it, or answers yes to the closing offer (add-library-lifecycle); the managed folder (`~/Documents/Open Design`) and a hosted project are libraries from their first design. Registering in any other folder with no marker SHALL NOT write one.

#### Scenario: Existing designs folder becomes a library
- **WHEN** the person asks to set up a library in a repo whose `.open-design/` has designs and no marker
- **THEN** `.open-design/feima-library.json` is written with layout `hidden`, and no file moves

#### Scenario: Desktop folder
- **WHEN** the person says yes to the library offer in Desktop Chat with a connected folder that uses `Open Design/`
- **THEN** the marker is written in `Open Design/` with layout `visible`, and the person's other files are untouched

#### Scenario: Nested library refused
- **WHEN** a design is registered inside a folder that holds a marker below another marker
- **THEN** registration is refused and the message names both libraries

### Requirement: Layout From The Library

Where exports and supporting files go SHALL follow the library's `layout`, not the host. `hidden` SHALL put exports in `<design>/exports/`. `visible` SHALL put image, PDF and PowerPoint exports beside the design with readable names. Every host SHALL read both layouts.

#### Scenario: Desktop library opened in VS Code
- **WHEN** VS Code opens a folder whose library has layout `visible`
- **THEN** the preview, checks and exports work, and new exports are written beside the design

### Requirement: Library State

The kit's state for a library (the derived index, caches and the library's default design system) SHALL live under `.feima/` in the library. The workspace-root `.open-design/config.json` SHALL hold only folder-only settings.

#### Scenario: Library moved to another folder
- **WHEN** a library folder is copied to another computer
- **THEN** its default design system and index travel with it

### Requirement: Stable Design Ids

Every manifest SHALL carry an `id` written on the first register and kept through later registers, moves and renames. The index SHALL refer to designs by id.

#### Scenario: Folder renamed by hand
- **WHEN** a design's folder is renamed in Finder and the design is registered again
- **THEN** it keeps its id, and the index shows one design at the new path

### Requirement: Settings Layers

Settings SHALL be read from four layers, each overriding the one before: user (`~/.config/open-design/settings.json`), library (`feima-library.json`), folder (`.open-design/config.json` at the workspace root), and managed (reserved for organisations).

#### Scenario: Folder overrides library style
- **WHEN** a library's default design system is `user:client-x` and the folder's config sets another
- **THEN** designs in that folder use the folder's design system

### Requirement: Per-User Store

The kit SHALL keep, per user, a list of known libraries with one default, the folders where it has written designs, and a cached index per library, under `~/.config/open-design/`. It SHALL NOT scan the disk beyond these and the folders a host reports.

#### Scenario: Library listed after first use
- **WHEN** a design is registered in a library not yet on the list
- **THEN** the library is added to the per-user list

#### Scenario: Library folder gone
- **WHEN** a listed library's folder no longer exists
- **THEN** `list_feima_design_libraries` shows it as not found and offers to remove it

### Requirement: Derived Index

Each library SHALL have an index at `.feima/index.json`, built from its manifests and records (design systems, sources, photo sets, portfolio projects), with id, kind, title, product, group, entry, updated time and check status. The index SHALL be rebuilt when missing or out of date and SHALL never be the only copy of any information.

#### Scenario: Index deleted
- **WHEN** `.feima/index.json` is deleted
- **THEN** the next call that needs it rebuilds it with the same designs

### Requirement: Register Rules

Registering a design SHALL report a finding with a suggested fix when a file it uses is outside its library, when a name clashes by case only or uses a character Windows or S3 refuse, or when its entry is inside a reserved folder (`.feima/`, `design-systems/`, `sources/`, `photos/`, `portfolio/`). A design inside a reserved folder SHALL be refused.

#### Scenario: Image outside the library
- **WHEN** a design refers to `../../Pictures/photo.jpg`
- **THEN** register reports `library-outside-path` and suggests copying the image into the design's `assets/`

### Requirement: Default Layout For New Designs

New designs SHALL be placed at `<product>/<group>/<design>/` when a product is known and at `<design>/` otherwise, unless the agent names another path. The kit SHALL read designs in any structure.

#### Scenario: Design with a product
- **WHEN** a design for product `bloom-app` in group `onboarding` is created without a path
- **THEN** it is written under `bloom-app/onboarding/<design>/`

### Requirement: List And Find

`list_feima_design_libraries` SHALL return the per-user list, the default, and which library the workspace is in. `find_feima_design_designs` SHALL search the index of the current library first and then the other listed libraries, by title, product, kind or time, labelling each result with its library.

#### Scenario: Find across libraries
- **WHEN** the agent searches for "coffee poster" from a code repo
- **THEN** results from My designs are returned, labelled with that library and their paths
