## ADDED Requirements

### Requirement: Bundle Written and Read Without the Server

The sync bundle SHALL also be written by the serverless plugin's `pack.mjs` and read by its `unpack.mjs`, in the same `application/od-sync+json` format, size budget and integrity rules as `publish_feima_design_artifact` with `sync: true` and `restore_feima_design_artifact`.

#### Scenario: Packed by the serverless plugin, restored locally
- **WHEN** a page packed by `pack.mjs` is restored with `restore_feima_design_artifact`
- **THEN** every file SHALL restore with a matching hash

### Requirement: Serverless Pack Within a Restore Budget

`pack.mjs` SHALL pack only the files a restore needs, within a restore budget smaller than the artifact limit, because restoring passes every packed byte through the chat. It SHALL leave out `exports/` and `.checks/`. A file that would take the pack over the budget SHALL be left out and listed in the bundle by path, size and hash, and `unpack.mjs` SHALL report such a file as `needs-attachment`, not as failed.

#### Scenario: A large photo stays out of the pack
- **WHEN** a poster's folder holds its page, styles and a 2 MB photo, and the restore budget is 300 KB
- **THEN** the pack SHALL hold the page and styles and list the photo by path, size and hash
- **AND** restoring SHALL write the page and styles and report the photo as `needs-attachment`

#### Scenario: Exports are made again, not packed
- **WHEN** a design has `exports/poster.pdf`
- **THEN** the pack SHALL NOT contain it
