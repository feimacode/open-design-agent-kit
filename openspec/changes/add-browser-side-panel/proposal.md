Roadmap area: Hosts and distribution (second: Import and export)

## Why

Both big chat apps now run inside the browser, next to the page the person is looking at:

- **Claude in Chrome side panel** (Cowork in the Chrome side panel, 12 August 2026). Skills and connectors work there; files on the computer do not ("use the Claude desktop app to work with files on your computer"). Max and Team, rolling out to Pro. Source: claude.com/blog/cowork-chrome-side-panel.
- **ChatGPT browser extension side chat** (Chrome, Edge, Brave, Vivaldi). It reads the open page and tabs and can "continue into tasks ... with connected apps"; the docs don't say whether plugins run in the side chat. ChatGPT Atlas, the old sidebar browser, closed on 9 August 2026. Source: learn.chatgpt.com/docs/chrome-extension.

On 23 December 2026 Iven ran `/feima-design import the selected design into claude design format` in the Claude side panel, with a Canva poster open in the tab. It worked: a 1080 × 1350 Claude Design canvas with live lettering, separate photos and stars, and a side-by-side check. It also showed what the kit doesn't do for this setting yet:

- **The kit didn't know about the tab.** The agent worked out the design from the page by itself. Nothing in the skills says "in a side panel, start from the open tab".
- **Pictures came out about 600 px wide.** The Canva export link couldn't be downloaded on that route, so the agent opened each photo in a background tab and captured it (37 steps). The kit already downloads Canva export links on the hosted route (`import_feima_design_file` `fileUrl`, allowed Canva export hosts); the serverless Claude route has nothing like it.
- **Public templates still need a trip to canva.com.** The Canva connector can't search or open Canva's template library (Canva Help Center, asked through the connector on 23 December 2026). Today `import_feima_design_canva_design` already spots a `canva.com/templates/...` link and asks the person to click **Customize this template** and send the new link. In a side panel the agent can click that button on the person's own tab, with their yes, so the round trip goes away.
- **The panel is narrow.** About 400 px. In-chat views and long replies were built for a full chat column.

The sandboxes in these apps can't reach websites, but the side panel's browser can, signed in as the person. That makes the side panel the one place where a template page, a live website or an image on a page can come in without downloads.

## What Changes

- **Start from the open tab.** A short "In a browser side panel" section in the main skill (and the hosted and serverless copies). When the agent has tab tools and no file tools, it reads the open tab's address first and routes:
  - a Canva design → `import_feima_design_canva_design` with that link;
  - a Canva template page → ask once whether to click **Customize this template** on their tab (it adds a design to their Canva account), click it, wait for the editor address, then import that design. If they say no, the existing reply with the step stands;
  - a Figma file → the Figma route;
  - any other website → offer what fits the ask: a design system from the site, a site audit or a redesign;
  - an image the person points at → the picture import, through the upload link on the hosted route.
  It never reads canva.com pages to get layout or text: the connector reads the design.
- **Template link reply, made clickable.** Outside side panels, the template reply gains the template link as a link the person clicks, and one line on what to paste back. No change to what the tool reads.
- **Full-size pictures in the side panel.**
  - Hosted route: the Canva import already takes the export links (`pptx.fileUrl`, `pngs[].fileUrl`) and downloads them on the gateway from Canva's export host only (found while building, 24 December 2026; no new `exportUrls` input). The side panel section tells the agent to use them and never to capture pictures from the page.
  - Serverless Claude route: probe first whether Claude's artifact tools can take a remote picture by link. If they can, use the export links; if not, the import reply says the pictures are screen size and how to swap in the originals (Iven's run already said this in plain words).
  - Never capture pictures from the page one by one when an export link exists.
- **Results fit the panel.** In a side panel, open the result in a tab (the Claude Design canvas, the hosted viewer link, the artifact) instead of an in-chat view, keep replies under about 120 words with a link, and lay out the MCP App views (pickers, preview, review panel) in one column below 480 px.
- **ChatGPT side chat probe.** Check whether the hosted ChatGPT plugin's tools are offered in the extension side chat, and whether the agent there can read and click the tab. The skill text for ChatGPT follows the result; until then it says nothing about the side chat.
- **Docs.** A "Browser side panel" row in `docs/getting-started/claude.md` and `chatgpt.md` (what works, what doesn't, which plans), and the side-panel template flow in `docs/guides/import-a-design-file.md`.

Not in this change: our own browser extension (held until we see how often people bring templates and web pictures), reading the open tab without the host's own browser tools, Canva template search (Canva doesn't offer it), and local folders in the side panel (the hosts don't allow it).

## Capabilities

### New Capabilities

- `browser-side-panel`: starting from the open tab, the template click with consent, full-size pictures without page captures, panel-sized results.

### Modified Capabilities

None. The Canva import keeps its read steps; `exportUrls` is an added input.

## Impact

- Skills: `packages/content/local/overview/SKILL.md` (side panel section, template reply), hosted and serverless renders via `npm run sync-content`.
- `packages/core/src/import/canvaDesign.ts` (template reply link), `packages/core/src/generation/canvaLink.ts` (same reply), mcp-server tool schema and the hosted description layer.
- `packages/core/src/preview/mcpApp` (one-column layout below 480 px).
- Docs: `docs/getting-started/claude.md`, `docs/getting-started/chatgpt.md`, `docs/guides/import-a-design-file.md`, `docs/reference/tools.md`, `docs/ROADMAP.md`.
