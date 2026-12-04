# Libraries

A library is where your designs are kept: one folder that Feima Design indexes, so you can find a design again, see its earlier versions and bring designs in from other folders. A library can be a folder on your computer or a GitHub repository you own.

Nothing changes until you want it to. The agent never asks about libraries before your first design; at most it offers one at the end of a design, once.

## Getting started

**Claude Desktop Chat without a folder.** Your designs go in `~/Documents/Open Design`, which is a library named **My designs** from the start. The agent says once where your designs are kept. There is nothing to set up and nothing to undo.

**A folder or a code repository.** Your designs go in `.open-design/` (Claude Code, Codex, VS Code) or `Open Design/` (a folder you connected in Claude Desktop). Those folders become libraries where they are, when you ask ("set up a library here") or say yes to the closing offer. The kit writes one small file, `feima-library.json`, in the designs folder, and no file moves.

The closing offer comes only:

- on the second finished design in a folder that isn't in a library, or when you mention another device, another app, an earlier version or a teammate, or when you have designs in other folders: "Want me to keep your designs in a library?";
- when you have a library and the new design isn't in it: "Add this to your library My designs?".

Say **"always"** and later designs made elsewhere are copied into that library by themselves; the agent only mentions it. Say **"not now"** and that folder gets no offer for 30 days, unless you mention another device, app, version or teammate.

When you ask for "another screen for the Bloom app" and Bloom app is in one of your libraries, the agent works there and says so in one sentence at the start.

## What's in a library

```
Open Design/                      a library (or .open-design/, or ~/Documents/Open Design)
  feima-library.json              the marker: id, name, layout, storage
  bloom-app/onboarding/welcome/   <product>/<group>/<design>/ when the product is known
    welcome.html
    welcome.html.artifact.json    the design's manifest, with its id
  coffee-poster/                  any other structure works too
  design-systems/  sources/  photos/  portfolio/   the library's records
  .feima/
    index.json                    the index (rebuilt any time; never the only copy)
    versions/                     every design's versions
```

Every design has a stable id, written once, so renaming or moving its folder keeps it the same design. The folders `.feima/`, `design-systems/`, `sources/`, `photos/` and `portfolio/` hold the library's own records; a design can't be saved inside them. When a design uses a file outside the library (`../../Pictures/photo.jpg`), the kit says so and suggests copying it into the design's `assets/`, so the design travels with the library. Names that only differ by case, or use characters Windows refuses, get a warning.

Your [portfolio](portfolio.md) lives in the library's `portfolio/` folder, and its projects can link the library's designs.

The list of your libraries, with your default, is kept per user in `~/.config/open-design/libraries.json`. The kit only looks for libraries there, in the folders it has used, in the usual design folders (`~/Documents/Open Design`, `~/Open Design` and the default design folder) and in the folders your app connects. It never searches your disk.

## Find a design

Ask "find my coffee poster" or "the Bloom onboarding screens from last week". The agent searches this library first, then your other libraries, and says which library each design is in.

## Versions

In a library, every time a design is saved, checked or exported and something changed, the kit saves a version: what changed, the check result, and where it was made (the app, the folder, the repository and branch, and a session link in Claude Code on the web). Exporting without a change doesn't add a version; it is noted on the latest one.

Ask "what changed?", "go back to yesterday's version" or "the one I sent the client". Restoring saves a new version, so a restore can be undone, and comments added since are kept. Name a version ("call this one *sent to client*") and it is always kept. Otherwise the kit keeps the first version, the named ones and the latest 50; set `keepVersions` in `~/.config/open-design/settings.json` (for you) or in the library's `feima-library.json` settings to keep more or fewer.

## Bring older designs in

Say "gather my designs" or "where are my designs?". The agent lists the designs that aren't in any library, by folder, newest first, and offers once: "Bring 14 designs from 3 folders into My designs?". Designs are copied, the originals stay, duplicates are skipped, and nothing is kept in sync afterwards.

To bring one design in, ask to add it to a library. The copy brings its comments, supporting files, sources, the images it uses and a custom design system, fixes its paths and remembers where it came from. Adding the same design again later saves a new version of it, not a second copy. A different design with the same name gets a suffix (`poster-2/`).

For a code repository, keep the designs where they are instead: ask to make the repository's `.open-design/` a library in place.

## Keep a library in GitHub

Ask "keep my designs in GitHub". The kit uses git and your own GitHub sign-in on this computer (it never stores a token):

- **Your own design repository** (managed): the kit connects or creates a private repository, updates it when it opens the library, saves one commit per version and pushes at the end of a task and after exports. If another computer changed the same design, it never overwrites: your version goes to a `conflict/…` branch and the agent asks which to keep. Changes to different designs are combined by themselves.
- **Designs in an app's repository** (follow): the kit follows your own git. It never pulls, pushes or switches branches; it commits only the design files, on the branch you're on, and on `main` it suggests a branch instead of committing. Set `commitDesigns: false` in the library's settings to stop it committing at all.

Exports, check screenshots and the index stay out of git. Portfolio pictures marked internal never go into git, and before a push to a public repository the kit warns when unlisted pictures would become public.

In **Claude Code on the web** and other cloud sandboxes, designs live in the repository's `.open-design/` and reach you through the session's branch and pull request. The agent reminds you when a design isn't pushed yet, because the sandbox is deleted afterwards.

Git must be installed; without it, libraries stay folders and the agent says why.

> **On the hosted server:** each project is its own library, with versions; the library tools that reach your computer aren't offered there.

## Settings

Settings are read in layers, each overriding the one before, as Claude Code layers its own:

| Layer | File | Shared |
|---|---|---|
| You | `~/.config/open-design/settings.json` | no |
| Library | `settings` in `feima-library.json` | with everyone using the library |
| Folder | `.open-design/config.json` at the workspace root | no |

`designSystemId` (in the library: `defaultDesignSystemId`; in the folder: `activeDesignSystemId`), `keepVersions` and `commitDesigns` can be set in any layer.

See the [tools reference](../reference/tools.md#libraries) for the library tools.
