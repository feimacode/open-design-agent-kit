# library-preview-views Specification

## Purpose

TBD - created by archiving change add-library-preview-views. Update Purpose after archive.

## Requirements

### Requirement: Library Header And Grouping

When the preview's folder is a library, the index SHALL show the library's name, layout and storage, and SHALL group designs by product, then group, then collection or exploration. A folder that is not a library SHALL show "Not in a library" with an action that sends "Set up a library here" to the agent.

#### Scenario: Library with two products
- **WHEN** the preview opens a library holding designs for products Bloom and Atlas
- **THEN** the index shows the library name and a group for each product, each holding its own collections

#### Scenario: Plain folder
- **WHEN** the preview opens a designs folder with no library marker
- **THEN** the index shows "Not in a library" and a Set up a library action

### Requirement: Other Libraries And Recent

The index SHALL list the libraries on the per-user list and a Recent view of the newest designs across listed libraries and seen folders, built from the per-user cached index without scanning the disk. A design from another library SHALL open read-only with a note naming its library.

#### Scenario: Recent across libraries
- **WHEN** the person made one design in My designs today and one in a repo library yesterday
- **THEN** Recent lists both, newest first, each with its library name

### Requirement: History Tab

The viewer SHALL show a History tab listing the design's versions newest first with time, step, note, host, place, files changed and check result. Choosing a version SHALL show it beside the current design. Restoring SHALL go through the agent; the preview SHALL NOT write versions.

#### Scenario: Compare an earlier version
- **WHEN** the person opens History and picks the version noted "sent to client"
- **THEN** that version and the current design appear side by side, and Restore sends the request to the agent

### Requirement: Origin And Sync Chips

A row SHALL show a chip when the design has `metadata.origin`, naming where it came from, and the library header SHALL show unpushed commits and conflict branches when the library is stored in GitHub.

#### Scenario: Imported design
- **WHEN** a design was copied into the library from a repo folder
- **THEN** its row shows a chip naming that folder

### Requirement: Read-Only Library API

The preview server SHALL add `library`, `product`, `group`, `designId` and `versionCount` to `/api/artifacts`, and SHALL serve `/api/libraries`, `/api/recent` and `/api/artifacts/:id/history` read-only.

#### Scenario: History route
- **WHEN** the viewer requests the history of a design with three versions
- **THEN** the route returns three version records newest first and changes no file
