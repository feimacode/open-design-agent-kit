## Context

add-artifact-library makes a library a folder with a marker and a per-user list; add-library-versions saves versions under `.feima/versions/`. Agent hosts differ in what git they allow: Claude Desktop and VS Code run the person's own git and sign-ins; Claude Code on the web and Codex cloud work on a fresh clone with a session branch and open PRs; the hosted gateway has no git of the person's at all.

## Decisions

### Two git modes, chosen by the kind of library

| | `managed` (user-level) | `follow` (workspace) |
|---|---|---|
| Whose repo | A repo only for designs | The person's app repo |
| Pull | Fast-forward on open | Never |
| Commit | One per version | Designs paths only, current branch, if `commitDesigns` |
| Push | End of task or save, batched | Never |
| Branch | The library's branch | Whatever is checked out; suggest one on main |

Treating an app repo like a design repo would pull, push and commit in someone's codebase at times they didn't choose. Treating a design repo like an app repo would leave designs stranded on one machine. The marker records the mode, so it doesn't depend on guessing.

### Never force, never silently overwrite

A rejected push means another machine saved first. When the two sides changed different designs, a rebase is safe because designs are separate folders. When they touched the same design, the kit pushes its side to a `conflict/` branch and reports both versions; it does not merge HTML. The person keeps both and chooses.

### Versions and git share the work

Git already stores every committed file, so for a GitHub library the version store keeps records (with the commit) and does not keep a second copy of files that are committed. Uncommitted versions use the content-addressed store as in a folder library until they are committed.

### The kit uses the host's git and sign-in

The kit runs `git` (and `gh` when present to create a repo). It does not ask for or store tokens; when no sign-in works, it says which step to do and keeps the library local until then.

### Cloud sandboxes ride the PR

In a sandbox the session branch is the only way out, so the workspace library in the repo is the natural place, and the PR carries the designs. The kit detects the host (as add-library-versions does for version records) to word its closing step and to warn when the work is unpushed.

## Risks / Trade-offs

- **Large binaries** (exports, photos) bloat a repo. Exports are ignored by default; photos stay, with a note in the guide about Git LFS.
- **Private material in public repos.** portfolio-in-library's warning runs before every push; the setup tool creates private repos by default.
- **Two machines editing the same design offline** produce a conflict branch the person must resolve. That is rare for one person and explicit when it happens.

## Open Questions

- Should `managed` push after every version instead of at the end of a task? Proposed: end of task, plus on export and publish, to keep commits few but never lose a shared result.
