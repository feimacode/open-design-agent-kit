## 1. Core

- [x] 1.1 Move recent designs and the home state into core (`listHomeRecentDesigns`, `homeFeaturedExamples`, `buildHomeState`); the MCP server's `recentDesigns` and `openHome` call them

## 2. VS Code

- [x] 2.1 `openDesign.openGallery` command, in the palette and on the Gallery view's title bar
- [x] 2.2 Gallery panel hosting the shared MCP App page (AppBridge host script, `home.js` and `mcp-app.js` built into `dist/webview`)
- [x] 2.3 Page calls answered from core: home recent, design file previews, example and design-system pickers and previews, artifact view with comments, revision polling; other tools refused
- [x] 2.4 Messages open a draft in a new chat; https links open externally; theme follows VS Code; no Fullscreen button
- [x] 2.5 Open Gallery Grid hidden from the palette

## 3. Tests and docs

- [x] 3.1 `src/test/galleryHome.test.ts`: data calls, and the panel in Chromium (home page, starter draft, examples with previews, Remix this)
- [x] 3.2 `docs/getting-started/vscode.md`, CHANGELOG
- [ ] 3.3 Live check in VS Code: open from the Gallery header and the palette, a starter draft, Remix this, a recent design
