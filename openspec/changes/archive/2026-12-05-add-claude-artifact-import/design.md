## Context

A Claude artifact is a page hosted on claude.ai. The kit's server can't reach claude.ai; the agent reads an artifact with its own Artifact tool, which saves the person's own artifacts (or ones they can edit) as local files. add-claude-artifact-provider and add-artifact-sync already rely on this. Claude's React artifacts are a single component file that imports from a fixed set of libraries and uses Tailwind class names. Claude Design's Export menu offers an HTML ZIP (a standalone page and a print version), PDF and PPTX, according to third-party write-ups (tutkit, 14 Nov 2026; horadecodar, Aug 2026). That has not been checked against a real export yet (task 1.1).

The kit renders designs in Chromium for checks and exports, and already loads pinned CDN modules through import maps (`packages/core/src/export/webgl.ts`). The artifact preflight lists the CDN hosts Claude's viewer allows (`ARTIFACT_ALLOWED_HOSTS` in `export/artifactPreflight.ts`).

## Goals / Non-Goals

**Goals:** any Claude artifact the person owns, and any Claude Design export ZIP, becomes a normal kit design in one call, with its origin recorded and every loss reported. The ZIP route works in every host.

**Non-goals:** canvases, the kit's own synced artifacts, artifacts owned by others, round-tripping back to claude.ai, perfect fidelity for every React library.

## Decisions

### One tool with three input kinds

A separate tool per source would triple the tool list for one idea ("this came from Claude"). One tool with `kind: artifact | export-zip | html` keeps routing simple, and the reply is the same shape for all three.

### React: a runnable wrapper, not a build step

| Option | Why not (or why) |
|---|---|
| Bundle with esbuild at import time | esbuild is only a build-time dependency of the repo, not shipped with the server; adding it (and npm installs of each imported library) to every install and the gateway is heavy and slow. |
| Convert JSX to plain HTML statically | Loses state, events and anything computed at render time; wrong for prototypes. |
| **Runnable wrapper** (chosen) | An HTML page with an import map to pinned jsDelivr ESM builds, Babel standalone compiling the component in the page, and the Tailwind CDN. No new dependencies. It works with every existing kit tool because it is just an `html` design. The same hosts are already allowed by Claude's artifact viewer, so the page can also be published back as an artifact. |

The wrapper is pinned (React 18, a fixed Babel standalone version, fixed library versions) so a design renders the same next month. A mapped library list lives in one table in `claudeArtifact.ts`; unknown imports are left unresolved and reported, never guessed.

### Flatten as an option, not the default

Most chat artifacts are interactive, so the default keeps scripts. `flatten: true` renders once and keeps the DOM without scripts. That suits print, paste and email exports and offline use, and the reply says interactivity is gone.

### Record the origin, don't link to it

`metadata.source` stores the URL, the import time and the content hash. Re-importing the same URL or ZIP updates the same design (found by URL or by ZIP hash) and reports `unchanged` or `changed`. The kit never fetches the URL itself.

### ZIP safety

The ZIP comes from outside the kit, so it is unpacked with the same rules as other untrusted archives: paths are normalised and refused if they leave the folder, there are limits on total size (100 MB) and file count (2,000), symlinks are skipped, and only expected file types are kept.

## Risks / Trade-offs

- **Formats can change.** Both Claude's artifact runtime and Claude Design's export are Anthropic's. Findings name what wasn't converted; fixtures record what we've seen; task 1.1 checks the real export first.
- **CDN at render time.** React designs need network access to render, like three.js designs. On the hosted gateway the egress allowlist must include jsDelivr, unpkg and the Tailwind CDN (it already allows jsDelivr for three.js; check the others). `flatten` gives a network-free result.
- **shadcn/ui imports.** Common in Claude React artifacts and not on a CDN. Reported with the component names; the skill tells the agent to replace them with plain elements styled by the active design system, a small and checkable edit.

## Open Questions

- Does Claude Design's ZIP name its files predictably (`index.html`, `print.html`)? Task 1.1 decides how the standalone page is found; until then the largest top-level HTML file is used and the choice is reported.
- Should importing an artifact also offer to publish the kit's version back as a new private artifact? Left to the existing artifact offer (offer-artifact-and-link-files) for now.

## Implementation Notes

- **One copy of React.** jsDelivr's `+esm` builds rewrite a library's `react` import to `/npm/react@<resolved>/+esm`. The wrapper pins React 18.3.1 (the last 18.x) and libraries whose React range stops at ^18, so those imports resolve to the very URL `react` maps to and the page holds one React. Unverified until a live render (task 5.1): the container has no route to jsDelivr.
- **Mapped libraries.** Beside the five named above, `mathjs`, `papaparse` and `chart.js` are mapped (no React dependency). `three` is 0.128.0, the r128 Claude's React runtime ships, so artifacts written for it keep working. Subpaths map to the package's `+esm` subpath (`lodash/debounce`); three's addons map to `examples/jsm`.
- **Unmapped imports are stubbed, not left unresolved.** An unresolved specifier stops the whole module graph, so each one maps to a small module that exports the imported names: capitalised names render their children in a `<div data-od-missing>`, lower-case ones (`cn`) join class names. The page renders and the `import-partial` finding still names each module.
- **The component is compiled in the page** from a JSON copy embedded in the wrapper (Babel's automatic JSX runtime, the TypeScript preset for `.tsx`), loaded as a blob module so the import map applies. The wrapper marks `data-od-react-ready` or `data-od-react-error` on the root element; flatten waits for it.
- **ZIP layout is kept.** The export's files stay where the ZIP puts them (its own relative links keep working), rather than moving into `assets/`; inline `data:` files in the standalone page still go to `assets/`. JSZip strips `../` from names on load, so the importer judges each entry by its original name.
- **Re-import without a link** also matches an earlier import with the same folder name and source kind, so a re-exported ZIP (new hash) updates its design instead of making a second one.
- **Hosted:** files arrive through `write_feima_design_file`, which now takes `.jsx`, `.tsx` and (base64) `.zip`, at most 5 MiB. ChatGPT attachments reaching the server directly (file parameters) are not wired up yet.

