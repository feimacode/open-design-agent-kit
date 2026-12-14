## Why

Photo books and restaurant menus are now made from a source file (`album.json` with a photo set, `menu.json`) and rendered by a tool. The HTML is an output: the photo book and menu tools overwrite it on the next render, and their own notes tell the agent never to edit it.

Remix doesn't fit that model. `remix_feima_design_example` copies an example's `example.html`, registers it as plain `html`, and tells the agent to modify the HTML. If we added a menu or a photo book as an ordinary example today, a remix would give the agent a dead copy: no `menu.json` to edit, no photo set, no web menu or board to keep in step, no book checks, and edits that the next render would undo.

There are also no official examples for either topic, so the gallery, the remixable-examples reference and the MCP prompts show nothing for two of the kit's most complete workflows, and a new user can't see what a finished menu or book looks like before starting one.

## What Changes

- **Source-file examples.** An example can carry its source next to `example.html`: a `menu.json`, or an `album.json` with a small photo folder. `open-design.json` names it with `od.source` (`{ kind: "menu" | "photo-book", file, photos? }`). The catalog exposes it on the entry (`exampleSource`), and `example.html` stays as the baked render for the gallery, thumbnails and previews.
- **Remix through the tools.** Remixing a source-file example copies the source (and its photos) into the workspace, imports the photos as a photo set, renders with `render_feima_design_menu` or `render_feima_design_photo_book` so the artifact is registered with its real kind and metadata, and returns instructions to change it through `edit_feima_design_menu` or `edit_feima_design_photo_book` (or by editing the source file and rendering again), never by editing the HTML. The same path runs from every entry point: the MCP tool, the gallery's remix prompt, the inline gallery's Remix button, MCP prompts and VS Code's gallery.
- **Three official menu examples**, each made with the kit's own tools, checked with no errors, and with fictional restaurants, dishes and prices:
  - a trattoria on an A4 tri-fold with its web menu and a 1080p landscape board (the "one file, every output" story);
  - a café on one A4 page, made from a Square item-library CSV kept beside it (the import story);
  - a wine bar's drinks list with Glass and Bottle prices, plus a daily specials table tent from a variant.
- **One official photo book example:** a short travel book (20 public-domain or CC0 photos, 24 pages on a Lulu hardcover size) under 6 MB, with each photo's source and licence listed in a notices file. It lives in the awesome-open-design catalog, not the kit, so its photos don't add to every install.
- **Listings.** The four examples appear in the online gallery (thumbnail from the cover or first page), in `references/remixable-examples.md` and as MCP prompts like any other example. The gallery page for a source-file example offers the source file for download alongside the HTML.
- **Docs.** `remix-and-gallery.md` explains source-file remix; `restaurant-menus.md` and `photo-albums.md` each point to their examples. The guide indexes list both guides (the docs home lacked photo albums and the guides index lacked menus; fixed in this PR).

Not in this change: examples for other source-rendered kinds (boards, portfolios, dashboards) beyond making the mechanism general enough for them; community-contributed source-file examples; a menu or book template picker separate from remix.

## Capabilities

### New Capabilities
- `source-file-examples`: examples that carry a source file, remix through the kind's render and edit tools, and the official menu and photo book examples.

### Modified Capabilities
- None. The rule that remix copies HTML and asks for a modification (open-design-tools, Gallery Browsing and Remixing of Example Artifacts) still holds for ordinary examples; this capability adds the source-file case beside it.

## Impact

- `packages/core/src/content/contentIndex.ts`: read `od.source`, expose `exampleSource`.
- `packages/core/src/workspace/remixExample.ts`: copy source and photos; a remix path per source kind that calls the photo import and the menu or book render.
- `packages/mcp-server/src/tools.ts` (`remix_feima_design_example`), gateway (`remote.ts`), `packages/vscode/src/workspace/remixOrchestrator.ts`.
- `packages/content/local/examples/`: four new example folders (`menu-trattoria-trifold`, `menu-cafe-square`, `menu-wine-list`, `photo-book-travel`), with sources, baked HTML, photos and notices.
- `scripts/build-gallery.ts`, the remixable-examples generator, MCP prompts (no change expected beyond new entries).
- Docs: `docs/guides/remix-and-gallery.md`, `restaurant-menus.md`, `photo-albums.md`, `docs/README.md`, `docs/guides/README.md`, `docs/ROADMAP.md`.
- Package size: unchanged by photos: the photo book example is in awesome-open-design, not the content package.
