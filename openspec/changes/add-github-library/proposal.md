Roadmap area: Artifact management

## Why

A folder library lives on one machine. People who use the kit on two computers, in Claude Code on the web, or with a teammate need the same designs in each place, and the Feima cloud library is delayed. A GitHub repository can be the source of truth today: the person owns it, picks who sees it, and every agent host can already reach git. There are two different cases. A **user-level library** ("My designs" in its own repo) is the kit's to manage. A **workspace library** (`.open-design/` inside an app's repo) belongs to the person's own git habits, and the kit must not get in their way. The flows come from "Bring Claude work into the kit, and let customers pick storage" (4 Dec 2026), section "GitHub as the source of truth".

## What Changes

- **Setup:** `set_up_feima_design_library` with `kind: "github"` connects an existing repo (clone), creates a private one (with the person's `gh` sign-in or a token), or turns a folder library into a repo. The marker records `storage: { kind: "github", repo, branch, path }` and the library's `gitMode`: `managed` (user-level) or `follow` (workspace).
- **User-level library, kit-managed git (`managed`):**
  - on open: fetch and fast-forward; if that can't fast-forward, say so and keep working on the local copy;
  - each saved version is one commit, with the version record in the message trailer;
  - push at the end of a task or on save, batched; offline commits wait and push later;
  - a push that is rejected is never forced: the kit rebases if the changes don't touch the same design, otherwise it pushes the local work to `conflict/<design>-<host>-<time>` and tells the person, who picks a version with `restore_feima_design_version`.
- **Workspace library, the person's git (`follow`):**
  - no pull, no push, no branch switching;
  - commits only paths inside the designs folder, on the current branch, and only when the setting `commitDesigns` is on (default on, can be turned off);
  - on `main` or a protected branch, suggests a branch once instead of committing.
- **What goes in git:** a default `.gitignore` keeps `.feima/index.json`, caches, check screenshots and `exports/` out; manifests, entries, supporting files, comments and `.feima/versions/` records are committed. Version file blobs are not duplicated in git (git already stores them); the store keeps only records that point at commits.
- **Cloud sandboxes:** in Claude Code on the web, Codex cloud and similar, the library is the repo's workspace library, and designs reach the person through the session's branch and PR. The kit says so when a design is finished and warns when the sandbox branch would be lost unpushed. A design made there can later be copied with origin into the person's user-level clone.
- **Hosted gateway projects are not libraries.** They offer a package download now; a hosted GitHub library (a GitHub App writing to the person's repo) is later.
- **Requirements:** git must be installed; without it the `github` kind is unavailable and the tool says why. The kit never stores a token in the library or the per-user list.

## Capabilities

### New Capabilities
- `github-library`: GitHub storage for a library, the managed and follow git modes, what is committed, conflict handling, cloud sandboxes and requirements.

### Modified Capabilities
None.

## Impact

- `packages/core/library/github.ts` (clone, fetch, commit, push, conflict branch), `.gitignore` template, host detection for sandboxes.
- `packages/mcp-server`: `kind: "github"` in `set_up_feima_design_library`; sync status in library status and `list_feima_design_libraries`; end-of-task push.
- Content: overview skill routing for "keep my designs in GitHub"; closing steps mention pushes and conflicts.
- Docs: Libraries guide (GitHub), Claude Code on the web guide.
- Depends on add-artifact-library and add-library-versions; portfolio-in-library's privacy warning uses its push step.
