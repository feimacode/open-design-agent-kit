# library-versions Specification

## Purpose

TBD - created by archiving change add-library-versions. Update Purpose after archive.

## Requirements

### Requirement: Save Versions

Registering, checking or exporting a design in a library SHALL save a version when any of its files (entry, manifest, comments, supporting files) differs from the latest version. Files SHALL be stored once by SHA-256 under `.feima/versions/`. A step that changes nothing SHALL update the latest version's record instead.

#### Scenario: Edited and registered
- **WHEN** the agent changes a headline and registers the design again
- **THEN** a new version is saved holding only the changed entry file as new content

#### Scenario: Export with no change
- **WHEN** a design is exported without changes since its last version
- **THEN** no version is added and the latest version records the export

### Requirement: Version Record

Each version SHALL record its id, the design id, its parent version, the time, the step, an optional note, and where it was made: host, folder, git repository and branch when present, and the session or chat link when the host provides one.

#### Scenario: Made in a cloud sandbox
- **WHEN** a design is registered in Claude Code on the web
- **THEN** the version records host `claude-code-cloud`, the repository and the branch

### Requirement: History

`get_feima_design_history` SHALL list a design's versions newest first, each with its record, the files added, changed or removed, and its check result when it has one.

#### Scenario: Three rounds
- **WHEN** a design was registered, checked and edited twice
- **THEN** the history lists its versions in order with what changed in each

### Requirement: Restore

`restore_feima_design_version` SHALL write a chosen version back as the current design and save that as a new version with step `restore`. Comments added after the restored version SHALL be kept.

#### Scenario: Undo a restore
- **WHEN** a design is restored to an earlier version and then restored to the version before the restore
- **THEN** the design is back as it was before the first restore

### Requirement: Retention

The kit SHALL keep the first version, every version with a note, and the latest 50 versions of each design (configurable), and SHALL remove stored files only when no kept version uses them.

#### Scenario: Pruning keeps named versions
- **WHEN** a design has 80 versions and version 10 has the note "sent to client"
- **THEN** after pruning, versions 1, 10 and 31 to 80 remain
