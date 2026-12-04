## 1. Core

- [x] 1.1 `core/library/github.ts`: detect git and `gh`; clone, create private repo, convert folder library
- [x] 1.2 Marker `storage` and `gitMode`; default `.gitignore`
- [ ] 1.3 Managed mode: fast-forward on open, commit per version, push at task end, export and publish; offline queue
- [x] 1.4 Rejected push: rebase when designs differ, conflict branch when the same design changed; never force
- [x] 1.5 Follow mode: designs-only commits on the current branch, `commitDesigns` setting, branch suggestion on default or protected branches
- [x] 1.6 Version records point at commits; no second copy of committed files
- [x] 1.7 Cloud sandbox detection and the unpushed warning

## 2. Tools and content

- [x] 2.1 `kind: "github"` in `set_up_feima_design_library`; sync status in library status and `list_feima_design_libraries`
- [x] 2.2 Routing for "keep my designs in GitHub"; closing-step text for pushes, conflicts and sandboxes; regenerate plugin and CLI skills

## 3. Docs and tests

- [x] 3.1 Libraries guide (GitHub), Claude Code on the web guide, tools reference, CHANGELOG
- [x] 3.2 Unit tests with a local bare repo: two clones fast-forward, conflict branch, follow mode on main and on a branch, gitignore, no git
- [ ] 3.3 Live check: user-level library on two machines; workspace library in Claude Code on the web
