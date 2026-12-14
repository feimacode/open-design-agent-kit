Roadmap area: Artifact management

## Why

improve-preview-navigation groups the browser preview's index by product, collection and exploration inside one designs folder. Once designs live in libraries (add-artifact-library) and keep versions (add-library-versions), the preview needs three more things that improve-preview-navigation left out on purpose: the library a design belongs to, designs from other libraries and folders, and a design's history. improve-preview-navigation is being built now, so these come as a separate change on top of it rather than an edit to it.

## What Changes

- **Library header.** When the open folder is a library, the index shows its name, layout and where it is kept (folder, or GitHub repo once add-github-library exists), and groups by library, then product, then group, then the collections and explorations improve-preview-navigation already groups. A folder that is not a library shows "Not in a library" and a "Set up a library" action that asks the agent (it uses Send to agent, like the steering verbs).
- **Other libraries and Recent.** A side list shows the libraries on the per-user list and a "Recent" view built from the per-user cached index: the newest designs from every listed library and seen folder, each with its library name. Opening one from another library opens it read-only with an "Open in its library" note, because the preview server serves one folder.
- **History tab.** The viewer gets a History tab listing the design's versions newest first (time, step, note, host and place), with the files changed and the check result. Clicking a version shows it side by side with the current one. "Restore" asks the agent through Send to agent; the preview never writes a version itself.
- **Status chips.** A row shows a chip when its design came from somewhere else (`metadata.origin`: "Imported from Claude Design", "Copied from ~/repo") and when the library has unpushed commits or conflict branches (GitHub libraries).
- **API.** `/api/artifacts` adds `library`, `product`, `group`, `designId` and `versionCount`; new `/api/libraries`, `/api/recent` and `/api/artifacts/:id/history`, all read-only.

Not in this change: the MCP App, VS Code and hosted viewers (they follow the browser preview later); editing library settings in the preview.

## Capabilities

### New Capabilities
- `library-preview-views`: the preview's library header and grouping, other libraries and Recent, the History tab and origin and sync chips.

### Modified Capabilities
None. `preview-navigation` is still a change in progress; this change builds on it and will be merged into its spec when both are archived.

## Impact

- `packages/core/src/preview` (server routes in `server/previewServer.ts`, index and viewer in `shell/`), reading `.feima/index.json`, the per-user store and `.feima/versions/` through `packages/core/library`.
- Docs: preview guide, Libraries guide.
- Depends on improve-preview-navigation, add-artifact-library and add-library-versions.
