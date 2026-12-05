# Libraries

A library is where your designs are kept. Feima Design indexes one folder, so you can find a design again, see its earlier versions and bring designs in from other folders. The folder can be on your computer or in a GitHub repository you own.

This guide covers the idea, the recommended structure and how to use a library day to day. The [library format reference](../reference/library-format.md) lists every file and field.

Nothing changes until you want it to. The agent never asks about libraries before your first design. At most it offers one at the end of a design, once.

## The idea

**A library is a designs folder with a marker file in it.** The marker is `feima-library.json`. Any designs folder the kit already uses can carry it, so a library forms where your designs already are, and no file moves:

| You work in | Designs folder | Becomes a library |
|---|---|---|
| Claude Desktop Chat without a folder | `~/Documents/Open Design` | From the start, named **My designs** |
| Claude Desktop with a connected folder | `Open Design/` in that folder | When you ask, or say yes to the offer |
| Claude Code, Codex, VS Code, the CLI | `.open-design/` in the repository | When you ask, or say yes to the offer |
| A repository of its own, for designs only | The repository's root | When you ask to keep your designs in GitHub |
| The hosted server | The project | Always; each project is its own library |

A library holds three kinds of thing:

- **Designs:** each in its own folder, with its entry file (`welcome.html`), its manifest and everything it uses.
- **Records:** the library's own collections, in fixed folders. These are design systems, the documents designs were built from, photo sets and your portfolio.
- **Library state:** the index and every design's versions, under `.feima/`.

Rules that hold everywhere:

- **Everything a library needs is inside its folder.** Designs refer to their images and fonts by relative paths inside the library, never outside it. That is what lets a library move as one folder or live in git.
- **Every design has a stable id.** It is written once, when the design is first registered. Rename or move the design's folder and it stays the same design, with the same versions and comments.
- **Libraries are peers.** A library never contains another library. Designs move between libraries by copying, and the copy remembers where it came from.
- **The index is derived.** `.feima/index.json` is rebuilt from the manifests whenever it is missing or stale. It is never the only copy of anything.
- **You can have several libraries, with one default.** Your list of libraries is kept per user, outside any library, in `~/.config/open-design/libraries.json`.

The kit looks for libraries only in a few places:

- the libraries on your list;
- the folders it has used;
- the usual design folders (`~/Documents/Open Design`, `~/Open Design` and your default design folder);
- the folders your app connects.

It never searches your disk.

## The recommended structure

The kit reads designs in any structure, so a library you already have works as it is. For a library you want to keep for years, move between computers or keep in git, use this layout. It is the one the kit writes by default:

```
Bloom designs/                          the library (the designs folder)
  feima-library.json                    the marker: id, name, storage, settings
  .gitignore                            written by the kit: derived and large files
  bloom-app/                            a product
    onboarding/                         a group: a flow, a feature, a campaign
      welcome/                          a design
        welcome.html                    its entry
        welcome.html.artifact.json      its manifest, with its id
        welcome.html.comments.json      its comments (and welcome.html.comments/ for crops)
        assets/                         every image, font and video it uses
        exports/                        PDFs and images (not in git)
      sign-up/
        sign-up.html …
  coffee-poster/                        a design with no product, at the top
    coffee-poster.html …
  design-systems/                       records: custom design systems
    bloom/DESIGN.md, tokens.css
  sources/                              records: documents designs were built from
  photos/                               records: imported photo sets
  portfolio/                            records: your portfolio projects
  .feima/
    index.json                          the index (not in git)
    versions/designs/<id>.json          each design's version list
    versions/objects/                   stored copies of files (not in git)
    cache/                              throwaway copies (not in git)
  .checks/                              check screenshots (not in git)
```

### Rules for the structure

1. **One folder per design, named like its entry.** `welcome/welcome.html` keeps a design's manifest, comments, assets and exports together. You can move, copy or delete a design by moving one folder.
2. **Products and groups as folders, at most two levels.** Tell the agent the product ("another screen for the Bloom app, onboarding") and new designs go under `<product>/<group>/<design>/`. The index reads the product and group back from the path, so a library you move keeps its grouping without any extra file.
3. **A design with no product sits at the top level** in its own folder. When a product appears later, move the folder under it. The id keeps it the same design.
4. **Records live only in their folders.** `design-systems/`, `sources/`, `photos/`, `portfolio/` and `.feima/` are reserved. A design can't be saved inside them, and the kit refuses to register one there.
5. **Nothing outside the library.** A design that uses `../../Pictures/photo.jpg` gets a warning when it is registered. Copy the file into the design's `assets/`, and the agent offers to do this for you.
6. **Portable names.** Use lowercase words with hyphens (`sign-up`, not `Sign Up!`). The kit warns about names that only differ by case, characters Windows or S3 refuse, names ending in a dot or space, and reserved Windows names such as `con`. Those names break when the library moves to another system or into git.
7. **Generated files stay out of git.** The kit writes `.gitignore` when it makes a library, so it applies before the library ever goes into a repository. The ignored files are:
   - exports;
   - check screenshots;
   - the index and caches;
   - the version store's file copies, which git already holds as commits.

   Everything else is source and belongs in git.
