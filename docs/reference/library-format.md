# Library format

Every file a [library](../guides/libraries.md) holds and every file the kit keeps about libraries per user, with their fields. All paths inside a library are relative to the library's folder and use forward slashes. The only absolute paths are in the per-user files, which never travel with a library.

## The library folder

The library is the designs folder that holds `feima-library.json`: `.open-design/` in a repository, `Open Design/` in a connected folder, `~/Documents/Open Design`, or the root of a design repository. Its workspace (where designs are registered from) is the folder's parent for `.open-design/` and `Open Design/`, and the folder itself otherwise.

| Path | What it is | In git |
|---|---|---|
| `feima-library.json` | The marker. See [Marker](#marker). | yes |
| `.gitignore` | Written when the library is made. See [What stays out of git](#what-stays-out-of-git). | yes |
| `<product>/<group>/<design>/` | The default place for a design with a product. | yes |
| `<design>/` | The default place for a design without one. | yes |
| `design-systems/<id>/` | Custom design systems (`DESIGN.md`, `tokens.css`). Reserved. | yes |
| `sources/` | Documents designs were built from, copied in with them. Reserved. | yes |
| `photos/<set>/` | Imported photo sets. Reserved. | yes |
| `portfolio/` | Portfolio projects, facts and pictures. Reserved. | yes, except pictures marked internal |
| `.feima/index.json` | The index. See [Index](#index). | no |
| `.feima/versions/designs/<id>.json` | One design's versions. See [Versions](#versions). | yes |
| `.feima/versions/objects/<aa>/<sha256>` | Stored file copies, by content. | no |
| `.feima/cache/` | Throwaway copies, such as a version shown in the browser preview. | no |
| `.checks/` | Saved check runs and their screenshots. | no |

A library never contains another library: making a library inside one, or above one, is refused, and so is registering a design in a nested one. The kit reads designs in any structure; the default places are only defaults.

## A design's folder

| File | What it is |
|---|---|
| `<name>.html` (or `.svg`) | The entry. |
| `<name>.html.artifact.json` | The [manifest](artifact-manifest.md), with the design's `id`. The kit takes a design's location from where this file is, not from its `entry` field. |
| `<name>.html.comments.json`, `<name>.html.comments/` | Comments and their crops. |
| `assets/` | Images, fonts and video the design uses, including files copied in from outside the library. |
| other files | Supporting files listed in the manifest's `supportingFiles`, relative to this folder. |
| `exports/` | PDFs, images and slide files. Not in git. |

## Marker

`feima-library.json`:

| Field | Type | Meaning |
|---|---|---|
| `formatVersion` | number | `1`. |
| `id` | string | `lib_` and a ULID. Written once; the same in every copy and clone. |
| `name` | string | Shown to people ("My designs"). Can be changed. |
| `layout` | `hidden` \| `visible` | How the folder was found: `.open-design/` is `hidden`, `Open Design/` and the managed folder are `visible`. |
| `backend` | object | `{ "kind": "folder" }` or `{ "kind": "github", "repo": "owner/name", "branch": "main", "path"?: "…" }`. |
| `gitMode` | `managed` \| `follow` | GitHub libraries: managed for a design repository, follow for an app's repository. |
| `settings` | object | `defaultDesignSystemId`, `keepVersions`, `commitDesigns`. See [Settings](#settings). |
| `createdAt` | ISO date | When the library was made. |

```json
{
  "formatVersion": 1,
  "id": "lib_01JEXAMPLE0000000000000000",
  "name": "Bloom designs",
  "layout": "visible",
  "backend": { "kind": "github", "repo": "me/bloom-designs", "branch": "main" },
  "gitMode": "managed",
  "settings": { "defaultDesignSystemId": "user:bloom", "keepVersions": 100 },
  "createdAt": "2026-12-04T10:00:00.000Z"
}
```

## Design ids

A design's id is a ULID in its manifest's `id`, written on the first register and kept by every later write, including the VS Code extension's. Copying a design into another library keeps its id and adds `metadata.origin`:

| Field | Meaning |
|---|---|
| `path` | Where it was copied from (absolute, for your information only). |
| `label` | A short name for that place. |
| `repo`, `commit` | The repository and commit, when the source was in git. |
| `copiedAt` | When. |
| `fromLibrary` | The source library's id, when it was in one. |

The same id twice in one library means a duplicated folder; register reports it.

## Index

`.feima/index.json` is rebuilt from the manifests and record folders when it is missing, when a manifest is newer, or when the set of designs changed. A copy is cached per user in `~/.config/open-design/library-index/<library id>.json` for Recent and for searching other libraries without opening them.

| Field | Meaning |
|---|---|
| `libraryId`, `libraryName`, `libraryRoot`, `builtAt` | Which library and when. |
| `records[]` | One per design, design system, source, photo set and portfolio project. |
| `duplicateIds[]` | Ids found on more than one manifest. |

Each record has `id`, `kind` (`design`, `design-system`, `source`, `photo-set`, `portfolio-project`), `title`, `path` (library-relative) and `updatedAt`. Design records add these fields:

- `designKind`;
- `product` and `group`;
- `collectionId` and `explorationId`;
- `designSystemId`;
- `checkStatus` and `checkErrors`;
- `origin`.

The product and group come from the manifest (`metadata.product`, or `metadata.library`). When the manifest has neither, they come from the path `<product>/<group>/<design>/<entry>`: `bloom-app/onboarding/…` reads as **Bloom app** and **Onboarding**. Portfolio records add `role`, `privacy`, `tags` and the linked `designs`.

## Versions

`.feima/versions/designs/<id>.json` holds `designId`, the library-relative `entry`, and `versions[]`, oldest first:

| Field | Meaning |
|---|---|
| `id` | The version's id. |
| `parent` | The version it was made from. |
| `createdAt` | When. |
| `step` | `register`, `check`, `export`, `publish`, `restore` or `import`. |
| `note` | The name you gave it ("sent to client"). Named versions are always kept. |
| `place` | `host` (the app), `folder`, `repo`, `branch`, `commit`, `session` (a Claude Code on the web link). |
| `files` | Library-relative path → SHA-256 of the content. |
| `check` | `errors` and `warnings` of the check that went with it. |
| `events[]` | Later steps that changed nothing (an export, a passing re-check). |
| `commit` | GitHub libraries: the commit that holds this version. |

A file's content is stored once under `objects/` by its hash. Retention keeps the first version, every named version and the latest `keepVersions` (default 50); pruning removes only objects no kept version uses. In a GitHub library, `objects/` stays out of git and the kit reads an earlier file from the version's `commit` instead.

## What stays out of git

The `.gitignore` the kit writes when it makes a library:

```
# Feima Design library: derived or large files stay out of git
.feima/index.json
.feima/cache/
.feima/versions/objects/
.checks/
exports/
**/exports/
```

The kit only adds missing lines and never removes yours. Portfolio pictures marked internal are added by name when the library is in a managed GitHub repository.

## Names

Register warns (`library-name-portable`) about a path segment that:

- has a character Windows or S3 refuse (`< > : " | ? * \` or a control character);
- ends with a dot or a space;
- is a reserved Windows name (`con`, `prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9`);
- differs from a neighbour only by case.

It also warns (`library-outside-path`) about files outside the library, and refuses (`library-reserved-folder`) an entry inside a reserved folder. New design folders get lowercase, hyphenated names.

## Per-user files

These live in `~/.config/open-design/` (or `$XDG_CONFIG_HOME/open-design/`) and never travel with a library.

| File | What it holds |
|---|---|
| `libraries.json` | `default` and `autoLink` (library ids), and `libraries[]` of `{ id, name, path, workspaceRoot, addedAt, lastUsedAt }`. A library is matched by id first, so a moved folder updates its `path` the next time it is opened. |
| `seen.json` | Folders where designs were made outside any library, with their design ids, "not now" until when, and which designs already had an offer. |
| `library-index/<id>.json` | The cached index of each library. |
| `settings.json` | Your settings layer. |

## Settings

| Key | Where | Meaning |
|---|---|---|
| `designSystemId` | `settings.json` | The design system new designs start with. In the marker: `defaultDesignSystemId`; in `.open-design/config.json`: `activeDesignSystemId`. |
| `keepVersions` | any layer | Versions kept besides the first and the named ones. Default `50`. |
| `commitDesigns` | any layer | Follow mode: `false` stops the kit committing design files. |

Layers apply in this order, each overriding the one before:

1. You: `settings.json`.
2. The library: `settings` in the marker.
3. The folder: `.open-design/config.json` at the workspace root.

## Moving checklist

A library moves cleanly when:

- `feima-library.json` and `.feima/versions/designs/` go with it, and `.feima/versions/objects/` too, unless the library is in git;
- no design refers to a file outside the library, so register shows no `library-outside-path`;
- names are portable, so register shows no `library-name-portable`;
- only one copy of the library is opened on each computer.

The index, caches and the per-user list need nothing: they are rebuilt or updated by id.
