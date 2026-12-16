## ADDED Requirements

### Requirement: Folder Sync Tool for ChatGPT

The hosted server SHALL offer `sync_feima_design_folder` to ChatGPT clients only. It SHALL take a project handle, the folder's file list (`path`, `sha256`, `size`), an optional `bundle` declared in `openai/fileParams`, and optional inline text files. It SHALL answer with `need`, `changedHere` and `missingHere`.

#### Scenario: First sync
- **WHEN** ChatGPT sends a list of three files and no bundle for a new project
- **THEN** the answer SHALL list all three in `need`

#### Scenario: Second round
- **WHEN** one file changed in the sandbox and the bundle carries only that file
- **THEN** the server SHALL write it, and `need` SHALL be empty

#### Scenario: Claude client
- **WHEN** a Claude client lists tools on the hosted server
- **THEN** `sync_feima_design_folder` SHALL NOT be listed

### Requirement: Safe Bundle Unpacking

The server SHALL refuse a bundle entry whose path is absolute, contains `..`, or falls outside the design folder, and SHALL refuse a bundle above the upload size cap or one that would take the project past its quota. Nothing from a refused bundle SHALL be written.

#### Scenario: Path escape
- **WHEN** a bundle contains `../other/index.html`
- **THEN** the sync SHALL fail and name the entry, and no file SHALL change

### Requirement: Exports Flow Down Only

Files under `exports/` and `.checks/` SHALL NOT be requested in `need`. Exports made since the last sync SHALL appear in `changedHere` as download links, and manifests and comments as inline text.

#### Scenario: After an export
- **WHEN** a PDF was exported since the last sync
- **THEN** `changedHere` SHALL include its download link and `need` SHALL NOT include it
