Roadmap area: Import and export (also Artifact management)

## Why

Claude Design now lives in claude.ai as artifact types: **Design** (a canvas of artboards), **Slides** (decks) and **Design System**. People want their designs there: to keep editing text and colours by hand on the canvas, comment, play flows, share from claude.ai and send on to Canva with the canvas's own Share › Export › Send to. Iven asked (8 December 2026) for a pathway from Canva into Claude artifacts.

What exists: a kit design system goes to a Claude Design System (`export_feima_design_design_system`, add-claude-design-system-builds); a kit design goes to a private Claude artifact as one plain page (`publish_feima_design_artifact` with `claude-artifact`); a canvas comes into the kit (`import_feima_design_canvas`, add-claude-design-import). What's missing is the other direction for designs: a kit design as editable artboards on a Design canvas, and a kit deck as a Slides deck. With add-canva-design-import this completes Canva → kit → Claude Design, with the kit's checks in between, and it serves every kit design, not only Canva ones.

A probe on 8 December 2026 rebuilt page 1 of a Canva poster as a Design canvas by hand (one fixed-size `.dc.html` artboard plus `project/canvas.json`, published with the artifact server's `publish_files`); the format rules below come from the Design type's instructions and `format.md` read that day (contract 0.2.47).

## What Changes

- **New export format `claude-design`.** `export_feima_design_artifact` with `format: "claude-design"` writes `exports/claude-design/project/` for a design or a collection:
  - `canvas.json` (`v: 3`, `createdOnFiles`, title, one `boards` entry per page or screen with `x`, `y`, `w`, `h` laid out in rows 80 px apart, `order`, `launch`; `expand: "fill"` for fluid pages; `print` and `paper` for print designs; `is_interactive` where the design has working controls; a note recording the kit design and its origin, for example the Canva design it came from);
  - one `<name>.dc.html` per artboard: the type's skeleton (`<script src="./support.js">` head line, `<x-dc>`, `<helmet>` with Google Fonts links and page basics, the required `data-dc-script` block with `$preview`), a fixed root at the design's size for posters, social posts, print and slides, a fluid root for pages; styles inlined onto elements so the canvas's properties panel edits them; copy as literal markup;
  - an `uploads.json` listing every picture and font file the artboards need, with the placeholder each artboard uses until the agent uploads it.
- **What gets converted, what gets refused.** Static markup and CSS convert directly. Kit-only runtime pieces (moments, diagram runtime, data-bound charts) are rendered to their current state or a picture. Outside scripts, CDNs, iframes and canvas/WebGL are not allowed on a canvas: such designs export with those parts as pictures and an `export-flattened` finding, or, if the design is mainly interactive, the tool says to use the `claude-artifact` plain page instead. Prototype links between screens become links between artboards (`href="Other.dc.html"`).
- **Decks go to Slides.** A kit deck exports as `format: "claude-slides"` following the Slides type's published format (read in the first task); if that format can't hold a slide faithfully, the slide goes as a fixed 1920×1080 artboard on a Design canvas instead, and the reply says so.
- **Publishing through the agent.** `publish_feima_design_artifact` gains provider `claude-design`, offered only where the agent has an Artifact tool (Claude Code, Claude Desktop, claude.ai), like `claude-artifact`. It returns steps: create a canvas from the Design type (or update the one recorded in `metadata.shares`), upload each file in `uploads.json` as an asset and put the returned `/_blob/` URL in place of its placeholder, then publish `canvas.json` and the artboards. The kit records the canvas URL and version in `metadata.shares`. Republishing updates that canvas, but first reads it and compares each artboard with the last published copy: artboards the person edited on the canvas are not overwritten without asking.
- **Design systems ride along.** When the design uses a design system that has a Claude Design build, the steps install it on the canvas the way the Design type expects (its `tokens.json` under `project/ds/<folder>/` and a `designSystems` record), so the canvas's Theme menu shows named colours.
- **Round trip.** `import_feima_design_canvas` on a canvas the kit published recognises its own artboards by the note and hash, so Canva → kit → canvas → edits on the canvas → kit works and reports only the person's changes.
- **Skills and docs.** The publish skill offers "Open in Claude Design" first on Claude hosts for posters, social posts, screens and decks; the Canva import's reply offers it as the next step. Docs: the showcase guide's Claude section and the tools reference.

Not in this change: writing into someone else's canvas; Whiteboard or Docs types; live sync between a canvas and the kit (each publish is explicit).

## Capabilities

### New Capabilities
- `claude-design-canvas-export`: kit designs and decks as Claude Design canvases and Slides decks.

### Modified Capabilities
None. (The new `claude-design` publish provider is specified here alongside the export.)

## Impact

- `packages/core`: `export/claudeDesignCanvas.ts` (artboard writer, canvas index, uploads list, flattening, Slides writer), publish provider `claude-design` in `publishProviders.ts`, share records; shared helpers with `import/claudeDesignCanvas.ts` (one format module both ways, one `TESTED_CANVAS_RELEASES` list).
- `packages/mcp-server`, `mcp-gateway`: the export format and provider (the gateway returns the files inline for the agent to publish). VS Code: export only.
- Content: publish skill, Canva import reply, docs.
- Risks: the `.dc.html` and Slides formats belong to their artifact types and change between releases; the writer targets the release it was tested on and says so in the note. Font files Canva or other vendors license can't be uploaded on the person's behalf; substitutes stay listed.
- First task: read the Slides type's format and run the round trip on the probe canvas.
