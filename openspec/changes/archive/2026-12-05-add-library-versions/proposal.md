Roadmap area: Artifact management

## Why

A design is refined over many rounds, often across hosts, and today each round overwrites the last. There is no way to see what changed or go back. Version history was left out of improve-preview-navigation until there was a library to keep it in. add-artifact-library provides that library. This change adds versions on the folder backend, in the same shape add-github-library later maps onto git commits.

## What Changes

- **A version per meaningful step.** `register`, `check` and `export` each save a version of the design: its entry, manifest, comments and supporting files, stored content-addressed in `.feima/versions/` (files by SHA-256, plus one small JSON record per version). Identical files are stored once, so a version that changes one line costs one file.
- **What a version records:** id, design id, parent version, time, the step (register, check, export, import, restore), a short note, and where it was made: host (Claude Code, Codex, Copilot, VS Code, Desktop, cloud sandbox, hosted), folder, git repo and branch when there is one, and the chat or session link when the host gives one.
- **No new version for no change.** If nothing differs from the latest version, the step only updates that version's record (for example, adds the export).
- **History tool:** `get_feima_design_history` lists a design's versions, newest first, with what changed (files added, changed or removed, and the check result).
- **Restore:** `restore_feima_design_version` writes a version back as the current design and records that as a new version, so a restore can itself be undone. Comments made since are kept.
- **Retention:** the latest 50 versions per design, plus every version with a note the person gave ("named versions"), plus the first. A setting changes the number. Pruning never removes a file a kept version uses.

Not in this change: the History tab in the preview (add-library-preview-views), git-backed versions (add-github-library), comparing two versions visually (the before and after tools can take a version later).

## Capabilities

### New Capabilities
- `library-versions`: saving, listing, restoring and pruning versions of a design in a folder library.

### Modified Capabilities
None.

## Impact

- `packages/core`: `library/versions.ts` (content-addressed store, records, prune), hooks in register, check and export, host detection for the record.
- `packages/mcp-server`: the two tools; gateway: versions inside the hosted project (kept while the project is kept).
- Docs: Libraries guide (versions), tools reference, CHANGELOG.
- Disk: small for text, larger for designs with big images; pruning and de-duplication keep it bounded.
