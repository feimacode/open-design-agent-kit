Roadmap area: Artifact management

## Why

The preview shows device screens in the kit's frame at full size and never scales it, so overlay rectangles measured against the frame stay right. On a laptop browser 768 to 800 px tall, an 860 px phone frame doesn't fit and the stage scrolls; in the MCP App's inline view it is worse. The design's own scrollbar shows inside the phone, which a real phone never does. Responsive web pages, which declare no device, only render at the window's width, so checking the phone layout means resizing the browser. And the index has no pictures: a visual tool where you find designs by reading titles.

This is items 8 to 10 of the preview UX audit (4 December 2026). It builds on improve-preview-navigation (the grouped index and toolbar) but does not depend on it for the stage itself.

## What Changes

- **Fit to window (audit 8).** The device shell scales to fit the stage by default, with a zoom menu: Fit, 50%, 75%, 100%. The scale is a CSS transform on the shell wrapper; the shell divides bridge rectangles by it, so hover boxes, selection guides, pins and comment crops stay right. The choice is remembered per browser profile. The MCP App and VS Code previews use the same shell, so they fit too.
- **No scrollbar inside device frames (audit 8).** When a device shell is mounted, the bridge adds a preview-only style that hides the page's scrollbar (scrolling still works). The check and exports are unchanged.
- **Thumbnails on the index (audit 9).** Each entry shows the first image of its latest saved check run, cropped to the card. Without a run, the card shows the kind's icon on a tinted tile. The index becomes a card grid. No new screenshots are taken for the index.
- **Size switcher for pages without a device (audit 10).** Pages that declare no device get sizes: Full width, Desktop 1440, Tablet 768 and Phone 390, with fit-to-window and a rotate action for Tablet. Widths come from `DEVICE_CONTENT_SIZES`, so the preview matches what the check renders. Device screens keep their declared device, with rotate for tablets.

Not in this change: generating thumbnails for entries never checked, a light/dark toggle for the design, the hosted viewer's chrome.

## Capabilities

### New Capabilities
- `preview-stage`: how the preview fits, sizes and frames the design, and the index thumbnails.

### Modified Capabilities
None in the main specs. The device shell's requirements are in the unarchived add-platform-shells change; the scaling it gains is stated in the new capability until archive.

## Impact

- **packages/core**: `preview/deviceShell.ts` (scale and fit; still self-contained because it is inlined into the one-file prototype), `preview/overlays.ts` (`hostRectOf` takes the scale), `preview/bridge.ts` (preview-only scrollbar style), `preview/shell/main.ts` (zoom and size menus, card grid), `preview/server/previewServer.ts` (thumbnail route from check history), `preview/mcpApp/main.ts` (fit in inline and fullscreen views).
- **packages/vscode**: webview uses the scaled shell.
- **docs**: browser preview guide, CHANGELOG.
- No new dependencies.
