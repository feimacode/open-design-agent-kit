Roadmap area: Artifact management

## Why

Every workspace is an island today. Claude Code, Codex, Copilot and VS Code put designs in `.open-design/` inside whatever folder was opened. Desktop Chat with a folder uses a visible `Open Design/`, and Desktop without a folder uses `~/Documents/Open Design`. A design made in one place can't be found from another, there is no history, and the preview can't show "recent elsewhere" (both were left out of improve-preview-navigation for that reason). The Feima cloud library is delayed: it needs server resources and we are not ready ("Bring Claude work into the kit, and let customers pick storage", 4 Dec 2026). So the library has to be a concept the person sets up on storage they own, a local folder first and a GitHub repo next (add-github-library).

This change is the foundation the other library changes build on: add-library-versions, add-library-lifecycle, add-library-preview-views, portfolio-in-library and add-github-library.

## What Changes

- **A library is a designs folder with a marker.** `feima-library.json` (id, name, layout, backend, format version) sits in the designs folder itself: `.open-design/`, `Open Design/` or the managed `~/Documents/Open Design`. Every existing layout becomes a library without moving a file. The workspace stays what it is: the folder a session runs in. A library is found by walking up from the workspace (and from the designs folder inside it) to the first marker. Libraries never nest.
- **Layout is a library setting.** `layout: "hidden" | "visible"` replaces the guesswork in `packages/mcp-server/src/layout.ts`. Hidden: exports in `<design>/exports/`, as in CLI and VS Code. Visible: exports beside the design with readable names, as desktop-visible-design-folder does. Every host reads both, so a library made in Desktop opens in VS Code unchanged.
- **Kit state lives under the library,** in `.feima/`: the derived index, caches and the library's active design system. The workspace-root `.open-design/config.json` that Desktop writes today becomes the folder-only settings layer and a pointer to the library.
- **Stable design ids.** Every manifest gets an `id` (a ULID), written on first register and kept through moves and renames. The index follows ids, not paths. A design whose folder was moved by hand is re-indexed, not treated as new.
- **Four settings layers,** lowest wins, as in Claude Code: user (`~/.config/open-design/settings.json`), library (`feima-library.json`, shared with anyone using the library), folder (`.open-design/config.json` at the workspace root, never shared), and org-managed later.
- **A per-user store,** like `~/.claude/projects`: `~/.config/open-design/libraries.json` lists the person's libraries with one default, plus the folders where the kit has written designs (`seen.json`) and a cached index per library. Nothing is crawled.
- **A derived index,** `.feima/index.json`, rebuilt from manifests (designs) and records (design systems, sources, photo sets, portfolio projects): id, kind, title, product, group, entry, updated time, check status. It is safe to delete. It is not called `library.json`, because the portfolio already uses that name.
- **Register-time rules,** each with a finding and a suggested fix: everything a design uses must be inside its library (relative paths), names must work on Windows, S3 and GitHub (no case-only clashes or reserved characters), and nothing may be registered inside a reserved folder (`.feima/`, `design-systems/`, `sources/`, `photos/`, `portfolio/`).
- **Default layout for new designs:** `<product>/<group>/<design>/` when a product is known, `<design>/` otherwise, as today. This is only a default; the kit reads any structure.
- **Tools:** `list_feima_design_libraries` (the per-user list, which library this workspace is in, and the default) and `find_feima_design_designs` (search the index of one library or all listed ones by title, product, kind or time).

Not in this change: versions (add-library-versions), setup and import flows (add-library-lifecycle), preview views (add-library-preview-views), portfolio records (portfolio-in-library), git (add-github-library). The hosted gateway keeps its 7-day projects; they are not libraries.

## Capabilities

### New Capabilities
- `artifact-library`: what a library is, its marker, layout, state, settings layers, per-user store, index, rules and the list and find tools.

### Modified Capabilities
None in the main specs: the layout and workspace behaviour live in unarchived changes (desktop-visible-design-folder, add-folderless-chat-support), so the library's behaviour is stated in the new capability.

## Impact

- `packages/core`: new `library/` (marker, discovery, settings layers, per-user store, index builder, rules), manifest `id`, `vendored/artifactCreate.ts` (id on register), collection and exploration scans read the index.
- `packages/mcp-server`: `layout.ts` and `env.ts` read the library's layout; `store.ts` moves state under `.feima/`; the two new tools; register replies carry rule findings.
- `packages/vscode`: reads the marker; `openDesign.outputDirectory` stays as the default designs folder for new libraries.
- `packages/cli`: `preview`, `export` and `init` find the library by marker.
- Docs: a new "Libraries" guide, artifact manifest reference (`id`), settings reference (layers), tools reference.
- Migration: none needed. A designs folder becomes a library in place, with the layout it already has, when the person sets one up or accepts the closing offer; the managed folder is one from the start.
