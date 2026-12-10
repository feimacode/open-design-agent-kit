Roadmap area: Import and export (also Professional workflows)

## Why

Many people start in Canva: their own designs, designs made from public templates, and (on Teams plans) brand templates. Today the kit takes only a Canva design's brand (colours from page images, fonts from the PowerPoint export, add-design-system-from-canva) and sends kit designs into Canva (canva-publishing). Nothing turns a Canva design into a kit design, so people can't remix one with the kit's tools: steering edits, explorations, other sizes, campaigns, translations, one design per spreadsheet row, checks and print exports. ROADMAP area 3 lists this under Later ("Import a Canva design itself, not just its brand").

A read-only probe on 8 December 2026 (Iven's "Simple Typography Personal Art Exhibition Poster", a design made from a public template, 2 pages at 1588×2246) showed what Canva's connector gives:

- `read-design` alone returns only the flat text of each page.
- `read-design` with `open_transaction: true` returns each page's full structure: page size and background, and per element its box (`top`, `left`, `width`, `height`), rotation, opacity, lock, type (`text`, `rect`, shapes, lines), text runs with font size, weight, style, colour, alignment, line height, letter spacing and list level, and image fills with their media id and crop box. Fonts appear only as opaque refs (`YAEp7Jy5cNk,0`). The transaction was cancelled with `edit-design` `finalize: "cancel"`; nothing was saved.
- `get-assets` on an image gives its name, size and owner, but only a 160 px thumbnail. The image in the probe was Canva stock media owned by Canva's team.
- `export-design` PPTX (downloaded by the kit's own extractor on Iven's machine) gives the real font names (Extenda 30 Deca, Aileron Bold) and, as PowerPoint media, the full-size pictures. A PNG export gives the reference image.

So a fixed-page Canva design (poster, flyer, social post, card, slide) can be rebuilt as a kit design from data, not guessed from a screenshot. Same shape as `pull_feima_design_figma_frame` and the Canva extraction: the agent reads with its own connector, the kit never contacts Canva.

## What Changes

- **New MCP tool `import_feima_design_canva_design`.** Two stages.
  - Called with a Canva link (design, share link or short link) or a design id, it returns `needs-canva-read` steps: check the connector; resolve the design id; `read-design` with `filter.fields: ["page_metadata"]` for the page list; for each chosen page (at most 10 a call) `read-design` with `open_transaction: true` and `design_content`, then **cancel the transaction at once** with `edit-design` `finalize: "cancel"` (never commit, never apply operations); `export-design` PPTX of those pages and PNG of those pages at their own size (capped so each PNG stays under 4 MB). A public template link gets the existing answer: open it with "Customize this template" and send that design's link. A brand template id gets: make a design from it with `create-design-from-brand-template` only after the person agrees, since that creates a design in their Canva.
  - Called back with the design link, the `design_content` JSON per page and the export links (Canva's export host only, as for the extraction), it rebuilds the design.
- **Deterministic rebuild in core.** One HTML design per Canva page at the page's pixel size (a multi-page design becomes a collection, a presentation becomes a deck):
  - page background colour or image; each element absolutely placed in a fixed-size root with its rotation, opacity and z-order; text as real text with its runs and formatting; shapes and lines as inline SVG; image fills cropped as Canva crops them;
  - font refs mapped to family names by matching each text element's characters with the PPTX text runs; families on Google Fonts load from there, others get the nearest open family and are listed under `substitutions`, with the original name kept in `metadata.fonts` so the person can supply their own files;
  - pictures taken from the PPTX media (matched to media ids by position and size), else cropped from the PNG export, saved under the design's `assets/`;
  - elements the JSON doesn't describe well enough (effects, groups or frames the probe hasn't covered, stickers, charts, video) are drawn from the PNG export as a cropped picture in their box, and listed as `import-flattened` findings.
- **Origin and re-import.** Each design records `metadata.origin = { kind: "canva", designId, link, pages, readAt, hash }` plus, per picture, whether Canva's connector named another owner (Canva stock). Importing the same design again updates the same designs and reports which pages changed.
- **Fidelity check.** After the rebuild the tool renders each page and compares it with the Canva PNG (the before/after diff the kit already has). Differences over a threshold come back as `import-fidelity` findings naming the element boxes involved; the tool never hides them.
- **Structure pass, so remixing works.** An absolutely placed replica looks right but resists resizing and steering. The reply gives the agent a second step: group the elements into named regions (headline, meta, hero image, footer…) using flex or grid inside the same fixed page, mark text and images that vary with `data-od-field`, and keep the replica as the first library version so the before/after shows the restructure changed nothing visible. `adapt_feima_design_artifact`, `feima-design-edit`, explorations, campaigns and bulk rows then work as on any kit design.
- **Licence guards.** Canva's content licence allows its stock media in the person's own designs but not redistributed on its own or inside templates. So: an import is always the person's own work; `remix_feima_design_example`, gallery submission and brand templates (`save_feima_design_template`) refuse a design whose `metadata.origin` holds Canva stock media; publishing a public link, a shop listing or print-on-demand warns once when it does. Fonts Canva licenses for use inside Canva are never fetched or embedded; only substitutes or the person's own files.
- **Skills.** The main skill, `feima-design-edit` and `feima-design-explore` route "remix my Canva design", "start from my Canva poster", "use this Canva template" here; `feima-design-integrations` lists the import. Docs: a Canva section in the integrations guide.

Not in this change: Canva Docs, Whiteboards, Websites and Canva Code designs (responsive or unsupported pages); video and animation; writing back into the same Canva design (sending a result to Canva stays with canva-publishing); scraping canva.com template pages.

## Capabilities

### New Capabilities
- `canva-design-import`: rebuilding a Canva design's pages as kit designs from the connector's page structure and exports.

### Modified Capabilities
None. (The licence guard adds a refusal to remix, gallery and template saving; it is specified here as a requirement on imported designs.)

## Impact

- `packages/core`: `import/canvaDesign.ts` (instructions, element JSON → HTML, font mapping from PPTX, media extraction, flattening, origin, re-import by hash); reuses `canvaLink.ts` (link parsing, export-host allow-list, download) and the before/after renderer.
- `packages/mcp-server` and `mcp-gateway`: the tool (the gateway downloads from Canva's export host already). VS Code: the tool too, since Copilot can have a Canva MCP server.
- Content: skill routing and integration lines; docs.
- Risks: the transaction JSON is Canva's and undocumented; the converter tolerates unknown element types (flattened, reported) and records the shape it saw. Transactions must always be cancelled; the instructions say so and a unit test guards the wording. The cloud container can't reach Canva's export host, so live checks run on a person's machine or the hosted gateway.
- First task: probe three or four more designs (a slide deck, a social post with shapes and a frame, a flyer with a group, a design with an effect) and record the element shapes as fixtures.
