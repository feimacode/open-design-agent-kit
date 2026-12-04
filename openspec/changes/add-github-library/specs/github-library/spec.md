## ADDED Requirements

### Requirement: Set Up A GitHub Library

`set_up_feima_design_library` with `kind: "github"` SHALL connect an existing repository, create a private one, or turn a folder library into a repository, and SHALL record `storage` (repo, branch, path) and `gitMode` (`managed` or `follow`) in the marker. Tokens SHALL NOT be stored in the library or the per-user list.

#### Scenario: New private repo
- **WHEN** the person asks to keep My designs in GitHub and is signed in with `gh`
- **THEN** a private repository is created, the library is pushed to it, and the marker records the repo and `gitMode: managed`

### Requirement: Managed Git

In a `managed` library the kit SHALL fast-forward on open, commit each saved version, and push at the end of a task, on export and on publish. When fast-forward fails it SHALL say so and keep working locally. Commits made offline SHALL be pushed later.

#### Scenario: Second computer
- **WHEN** a design was saved and pushed on one computer and the library is opened on another
- **THEN** the second computer's library has the design and its versions after the fast-forward

### Requirement: Conflicts Never Overwrite

The kit SHALL NOT force-push. When a push is rejected and the remote changes touch different designs, the kit SHALL rebase and push. When they touch the same design, it SHALL push the local work to a `conflict/<design>-<host>-<time>` branch and tell the person, who chooses a version.

#### Scenario: Same design changed on two machines
- **WHEN** a design is edited offline on two computers and both push
- **THEN** the second push goes to a conflict branch, the main branch keeps the first, and the person is told both exist

### Requirement: Follow The Person's Git

In a `follow` library the kit SHALL NOT pull, push or switch branches. It SHALL commit only paths inside the designs folder, on the current branch, and only when `commitDesigns` is on. On the default or a protected branch it SHALL suggest a branch once instead of committing.

#### Scenario: Design in an app repo on a feature branch
- **WHEN** a design is saved in a repo's `.open-design/` on branch `feature/onboarding`
- **THEN** one commit with only `.open-design/` paths is added to that branch and nothing is pushed

#### Scenario: On main
- **WHEN** a design is saved in a repo's `.open-design/` while `main` is checked out
- **THEN** no commit is made and the agent suggests a branch once

### Requirement: What Is Committed

A GitHub library SHALL get a default `.gitignore` that excludes the derived index, caches, check screenshots and `exports/`, and SHALL commit manifests, entries, supporting files, comments and version records. Version records SHALL point at commits instead of keeping a second copy of committed files.

#### Scenario: Export not committed
- **WHEN** a design is exported to PDF in a GitHub library
- **THEN** the PDF is not committed and the version record notes the export

### Requirement: Cloud Sandboxes

In a cloud sandbox host the kit SHALL use the repository's workspace library, say at the end of a design that it reaches the person through the session's branch or pull request, and warn when that work is not pushed.

#### Scenario: Claude Code on the web
- **WHEN** a design is finished in Claude Code on the web with unpushed commits
- **THEN** the closing step says the design is on the session branch and warns that it is not pushed yet

### Requirement: Git Required

When git is not available, the `github` kind SHALL be unavailable and the setup tool SHALL say why; folder libraries SHALL keep working.

#### Scenario: No git
- **WHEN** the person asks for a GitHub library on a computer without git
- **THEN** the tool says git is needed and the library stays a folder library
