## Context

Today `contentIndex.ts` merges community entries from a folder only VS Code fills (`communityContent.ts`, a tarball of awesome-open-design at a tag). `remixExample` copies from `assetsRoot`. The gallery is a static site; `gallery.json` lists its items. `ci.yml` runs on every pull request, and `check:examples` already checks changed examples.

## Goals / Non-Goals

**Goals:** a merged community design is remixable everywhere within one site build, with no kit release; packages stay the same size; every design has one named, verified creator.

**Non-Goals:** a database, sign-in, or a submission form.

## Decisions

**1. Layout.**

```
community/
├── LICENSE                     CC BY 4.0
├── levels.json                 maintainers only: featured, link-only, removed
├── creators/<github-id>.json   slug, login, name (more in add-creator-profiles)
└── designs/<slug>/
    ├── design.json
    ├── index.html
    ├── IMAGES.md
    └── assets/
```

`design.json`: `title`, `description`, `kind`, `tags`, `creatorId`, `licence`, `brief` (at most 500 characters), `lineage` (see `add-remix-credit`), `submitted`. The id is `community:<slug>`. The prefix means a community design can never take the id of one of ours.

There is no `SKILL.md`. The old format let a contributor write instructions that an agent would follow in someone else's session. A short brief shown as data does the job.

**2. Ownership is the pull request's author.** The event gives the author's numeric id, so CI needs no token or API call. The plan first allowed naming a co-author too. A `Co-authored-by` line can be written by anyone, so it can't prove consent. For someone else's design, that person comments on the pull request to agree, and a maintainer adds the `creator-confirmed` label, which only maintainers can set. Phase 2's form will use the same label.

**3. Levels live in one maintainer-owned file.** A level inside `design.json` could be raised by its own creator. A design not named in `levels.json` is *listed* if its check has no errors, else *link-only*. Featured needs the critic's `ship` verdict as well. The full gallery-grade record (panel score) isn't asked of contributors; that would make one person's scoring the bottleneck for every submission.

**4. The site serves the index and the files.** The build writes `community/index.json` (id, title, description, kind, tags, level, creator, licence, lineage, thumbnail, brief, and each file's path, size and SHA-256) and copies the files. The kit fetches the index at most once a day and a design's files when it is used. A copy of the index ships in the content package for offline listing.

- Alternative: fetch from GitHub at a pinned commit. Files can't change underneath an index, but a removed design stays available to every installed kit, and new designs wait for a release.
- The hash guards against damaged or mismatched files, not against someone who controls the site: index and files share an origin. If a hash doesn't match, the kit refreshes the index once, then gives up.

**5. Cache** in `~/.feima/community/`, keyed by hash, at most 200 MB, least recently used removed first. The gateway uses its own temporary storage. VS Code uses the same loader, so it no longer needs its own sync.

**6. Safety.** Community pages run code.
- CI parses the page and refuses network calls (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, dynamic `import()` of a URL), `eval` and `new Function`, encoded scripts, forms that post elsewhere, and any remote file. Font stylesheets from Google Fonts are allowed, as for our examples.
- The gallery and pickers show community pages in a sandboxed frame without `allow-same-origin`, plus a content-security policy with no `connect-src`, so a call CI missed still fails.
- CI runs on `pull_request` with a read-only token and no secrets. It must never move to `pull_request_target`.
- These catch carelessness and common tricks. The maintainer's review of the code remains part of merging.

**7. Order in the grid.** Featured designs first, ours and the community's together in the order the maintainer sets. Then listed community designs, newest first, then our listed examples. New work gets seen while the community is small; revisit once community designs pass about 60.

**8. Size.** 400 KB of pictures and 1 MB in total per design, the same picture budget as our gallery-grade examples. The folder is outside every published package. 500 designs at the limit would add 500 MB to the repository, so revisit where files are stored at 150 MB.

## Risks / Trade-offs

- **CC BY asks remixers to give credit**, which our own examples don't. A user could miss that. → The kit says so when remixing and keeps the credit in the file (`add-remix-credit`).
- **A creator can't take back a licence** for copies already made. → The guide says this before anyone submits; removal takes the design off the gallery and out of the index.
- **Pull requests shut out designers who don't use git.** → The agent does the git steps through the share tool; a form is phase 2.
- **Review time.** → CI answers the mechanical questions. If more than ten submissions wait over a week, slow outreach before lowering the bar.
- **awesome-open-design entries are MIT and may lack a clear creator.** → Move only entries whose author is known from their pull request, keep their original licence in `licence`, and leave the rest with a note.
