## 1. Fit and zoom

- [ ] 1.1 `mountDeviceShell` scales the wrapper to fit, with a zoom option; stays self-contained for the one-file prototype
- [ ] 1.2 `hostRectOf` and the crop request account for the scale
- [ ] 1.3 Zoom menu in the browser preview, remembered per profile; fit in the MCP App inline and fullscreen views and the VS Code webview
- [ ] 1.4 Preview-only style hiding the page scrollbar inside device shells

## 2. Sizes

- [ ] 2.1 Size switcher for pages without a device, from `DEVICE_CONTENT_SIZES`; rotate for Tablet
- [ ] 2.2 Device name and rotate for device screens

## 3. Thumbnails

- [ ] 3.1 Thumbnail route from the latest check run's first image; kind icon fallback
- [ ] 3.2 Card grid on the index

## 4. Tests and docs

- [ ] 4.1 Unit tests: fit scale, rect conversion at 50%, 75%, 100%; thumbnail lookup
- [ ] 4.2 Browser test: comment pin and crop on a scaled iPhone screen; no scrollbar in the frame
- [ ] 4.3 Docs: browser preview guide, CHANGELOG; roadmap item to Shipped on merge
- [ ] 4.4 Live check on a 13-inch laptop browser and in Claude Desktop's inline preview
