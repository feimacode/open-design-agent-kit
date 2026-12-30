# Local content overlay

Extension-owned content layered on top of the vendored upstream catalog.
Upstream files under `assets/open-design/` are never hand-edited. Everything
the extension adds lives here instead:

- `skills/<id>/SKILL.md`: extension-authored skills, in the same frontmatter
  shape as upstream skills. They are copied into `assets/open-design/skills/`
  by `scripts/apply-local-overlay.mjs`, which `npm run sync` runs
  automatically after the upstream copy. An id that collides with an upstream
  skill or design template fails the sync.
- `overview/SKILL.md`: the overview skill (`feima-design`) for the Claude and
  Codex plugins, with `local-only` / `hosted-only` regions.
- `prompts/<name>.md`: hand-written, host-agnostic prompts (frontmatter
  `name`, `description` and `hosted` (`full`, `partial` or `none`), optional
  `argument_hint`, `placeholder` and `model_trigger`, then the body; see
  [Hosted and local versions](../../../docs/contributing/adding-a-skill-or-prompt.md#hosted-and-local-versions)). `model_trigger` says when the model should
  reach for the prompt's skill on its own; it is appended to the generated
  Claude Code and Codex skill descriptions. Copied into
  `assets/open-design/prompts/`, then rendered per host (VS Code prompt file,
  MCP prompt, Claude Code and Codex skills).
- `design-systems/<id>/` is one of two shapes, disambiguated by its own file
  set — never both, never a partial set of either:
  - **Override** (`tokens.override.css`, `DESIGN.sections.md`, or both):
    fixes for an *existing* upstream design system whose `DESIGN.md` and
    `tokens.css` disagree. Both files are **generated** by
    `npm run audit-design-systems` from the decision recorded for that
    system in `design-system-sources.json` (below); never hand-edit them.
    `tokens.override.css` is a `:root { … }` block (plus, for a system with a
    reviewed scheme entry, one generated `[data-theme="dark"|"light"]` block
    after it; see `design-system-schemes.json` below) copied beside the vendored
    `tokens.css`, which is never modified; core's
    `resolveDesignSystemTokens()` applies it on top. `DESIGN.sections.md`
    holds whole `## ` sections (Color, Typography, Spacing & Grid, and any
    section repeating the old primary colour) that core's content index
    swaps into the loaded `DESIGN.md` by heading, ignoring the number. The id
    must exist upstream, every section heading must exist in its `DESIGN.md`,
    and the directory may hold nothing else, or the sync fails. The content
    drift check reports an override that upstream has since made redundant.
  - **New package** (`DESIGN.md` + `manifest.json` + `tokens.css`, all three
    required): a wholly new, extension-authored design system with no
    upstream counterpart — the mirror image of the override case, and of
    `skills/`: the id must **not** already exist upstream, or the sync
    fails. Same v1 manifest shape as every bundled entry (see
    `design-systems/README.md` upstream, or any bundled `manifest.json` for
    the shape). Copied wholesale into `assets/open-design/design-systems/`
    the same way `skills/<id>/` is.
- `design-system-sources.json`: for each bundled design system whose
  template `DESIGN.md` disagrees with its `tokens.css`, which side is the
  truth for colour and for type (`"tokens"` or `"design"`) and a one-line
  reason. `npm run audit-design-systems --workspace=@feimacode/open-design-agent-kit-content`
  prints the side-by-side table; `-- --suggest` adds rows for undecided
  systems (the placeholder side, `#2563eb`, `#3b82f6` or a lone Inter, loses;
  otherwise `tokens`), each marked `"suggested": true` until a person
  confirms it by deleting that key; `-- --write` regenerates the overrides
  above. A `design` decision still keeps the page's light/dark polarity and
  the eight-step type scale from `tokens.css`. The drift check fails on an
  undecided system, a suggestion, or a stale generated overlay.
- `design-system-schemes.json`: the other colour scheme an upstream
  `DESIGN.md` states but its `tokens.css` lacks (openspec
  add-stated-dark-values): per system, the `mode` (`dark` or `light`), the
  contract colour roles (`bg`, `surface`, `fg`, `muted`, `border`, `accent`,
  `success`, `warn`, `danger`) as hex, the `DESIGN.md` line each value came
  from, and a `reviewed` date (or `"status": "draft"`). `npm run
  draft-design-system-schemes --workspace=@feimacode/open-design-agent-kit-content`
  lists systems whose `DESIGN.md` states one; `-- --draft` adds draft entries
  to review; `-- --write` regenerates the scheme part of each
  `tokens.override.css` from the reviewed entries. The consistency audit keeps
  that part when it rewrites `:root`. The drift check fails on an invalid
  entry, a stale or hand-edited scheme block, or an entry upstream has made
  redundant by shipping its own block; drafts are only listed.
- `notices/`: licence notices for content ported from other projects,
  copied verbatim to `assets/open-design/notices/` so every host that mirrors
  the assets carries them. `notices/sources.json` says what each one covers;
  the gallery's Licences and credits page is made from it, and the sync check
  fails when a licence and its row don't match.
- `curated.json`: extra entry ids that get a curated slash command even
  though upstream frontmatter doesn't flag them. Read by
  `scripts/curatedEntries.mjs`. An unknown id fails generation.
- `example-tiers.json`: the gallery tier of remixable examples (openspec
  add-example-gallery-tiers), keyed by example folder id. `tier` is
  `featured` (shown first in every listing, in this file's order),
  `listed` (the default for an example the file doesn't name) or `hidden`
  (left out of every listing but still remixable by id; needs a `reason`).
  `replaces` lists upstream examples this one supersedes: they are hidden
  while it is listed or featured, and come back if it is hidden. An explicit
  tier on the replaced example wins. Copied to the assets root; every
  listing (the online gallery, the inline picker, `list_feima_design_skills`,
  VS Code, `remixable-examples.md` and the MCP prompts) reads it. The sync
  fails on an unknown id, an unknown `replaces`, a bad tier, a hidden
  example with no reason, or a featured example that has an error (or no
  row) in `example-scorecard.json`.
- `example-titles.json`: display names for upstream examples that ship
  without one, keyed by example folder id. The name says what the design
  shows, then what it is ("Quartz: Series A memo deck"). Copied to the assets
  root; every listing reads it. The sync fails on an unknown id, a name used
  twice, or a listed example that would go by its folder's name.

  ```json
  {
    "poster-hero": { "tier": "hidden", "reason": "Clips its own headline." },
    "poster-gig-night": { "tier": "featured", "replaces": ["magazine-poster"] }
  }
  ```
- `example-scorecard.json`: generated by `npm run check:examples -- --write`
  (`scripts/check-examples.ts`), never hand-edited: per example, its tier,
  check error and warning counts, finding codes, and the CDN scripts that
  were served from local copies. Refresh the rows you change with
  `-- --only <id>,<id> --write`. Pull requests that touch
  `packages/content/` check the featured examples and the changed ones; a
  weekly run checks them all.

## Porting a design system from bergside/awesome-design-skills (typeui.sh)

The 16 entries currently under `design-systems/` credited to typeui.sh
(`basic`, `codex`, `fiction`, `geometric`, `immersive`, `impeccable`,
`matrix`, `power`, `pulse`, `riso`, `roku`, `sega`, `sketch`, `square`,
`stitch`, `terracotta`) were each hand-authored against that registry's
`DESIGN.md` prose *and* its `registry-examples/<slug>-marketing.png`
screenshot — not mechanically converted, because typeui's own structured
color fields are genuinely unreliable (its `primary` field is sometimes the
real accent and sometimes just near-black identity ink; body-font fields
are sometimes simply wrong versus the rendered screenshot; `--muted`/
`--border` and the whole type-scale/layout token tier have no typeui
equivalent at all). See `scripts/typeuiExtraction.mjs`'s header comment for
the full list of what's reliable versus what needs a human/agent look.

To port another one (or re-check what's newly worth porting):

```
# See what typeui has that isn't already a richer upstream entry or already ported:
npm run extract-typeui --workspace=@feimacode/open-design-agent-kit-content -- --list-candidates

# Generate a review scaffold for one candidate slug:
npm run extract-typeui --workspace=@feimacode/open-design-agent-kit-content -- <slug>
```

This writes `scripts/.typeui-scaffold/<slug>/` (gitignored) with a
`manifest.json`/`tokens.css`/`DESIGN.md` scaffold plus a `NOTES.md` review
checklist — every field either came from a reliable typeui field or is a
flagged `TODO` placeholder. **This is a starting point, not final
content.** Resolve every item in `NOTES.md` (checking the source prose and
the marketing screenshot), then move the three real files into
`design-systems/<slug>/` here, delete `NOTES.md`, and continue with
`npm run apply-overlay` as above.

## Porting a mobile app system from Meliwat/awesome-ios-design-md

Entries in the `Mobile Apps` category (id `<app>-ios`) come from
[awesome-ios-design-md](https://github.com/Meliwat/awesome-ios-design-md)
(MIT): 200 reverse-engineered iOS app specs, all in the same nine-section
DESIGN.md format. Unlike typeui, that format is regular enough for the
tokens to be *extracted*: the scaffold's DESIGN.md is the source file with
our header and an attribution line, and its tokens.css is read from §2
(colours), §3 (type), §4 (radii) and §5 (margins), cross-checked against
the file's own §9 Quick Color Reference. Extraction is still not final
content. A hand check found about 86% of values right, and the misses are
systemic: light-mode "Surface Gray" vs white cards, "Text Secondary" that is
really body text, apps with several data-coloured "primary" hues, and
gradient or rgba palettes. Each scaffold's `NOTES.md` lists what to confirm.
See `scripts/iosExtraction.mjs`'s header for details.

```
# Coverage and §9 agreement of the extractor across every app:
npm run extract-ios --workspace=@feimacode/open-design-agent-kit-content -- --report

# Which apps are not ported yet (and which share a brand with an upstream web system):
npm run extract-ios --workspace=@feimacode/open-design-agent-kit-content -- --list-candidates

# Scaffold one or more apps:
npm run extract-ios --workspace=@feimacode/open-design-agent-kit-content -- spotify monzo
```

Set `IOS_DESIGN_MD_SRC` (or pass `--source`) to a local checkout; without
it, files are fetched from GitHub. Scaffolds land in the gitignored
`scripts/.ios-scaffold/<id>/`. Resolve `NOTES.md`, remove the `TODO`
comments from `tokens.css`, then move the three files into
`design-systems/<id>/` here as above.

The scaffold's `tokens.css` ends with the app's other scheme as a
`[data-theme="dark"]` block (`"light"` for dark-first apps) when the
`DESIGN.md` states a background in that mode and at least two more roles,
each value with its source line. To refresh just those blocks in the
packages already here, run `npm run extract-ios
--workspace=@feimacode/open-design-agent-kit-content -- --schemes` (a report)
and `-- --schemes --write`.

Run `npm run apply-overlay --workspace=@feimacode/open-design-agent-kit-content`
to re-apply the overlay without re-cloning upstream. This only refreshes
`packages/content/assets/open-design/` — also run
`node packages/vscode/scripts/copy-content-assets.mjs` (or the full `npm run
sync-content` from the repo root) before committing, so the mirrored copy
under `packages/vscode/assets/open-design/` doesn't drift; `check-content-mirror.mjs`'s
own drift check only compares sync timestamps, so it won't by itself catch a
stale mirror left over from a standalone `apply-overlay` run.
