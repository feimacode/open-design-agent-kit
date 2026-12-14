## 1. Store

- [x] 1.1 `core/library/versions.ts`: content-addressed file store and version records under `.feima/versions/`
- [x] 1.2 Save on register, check and export; no version when nothing changed
- [x] 1.3 Host and place detection for the record (host, folder, repo, branch, session link where given)
- [x] 1.4 Retention and pruning (first, named, latest N), safe with shared files

## 2. Tools

- [x] 2.1 `get_feima_design_history` with per-version changes and check result
- [x] 2.2 `restore_feima_design_version`, saved as a new version; comments kept
- [x] 2.3 Gateway: versions inside the hosted project

## 3. Docs and tests

- [x] 3.1 Libraries guide (versions), tools reference, CHANGELOG
- [x] 3.2 Unit tests: de-duplication, no-change export, restore and undo, pruning keeps named versions
