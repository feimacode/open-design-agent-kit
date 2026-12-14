Roadmap area: Artifact management

## Why

add-artifact-library defines what a library is. This change decides when people meet one, without breaking two earlier decisions. First, clear requests go straight to the work, with no opening questions (PR #194). Second, offers are made once, as a closing next step (offer-artifact-and-link-files). It also covers designs that already exist in no library (orphans) and the case where a new design obviously belongs to an existing library. The flows come from "Bring Claude work into the kit, and let customers pick storage" (4 Dec 2026), sections "Library lifecycle" and "Lessons from how Claude, Codex and VS Code handle sessions".

## What Changes

- **Never ask before the first design.**
- **Desktop's managed folder is a library from the start.** `~/Documents/Open Design` gets a marker named "My designs" and becomes the default library on the per-user list. The agent says it in one sentence ("Your designs are kept in your library at ~/Documents/Open Design"). There is no question and nothing to undo.
- **Library status in replies the agent already reads.** `prepare_feima_design_brief` and `get_feima_design_artifact` return `library: { status: "linked" | "available" | "none", library?, candidates? }`, worked out from the marker walk, the per-user list, the known homes (Default design folder, `~/Documents/Open Design`, `~/Open Design`) and the folders the host reports.
- **A known product goes to its library.** When the brief names a product that a listed library's index has (\"another screen for the Bloom app\"), the brief reply names that library and the agent works there, saying so in one sentence at the start. This is a statement, not a question.
- **Offers at the end, once:**
  - no library here, and this is the second finished design in this folder, or the person mentions another device, another app, an earlier version or a teammate, or orphans exist: offer to set one up;
  - libraries exist but the design isn't in one: "Add this to your library My designs?". With several, list them by name, with an MCP App picker where the host has one;
  - "Always" stores `autoLink` on the per-user list; from then on the agent adds new designs and only mentions it;
  - "Not now" is remembered per folder for 30 days, or until one of the triggers above.
- **Setup tool:** `set_up_feima_design_library` with `kind: "folder"`: pick or make a folder, write the marker, add it to the per-user list, optionally make it the default. (`kind: "github"` comes with add-github-library.)
- **One-time import, as Claude Desktop imports sessions.** The first time the kit runs with this change, and whenever asked ("gather my designs"), it lists orphan designs from the seen-folders list and the known homes, grouped by folder and newest first, and offers once: "Bring 14 designs from 3 folders into My designs?". Designs are copied, the originals stay, duplicates are skipped, and nothing is kept in sync afterwards.
- **Adopting orphans:** `add_to_feima_design_library` either **links in place** (marks the orphan's designs folder as a library; right for a code repo) or **copies in**. A copy brings the entry, manifest, supporting files, comments, sources and a custom design system, rewrites relative paths, sets product and group, records `metadata.origin` (path, repo and commit when known, time), and saves the first version with step `import`. The original stays. After the copy is checked, the agent offers to remove it.
- **Duplicates:** a design whose id is already in the library becomes a new version of it, not a second copy. A different design with the same name gets a suffix.
- **Skills:** the lifecycle rules in the shared voice and overview skills (no question first; one closing offer; the import offer), with routing for "set up a library", "where are my designs", "gather my designs" and "keep my designs in GitHub" (the last goes to add-github-library once it exists).

## Capabilities

### New Capabilities
- `library-lifecycle`: when libraries are created and offered, library status, product routing, setup, one-time import and adopting orphans.

### Modified Capabilities
None.

## Impact

- `packages/core`: `library/status.ts`, `library/adopt.ts` (link, copy, rewrite, origin, de-duplication), managed folder marker.
- `packages/mcp-server`: status in the brief and artifact replies; `set_up_feima_design_library`, `add_to_feima_design_library`; the import offer state in the per-user store.
- Content: voice and overview skills, routing region (with the routing test), the new and design-flow prompts' closing steps.
- Docs: Libraries guide (getting started, import, adopt), Claude Desktop guide.
- Depends on add-artifact-library, and on add-library-versions for the `import` version.
