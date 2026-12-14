## MODIFIED Requirements

### Requirement: Library Files

The kit SHALL keep a portfolio under `portfolio/` in the designs folder: `library.json` with the owner and the project list, and one `projects/<slug>/project.json` with an `assets/` folder per project. A project SHALL record its title, role and privacy level, and MAY record company or client, team, dates, platforms, problem, constraints, decisions, outcomes, links, tags and linked designs. No design SHALL be registered inside `portfolio/`.

#### Scenario: New project
- **WHEN** the agent saves a project with a title, role and privacy level only
- **THEN** the project is stored and the tool returns the fields still missing

#### Scenario: Design inside the library
- **WHEN** the agent registers a design whose entry path is under `portfolio/`
- **THEN** registration is refused with a message naming the reserved folder

## ADDED Requirements

### Requirement: One Portfolio Per Library

When the designs folder is a library, its portfolio SHALL belong to that library, and a library SHALL have at most one portfolio. Existing `portfolio/` folders SHALL become the portfolio of the library they sit in, without moving files.

#### Scenario: Existing portfolio
- **WHEN** a designs folder with a `portfolio/` folder is set up as a library
- **THEN** the portfolio belongs to the library and no portfolio file moves

### Requirement: Linked Designs

A project MAY list `designs`, the ids of designs in the same library. The portfolio reply SHALL list each linked design with its latest version. A design id from another library SHALL be refused with a note to copy it in first.

#### Scenario: Link a design
- **WHEN** the agent saves a project with `designs` naming a design id in the same library
- **THEN** the project stores the link and the portfolio reply lists that design with its latest version

#### Scenario: Design from another library
- **WHEN** the agent links a design id that is not in the project's library
- **THEN** the save is refused and says to copy the design into this library first

### Requirement: Projects In The Library Index

The library index SHALL list each portfolio project as a record of kind `portfolio-project` with its title, role, privacy, tags and updated time.

#### Scenario: Project in the index
- **WHEN** a project is saved in a library
- **THEN** `.feima/index.json` lists it as a `portfolio-project` record

### Requirement: Private Assets And Git

When the library is stored in git, originals of `internal` assets SHALL be kept out of commits by default, and the kit SHALL warn before a push to a public repository that would include an `unlisted` or `internal` asset.

#### Scenario: Internal asset and a public repository
- **WHEN** a library stored in a public GitHub repository is about to be pushed with an `internal` asset in it
- **THEN** the asset original is not committed, and the kit warns before the push