8. **One library per GitHub repository.** A repository of its own (managed mode) holds one library at its root. An app's repository (follow mode) holds one library in `.open-design/`.

## Using a library

| Say | What happens |
|---|---|
| "Set up a library here" | This folder's designs folder becomes a library in place. No file moves. |
| "Add this to my library" | The design is copied into your default library with its comments, assets, sources and custom design system. The original stays. |
| "Gather my designs" / "Where are my designs?" | The agent lists designs that aren't in any library, by folder, newest first, and offers once to bring them in. |
| "Review all the designs in this workspace" | A summary in seconds from saved checks and comments: how many designs, which have errors, which were never checked, which have open comments. Then the agent offers the preview's list, or checks for the ones that need it. This works in any folder, library or not. |
| "Find my coffee poster" | The agent searches this library first, then your others, and says which library each design is in. |
| "Another screen for the Bloom app" | If Bloom app is in one of your libraries, the agent works there and says so in one sentence at the start. |
| "What changed?" / "Go back to yesterday's version" | History and restore. See [Versions](#versions). |
| "Call this one *sent to client*" | Names the latest version, which is then always kept. |
| "Keep my designs in GitHub" | The library moves to, or connects to, a GitHub repository. See [Keep a library in GitHub](#keep-a-library-in-github). |
| "Not now" (to the offer) | No offer in this folder for 30 days, unless you mention another device, app, earlier version or teammate. |
| "Always" (to the offer) | Later designs made elsewhere are copied into that library by themselves; the agent only mentions it. |

The closing offer comes only:

- **When this folder isn't in a library**, and it is the second finished design here, or you mention another device, another app, an earlier version or a teammate, or you have designs in other folders: "Want me to keep your designs in a library?".
- **When you have a library and the new design isn't in it:** "Add this to your library My designs?".

In the [browser preview](browser-preview.md#your-designs), a library shows its name and storage, groups designs by product and group, and lists Recent designs across your libraries. A design with versions gets a **History** panel.

## Versions

In a library, every time a design is saved, checked, exported or published and something changed, the kit saves a version. A version records:

- what changed;
- the check result;
- where it was made: the app, the folder, the repository and branch, and a session link in Claude Code on the web.

Exporting without a change doesn't add a version; it is noted on the latest one.

Restoring saves a new version, so a restore can be undone, and comments added since are kept. Named versions are always kept. Otherwise the kit keeps the first version and the latest 50; set `keepVersions` to keep more or fewer.

Files are stored once by their content, so a version that changes one image doesn't copy the rest.

## Copy designs between libraries

Copying is the only way designs cross between libraries.

- A copy keeps its id and records where it came from (`metadata.origin`: the path, the repository and commit, and when it was copied).
- The copy brings the design's comments, supporting files, sources, the images it uses and a custom design system, and fixes its paths. Images from outside the design folder are copied into `assets/`.
- Copying the same design again later saves a new version of it, not a second copy.
- A different design with the same name gets a suffix (`poster-2/`).
- Nothing is kept in sync afterwards.

For a code repository, keep the designs where they are instead: ask to make the repository's `.open-design/` a library in place.

## Move a whole library

A library is one folder with relative paths only, so moving it is moving the folder.

- **To another place on the same computer:** move or rename the folder, then open it once from the agent ("set up a library here" in the new place, or make any design there). The kit finds the marker, recognises the library by its id and updates your list to the new path. Ids, versions, comments and records come along. The index is rebuilt.
- **Out of a code repository into a library of its own:** move the repository's `.open-design/` folder to where you want it (for example `~/Documents/Bloom designs`). It keeps the same id, versions and grouping. Before the move, check that its designs use nothing outside `.open-design/`; registration warnings name any that do.
- **Into a code repository:** move the library folder to the repository's `.open-design/`. The kit treats the repository as the library's workspace.
- **To another computer:** use git (below), or copy the whole folder, including `.feima/`, with any file-sync tool. Without `.feima/versions/objects/`, earlier versions can't be restored on that computer, although their list is still there.
- **To a different name:** change `name` in `feima-library.json`. The id stays, and your list picks up the new name the next time a design is saved there.

Keep one copy of a library per computer. Two folders with the same library id on one computer confuse the list, which then follows whichever was opened last. To start a new library from an old one, ask the agent to copy designs into a new library instead of duplicating the folder.

## Keep a library in GitHub

With git as the source of truth, a library reaches every computer and every app through the repository. Ask "keep my designs in GitHub". The kit uses git and your own GitHub sign-in on this computer, and never stores a token.

There are two ways, chosen by where the designs live:

| | Your own design repository (**managed**) | Designs in an app's repository (**follow**) |
|---|---|---|
| For | Designs only, across computers and apps | Designs next to the code they belong to |
| Library sits at | The repository root | `.open-design/` |
| Pull | Fast-forwards when the library opens | Never; you pull |
| Commit | One commit per version, with the design and version in trailers | Design files only, on the branch you're on; never on `main` or another protected branch, where it suggests a branch |
| Push | At the end of a task, after exports and publishes, and on "sync my designs" | Never; you push |
| Turn off commits | Not needed | `commitDesigns: false` in the library's settings |

What goes into git:

- **Committed:** the marker, the `.gitignore`, every design's files, the records folders and the version lists (`.feima/versions/designs/`).
- **Not committed:**
  - exports;
  - check screenshots;
  - the index;
  - caches;
  - the version store's file copies, because each version points at its commit and the kit reads earlier files from git.

### Two computers

When another computer changed a different design, a sync combines the changes by itself.

When another computer changed the same design, the kit never overwrites:

- your version goes to a `conflict/<design>-<computer>-<time>` branch;
- your local copy goes back to what is on GitHub;
- the agent asks which version to keep.

The kit never force-pushes.

### Cloud sandboxes

In **Claude Code on the web** and other cloud sandboxes, designs live in the repository's `.open-design/` and reach you through the session's branch and pull request. The agent reminds you when a design isn't pushed yet, because the sandbox is deleted afterwards.

### Privacy and limits

- Portfolio pictures marked internal never go into git.
- Before a push to a public repository, the kit warns when unlisted pictures would become public.
- Versions saved before a library went into GitHub keep their file copies only on the computer that saved them. Their list travels, but restoring one works only there.
- Git must be installed. Without it, libraries stay folders and the agent says why.

> **On the hosted server:** each project is its own library, with versions. The library tools that reach your computer aren't offered there.

## Your portfolio

Your [portfolio](portfolio.md) lives in the library's `portfolio/` folder. Its projects link the library's designs by id, so a linked design can move or be renamed without breaking the link. To link a design from another library, copy it in first.

## Settings

Settings are read in layers, each overriding the one before, the way Claude Code layers its own:

| Layer | File | Shared |
|---|---|---|
| You | `~/.config/open-design/settings.json` | no |
| Library | `settings` in `feima-library.json` | with everyone using the library |
| Folder | `.open-design/config.json` at the workspace root | no |

These keys can be set in any layer:

- `designSystemId` (named `defaultDesignSystemId` in the library and `activeDesignSystemId` in the folder);
- `keepVersions`;
- `commitDesigns`.

## What a library never does

- Search your disk.
- Move or delete your files without being asked. Linking is in place, and copying keeps the original.
- Write a marker in a plain folder because you made a design there. A folder becomes a library only when you ask, or say yes to the offer. The managed folder and hosted projects are the exceptions.
- Pull, push or switch branches in an app's repository.
- Force-push, or overwrite someone else's change.

## Troubleshooting

- **A library is listed as not found:** the folder moved or was deleted. Open it from its new place once, and the list follows it by id. Or ask the agent to forget it.
- **Two designs with the same id:** a design folder was duplicated by hand. Register reports it; make one a version of the other with "add this to my library", or delete the copy.
- **A design refers to files outside the library:** copy them into its `assets/`, and the agent offers to.
- **A restore says the version's files aren't here:** the version was saved on another computer before the library went into GitHub, or `.feima/versions/objects/` wasn't copied with the library.

See the [tools reference](../reference/tools.md#libraries) for the library tools and the [library format reference](../reference/library-format.md) for every file.
