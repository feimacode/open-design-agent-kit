## Context

Designs are found today by their sidecar manifest (`<entry>.artifact.json`), wherever they sit, and grouping comes from manifest fields (`collectionId`, `explorationId`, `metadata.product`). Where designs go depends on the host: `.open-design/` (classic) or `Open Design/` (visible, desktop-visible-design-folder), chosen in `packages/mcp-server/src/layout.ts`, and `~/Documents/Open Design` for managed workspaces (`managedWorkspace.ts`). 102 files in `packages/core` read and write files with `node:fs` directly, and checks and exports need real files for Chromium.

## Decisions

### The marker goes in the designs folder, not the workspace root

| Option | Why not (or why) |
|---|---|
| Marker at the workspace root | A code repo would become "the library", mixing source code and designs, and Desktop's connected folders (someone's own documents) would need a marker beside their files. |
| A new dedicated folder | Every existing designs folder would have to move. |
| **Marker in the designs folder** (chosen) | `.open-design/`, `Open Design/` and the managed folder are already exactly the set of designs. Nothing moves, code and designs stay apart, and the person's own files are untouched. |

### The tools keep working on files; the library sits at the edges

Routing every read and write through a storage interface would touch 102 files and still need real files for rendering. Instead, a library decides where the working folder is and how versions are saved (add-library-versions, add-github-library). The tools are unchanged apart from reading the layout and state paths from the library.

### Ids are ULIDs written once

A ULID sorts by creation time and needs no coordination, which suits libraries copied between machines. It is written on the first register and never changed. A copy into another library keeps the id and records `metadata.origin`. Within one library, an id seen twice means a duplicate. The register reply says so and suggests making the second a version (add-library-lifecycle).

### The index is derived and lives under `.feima/`

The manifests stay the source of truth. The index is a cache for speed and for listing across libraries, so it can be rebuilt any time and kept out of git (add-github-library). It is `.feima/index.json`, not `library.json`, because the portfolio already uses `portfolio/library.json`.

### Settings layers mirror Claude Code

User, library (shared), folder (never shared), and managed later. Today's `.open-design/config.json` holds the active design system for a folder, so it becomes the folder layer without changing its meaning. A library's default design system goes in `feima-library.json`, so everyone using a shared library starts with the same style.

## Risks / Trade-offs

- **Two places with the name `.open-design`.** In Desktop's visible layout the workspace root has a hidden `.open-design/` (state) and a visible `Open Design/` (the library). The docs show both. Only the visible one is the library.
- **The per-user store goes stale** when folders move. Each entry is checked when it is listed; missing folders are shown as "not found" and can be removed. They are never silently forgotten.
- **Nested markers.** A library copied into another by hand would nest. Register refuses designs in a nested library and names both markers.

## Open Questions

- Should `find_feima_design_designs` search all listed libraries by default, or only the current one unless asked? Proposed: current first, then others, labelled by library.
