## Context

Examples live in `packages/content/local/examples/<id>/` as `SKILL.md`, `example.html` and `open-design.json` (with an optional `assets/` folder). `contentIndex.ts` sets `exampleArtifactPath` from `example.html` and `examplePrompt` from `od.useCase.query.en`. `copyExampleArtifact` copies the HTML and `assets/`, and `remix_feima_design_example` registers the copy as kind `html` with `metadata.remixedFrom`.

Menus (`packages/core/src/menu/`) render from `menu.json`; the render bakes text fitting in headless Chromium and records outputs (print, web, board) in `menu.json` under `outputs`. Photo books (`packages/core/src/photobook/`) render from `album.json` and a photo set under `photos/<set>/` with `set.json`, made by `import_feima_design_photos`. Both kinds tell the agent never to edit the HTML.

## Goals / Non-Goals

**Goals:**
- A remixed menu or book is a real, working menu or book: same kind, same metadata, same checks and edit tools as one made from scratch.
- One mechanism, keyed by source kind, so boards or portfolios can join later without a new remix tool.
- Official examples that show what the kit does best for each topic, built with the kit's own tools.

**Non-Goals:**
- Changing how ordinary HTML examples remix.
- Templates or a picker beyond remix.

## Decisions

1. **The source sits beside `example.html`, named in `open-design.json`.** `od.source = { kind, file, photos? }` with `kind` in `menu | photo-book`, `file` a path inside the example folder (`menu.json`, `album.json`), and `photos` a folder inside the example folder. Keeping `example.html` means the gallery, thumbnails, inline preview and `show_feima_design_examples` need no change. *Alternative:* render the example on the fly for the gallery. Rejected: the menu render needs Chromium and the book needs photos, which the gallery build and inline preview shouldn't have to run.

2. **Remix dispatches on `exampleSource.kind`.** No source: today's path. `menu`: copy `menu.json` (and any data file it names, such as the café's CSV) to `<name>/`, then call the menu render with that file and the outputs the example lists. `photo-book`: copy the photos to a temporary folder, import them with the photo import (so the set gets its usual `set.json`, screen copies and checks), rewrite `album.json`'s set name to the new set, then call the book render. The tool result carries the render's own result (paths, checks) and an instruction to change the design with the edit tool or by editing the source and rendering again. `metadata.remixedFrom` is still recorded. *Alternative:* copy the baked HTML and the source and register as the kind. Rejected: outputs, fitted sizes and screen copies are workspace-specific and would be stale.

3. **Fictional content, real craft.** Restaurant names, dishes, wines and prices are made up and say so in the example's description; no real brand. Allergens and marks use the kit's 14-allergen table. Prices are in one currency per example (AUD for the trattoria and café, EUR for the wine bar) to show currency handling.

4. **Photos: CC0 only, from Openverse or Wikimedia Commons, kept small.** Each photo is downloaded once, checked as CC0 or public domain on its source page, resized to 2000 px on the long side (enough for a 300 dpi check at small slot sizes on a screen example; the example's book check notes it is a screen sample, not a print master) and stripped of EXIF. Budget: under 6 MB for the photo book example and under 1 MB for each menu example. A `NOTICES.md` in the example folder lists each photo's title, author, source URL and licence. *Alternative:* generated images. Rejected: a photo book example should show real photographs and how the layout engine handles real aspect ratios and faces.

   *Update:* the photo book added 5.5 MB to every package that bundles the examples, so it lives in the awesome-open-design catalog, which VS Code syncs on demand. Trade-off: it isn't listed in hosts without that catalog (the MCP server, CLI and online gallery).

5. **One photo book, three menus.** Menus share the most structure and the three examples each show a different entry point (print + channels, import, drinks + variants). One short travel book is enough to show chapters, layouts and print checks without growing the package much.

6. **The gallery offers the source.** The example page's download list adds the source file (and a zip of photos for the book), and the remix prompt names the example as usual; the remix path is the agent's job.

7. **Every entry point uses the core remix.** MCP tool, gateway, VS Code tree/grid/QuickPick and inline gallery all go through one core function, so VS Code gets source-file remix too.

## Risks / Trade-offs

- [Package size grows with photos] → size budget above, enforced by a content test.
- [A CC0 claim is wrong on the source] → check each photo's page by hand, record the URL, and prefer Wikimedia Commons files with a structured licence; replace any doubtful photo.
- [Hosted gateway can't run the photo import or Chromium render] → the gateway already renders menus and books; if a render fails there, remix returns the copied source with the render step for the agent instead of failing.
- [Baked `example.html` drifts from the source when renderers change] → a test re-renders each source-file example and compares item names, prices and page count with `example.html`; the gallery build regenerates it.

## Open Questions

- Photo book subject: a travel book is proposed; a family or wedding book might sell the feature better but needs people photos with clear CC0 status, which are rarer.
- Should the trattoria example's web menu be published to a live demo link, so the QR code in the example scans? Proposed: no, the QR points to a placeholder link that the check flags as an example.
