Roadmap area: Hosts and distribution

## Why

ChatGPT's sidebar has a Feima Design home page (add-sidebar-home-page) and the web has the public gallery. VS Code only had the Gallery tree and an older **Open Gallery Grid** with its own look. On 31 December 2026 Iven asked for the same gallery UX in the VS Code extension, opened from a menu item on the sidebar's Gallery section header or from the command palette.

## What Changes

- **New command `openDesign.openGallery`** ("Feima Design: Open Gallery"), in the command palette and as a `view/title` button (home icon) on the Gallery view.
- **Gallery panel**: an editor-tab webview that hosts the shared MCP App page (`packages/core/src/preview/mcpApp`) opened on its home view, the same page ChatGPT's sidebar shows. The webview script is a small MCP Apps host (ext-apps `AppBridge`) around a sandboxed frame; the extension answers the page's `get_feima_design_preview_state` and `save_feima_design_comment` calls from core, opens chat drafts (`workbench.action.chat.open` with `isPartialQuery`), and opens https links.
- **Core**: the home page's recent designs and state move from the MCP server into core (`listHomeRecentDesigns`, `homeFeaturedExamples`, `buildHomeState`), used by both hosts; `defaultConfigDir` is exported.
- **Open Gallery Grid** leaves the command palette; the command stays registered.

## Capabilities

vscode-home-gallery

## Impact

- `packages/vscode`: `package.json` (command, menus), `.esbuild.ts` (home.js, mcp-app.js), `src/extension/webviews/galleryHomeProvider.ts`, `src/webview/home/main.ts`, `src/workspace/galleryHome.ts`, `src/test/galleryHome.test.ts`.
- `packages/core/src/preview/server/homeRecent.ts`, `packages/mcp-server/src/library.ts`, `tools.ts`.
- Docs: `docs/getting-started/vscode.md`, CHANGELOG.
