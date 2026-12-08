## 1. Layer registry

- [ ] 1.1 `preview/views/registry.ts`: `ViewLayer`, `DesignFacts`, view parsing (`frame`, `frame+guides`, `plain`, `mockup:<id>`), default view per kind
- [ ] 1.2 `DesignFacts` from the manifest, the canvas format table and the bridge's card count; unit tests for each kind
- [ ] 1.3 Register device shells as the `device` frame; existing device shell tests pass unchanged
- [ ] 1.4 View menu in the browser preview stage beside Size and Zoom; choice remembered per kind; fit and zoom go through `MountedLayer.scale`

## 2. Frames

- [ ] 2.1 `paper` frame for print formats: sheet, shadow, faint bleed outside trim; replaces the canvas part of VS Code's `applyShapeOverride`
- [ ] 2.2 `slide` frame for decks: ratio from the deck stage, slide number, slide strip
- [ ] 2.3 `feed-card` frame for social formats: neutral, greyscale, placeholder name and handle; test that no platform names or logos appear
- [ ] 2.4 `inbox` frame for email designs: sender, subject and preheader read from the email's head
- [ ] 2.5 Comment pins and selection boxes correct in every frame (one browser test per frame)

## 3. Print guides

- [ ] 3.1 `print-guides` overlay: trim, bleed, safe area from the format table; folds from menu panels and book spines
- [ ] 3.2 Toggle in the View menu for print formats; never present in print or upload exports (test exports byte-identical with guides on)

## 4. Mockups

- [ ] 4.1 `mockups.json` schema, content guard (licence, source, corners, size range), about 8 CC0 photos as WebP under 2 MB total
- [ ] 4.2 Scene layer: live iframe at format size, `matrix3d` from corners, clip, light map; Comment mode off with a note
- [ ] 4.3 Own photo: store in `views/mockups/`, corners agreed with the person, appears in the View menu for that design

## 5. Previews and export

- [ ] 5.1 MCP App and VS Code use the registry and the View menu
- [ ] 5.2 `export/viewImage.ts` generalises `deviceShellImage.ts`; `view` option on `export_feima_design_artifact` (MCP server, gateway, VS Code); refused by print, shop and platform presets
- [ ] 5.3 Portfolio share packs and shop listings call the view capture
- [ ] 5.4 `get_feima_design_artifact` lists available views

## 6. Docs and checks

- [ ] 6.1 Preview guide (views, guides, mockups), export reference (`view`), CHANGELOG, ROADMAP Shipped
- [ ] 6.2 Live check in the browser preview, Claude Desktop's inline preview and VS Code with a poster, a deck, an Instagram post and an email
