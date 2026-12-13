Roadmap area: Hosts and distribution

## Why

Both directory listings (ChatGPT, Claude) use the hosted server, so a hosted user's last step, getting the finished file, has to work in the chat. On 13 December 2026 we read the code and ran the gateway locally to see what a hosted user gets after each export:

| Export | What the reply gave |
|---|---|
| PNG, JPEG, PDF, standalone HTML, SVG, video, photo-order zip (`export_feima_design_artifact`) | A signed HTTPS download link per file (24 hours), plus the file's project-relative path |
| PowerPoint and video | A job id; `get_feima_design_export_status` returns the same links |
| Site, Claude Design and Claude Slides folders | One link per file in the folder (a site's `index.html`, a canvas's `.dc.html` files), so the folder can't be downloaded as one thing; files like `canvas.json` got no link at all |
| Board to Excalidraw, tldraw, Mermaid (`export_feima_design_board`) and board Markdown | A path only (`boards/retro/exports/board.excalidraw`), no link |
| Design system (`export_feima_design_design_system`) | A zip link and a viewer link (fixed in keep-hosted-extraction-honest) |

Three more things pointed the agent at paths or missing tools:

- The link block listed each file as `coffee/coffee.png: https://…`, and the shared voice told the agent to end with a **Files** list of paths "where paths are clickable", so a hosted reply could show `coffee/coffee.png`.
- `show_feima_design_artifact` on a host without MCP Apps said "Call open_feima_design_preview", a tool the hosted server hides.
- The library's cloud-sandbox note ("push the session branch") is chosen from environment variables (`CLAUDE_CODE_REMOTE` and the like), not from whether the server is hosted, so a gateway run in such an environment (as in our own test run) sends it to hosted users.

Neither host offers a better channel today. ChatGPT's `getFileDownloadUrl` only covers files ChatGPT holds (uploads, file params), and its MCP Apps host has no `downloadFile`. Claude's file downloads (the `io.modelcontextprotocol/files` extension) need a directory listing with approved file hosts, MCP revision 2026-07-28 (our SDK, 1.30, has neither) and file transfers turned on for the account. A plain HTTPS link in the reply is the one route that works in ChatGPT web, Claude web and their apps.

## What Changes

- **Every hosted tool that writes files for the user ends with links.** `export_feima_design_artifact` and `export_feima_design_board` snapshot the project before and after; every new or changed file of a downloadable type, and any file in an `exports/` folder, gets a signed link. `.excalidraw`, `.tldr` and `.mmd` join the downloadable types.
- **Folder exports come as one zip.** A `site`, `claude-design` or `claude-slides` export is zipped beside its folder (`exports/site.zip`) and handed out as one link, in place of a link per file.
- **Links, not paths.** The block lists each file as a Markdown link named by its file name (`- [coffee.png](https://…)`) and tells the agent to pass them on as links, never as paths, and that a new export makes new links.
- **Hosted voice.** The shared voice's "where a file is" and **Files** list lines get a hosted alternative (`<!-- hosted-only -->`): the viewer link for the design, then the download links, each a Markdown link; no paths. The gateway's server instructions say the same for hosts without skills.
- **No hidden-tool hints.** On the hosted server, `show_feima_design_artifact` points to its viewer link instead of `open_feima_design_preview`, and the cloud-sandbox note never appears.

Also fixed while here: since add-hosted-skill-sets, `packages/copilot-plugin` copied its skills from `packages/claude-plugin`, which is now the hosted render, though Copilot runs the local server. It now copies skills and agents from `packages/claude-plugin-local`, and the voice check compares each rendered overview with the voice rendered for its variant.

Not in this change: Claude's file-transfer extension (needs an SDK upgrade, approved hosts and Anthropic turning it on), download buttons on the hosted viewer page, and download buttons in the inline preview (ChatGPT has no `downloadFile`; Claude's `app.downloadFile` takes inline bytes only).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `mcp-gateway`: hosted file results always carry download links and never paths.

## Impact

- `packages/mcp-server/src/remote.ts`: `HOSTED_FILE_TOOLS`, `newDownloads` (exports folders), `planDownloads`, `folderExportOf`, `zipFolderExport`, `hostedDownloadBlock`.
- `packages/mcp-server/src/session.ts`: the link step runs for every tool in `HOSTED_FILE_TOOLS`.
- `packages/core/src/export/zipFolder.ts`: `zipFolder`.
- `packages/core/src/preview/server/mcpApp.ts`, `packages/mcp-server/src/tools.ts`: hosted show hint.
- `packages/mcp-server/src/library.ts`: no sandbox note on the hosted server.
- `packages/content/local/voice.md` and every generated copy; `packages/mcp-gateway/src/guidance.ts`.
- `scripts/build-copilot-plugin.mjs`, `packages/claude-plugin-local/scripts/{generate-claude-skills,check-skills-sync}.mjs`.
- Tests in `packages/mcp-server` (remote) and `packages/mcp-gateway` (end to end over HTTP).
