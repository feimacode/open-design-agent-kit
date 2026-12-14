Roadmap area: Artifact management (second: Professional workflows)

## Why

In the kit's previews every non-device design floats on the stage as a bare web page. A poster whose background matches the stage has no visible edge, a slide doesn't read as a slide, a social post doesn't look like it will in a feed, and an email doesn't look like an email. Canva solves this by always showing a design as the thing it will become: a page on a canvas, with print guides on request, and photo mockups for marketing.

Iven raised the frames idea in the preview audit (8 December 2026), and asked in the Canva survey thread that frames and mockups be built in one general way, because both are decorations around the design in a view, never part of the design. The kit already has two one-off cases of this: the device shells (add-platform-shells), drawn the same way in every preview and in framed image exports, and the VS Code poster preview's page-on-canvas style (`applyShapeOverride`). A third and fourth one-off would repeat their code and their bugs.

## What Changes

- **One view layer for all decorations.** A *view* is a way to look at a design that never changes its files or its normal exports. Every view is made of *layers* of three types, from one registry shared by the browser preview, the MCP App and VS Code:
  - **frame**: chrome drawn around the design (device shells, paper sheet, slide, feed card, inbox);
  - **overlay**: marks drawn over the design in its own coordinates (print guides);
  - **scene**: the design placed into a picture (mockups).
  A layer declares which designs it applies to from the manifest (`kind`, `metadata.format`, `sourceSkillId`, device), so the preview picks a default view for each design and offers the others.
- **Device shells move into the registry** as the first frame type, with no change in how they look or export.
- **Frames per kind** (Iven's idea), preview-only by default:
  - Print formats (posters, flyers, cards, menus, photo book pages): a paper sheet with a soft shadow on a neutral canvas, sized to the trim with bleed shown faintly outside it. Replaces VS Code's `applyShapeOverride` canvas style.
  - Decks: a 16:9 (or the deck's own ratio) slide with its number and a slide strip, on a dark stage.
  - Social formats: a neutral feed card (avatar circle, name and handle placeholders, action row) in the format's ratio. No look-alike of any real platform's interface.
  - Email: an inbox reading pane with sender, subject and preheader from the email's own head.
- **Print guides** as an overlay toggle on any print format: trim line, bleed edge, safe area and fold lines, drawn from the canvas format table. Folds come from menu panels and photo book spines where the format has them.
- **Mockups** as scene layers, an optional view and an optional export, never the review default:
  - A small bundled set of CC0 photos (poster on a wall, flyer on a table, a held phone, a laptop, a T-shirt, a framed print), each with a mapped surface (four corners), a light map and a size range.
  - The live design is placed on the surface with a CSS perspective transform, so the mockup updates as the design changes. Comment mode is off in this view.
  - `export_feima_design_artifact` gains `view: "<mockup id>"` (and `view: "frame"` for frames), captured with the same layer code in the export browser, written beside the design as a presentation image. Print and upload exports never carry a view.
  - A person's own photo can be a mockup: the agent marks the four corners with the person, as Canva's custom mockups do.
- **Agent side:** `get_feima_design_artifact` lists the views a design has; portfolio share packs and shop listings can ask for a mockup image instead of a hand-made one.

Not in this change: a presenter mode for decks (add-presenter-mode), print proofing (add-print-proof), 3D product mockups (the 3D skill covers them), platform-branded frames.

## Capabilities

### New Capabilities
- `design-views`: views, the layer registry, frames per kind, print guides, mockup scenes and view exports.

### Modified Capabilities
None. Device shells keep their `platform-shells` requirements; their place in the registry and the stage's View menu are stated in `design-views`.

## Impact

- **packages/core**: new `preview/views/` (registry, `frames/`, `overlays/`, `scenes/`), `preview/deviceShell.ts` registered as a frame (kept self-contained, as it is inlined into the one-file prototype), `preview/shell/main.ts` (View menu), `preview/mcpApp/main.ts`, `export/viewImage.ts` (generalises `export/deviceShellImage.ts`), `export/exportArtifact.ts` (`view` option), manifest reader for applicability.
- **packages/content**: `mockups/` with photos, `mockups.json` (corners, light map, licence, source URL).
- **packages/vscode**: webview uses the registry; `applyShapeOverride` canvas style replaced by the paper frame.
- **packages/mcp-server**, **mcp-gateway**: `view` on export; views in `get_feima_design_artifact`.
- **docs**: preview guide, export reference, CHANGELOG.
- No new runtime dependencies. Package size grows by the mockup photos (target under 2 MB, WebP).
