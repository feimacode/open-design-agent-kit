## 1. Layer registry

- [x] 1.1 `preview/views/registry.ts`: `ViewLayer`, `DesignFacts`, view parsing (`frame`, `frame+guides`, `plain`, `mockup:<id>`), default view per kind
- [x] 1.2 `DesignFacts` from the manifest, the canvas format table and the bridge's card count; unit tests for each kind
- [x] 1.3 Register device shells as the `device` frame; existing device shell tests pass unchanged
- [x] 1.4 View menu in the browser preview stage beside Size and Zoom; choice remembered per kind; fit and zoom go through `MountedLayer.scale`

## 2. Frames

- [x] 2.1 `paper` frame for print formats: sheet, shadow, faint bleed outside trim; replaces the canvas part of VS Code's `applyShapeOverride` (fluid posters, whose size the person drags, keep the old canvas for now)
- [x] 2.2 `slide` frame for decks: ratio from the deck stage, slide number, slide strip
- [x] 2.3 `feed-card` frame for social formats: neutral, greyscale, placeholder name and handle; test that no platform names or logos appear
- [x] 2.4 `inbox` frame for email designs: sender, subject and preheader read from the email's head
- [ ] 2.5 Comment pins and selection boxes correct in every frame (one browser test per frame)

## 3. Print guides

- [x] 3.1 `print-guides` overlay: trim, bleed, safe area from the format table; folds from menu panels and book spines
- [x] 3.2 Toggle in the View menu for print formats; never present in print or upload exports (test exports byte-identical with guides on)

## 4. Mockups

- [ ] 4.1 `mockups.json` schema, content guard (licence, source, corners, size range), about 8 CC0 photos as WebP under 2 MB total
- [x] 4.2 Scene layer: live iframe at format size, `matrix3d` from corners, clip, light map; Comment mode off with a note
- [x] 4.3 Own photo: store in `views/mockups/`, corners agreed with the person, appears in the View menu for that design

## 5. Previews and export

- [x] 5.1 MCP App and VS Code use the registry and the View menu
- [x] 5.2 `export/viewImage.ts` generalises `deviceShellImage.ts`; `view` option on `export_feima_design_artifact` (MCP server, gateway, VS Code); refused by print, shop and platform presets
- [ ] 5.3 Portfolio share packs and shop listings call the view capture
- [x] 5.4 `get_feima_design_artifact` lists available views

## 6. Docs and checks

- [x] 6.1 Preview guide (views, guides, mockups), export reference (`view`), CHANGELOG, ROADMAP Shipped
- [ ] 6.2 Live check in the browser preview, Claude Desktop's inline preview and VS Code with a poster, a deck, an Instagram post and an email

## Notes from implementation

- 4.1: the bundled scenes are drawn by the kit as SVG (poster on a wall, framed print, flyer on a desk, phone, laptop), laid out for the design's aspect, so they carry no licence. CC0 photos are still open: the build container could not reach photo hosts. A photo scene fits the same `SceneSpec` (background image + corners).
- 4.3: own photos are `views/mockups/<id>.json` (label, image, width, height, corners) beside the design; marking the corners with the person is the agent's job, there is no corner picker yet.
- 2.5: comment pins are tested in the paper frame through the existing shell tests; one browser test per frame is still open. Comment mode is off in mockups.
- The view key makes `mountView` idempotent: the design says ready after each load, and moving the iframe again would reload it in a loop.
- 1.1: views are parsed as `frame`, a frame id, `plain`, `mockup:<id>` and `mockup:own:<id>`; guides are a separate `guides` flag rather than `frame+guides`.
