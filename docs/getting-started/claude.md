# Feima Design in Claude

Claude has several ways to add Feima Design. Which one works depends on where you use Claude (Claude Code, the Desktop app's Code tab or Chat, claude.ai, your phone) and on whether you can run Node.js. This page lists every route, what each can do, and links to the steps.

**Short version:**

- **Claude Code, or Claude Desktop with a folder, and you can run Node.js:** install the **Feima Design** plugin. Everything works.
- **claude.ai, your phone, Chat without a folder, or no Node.js:** install **Feima Design Hosted** from the same marketplace.

Unlike ChatGPT, Claude syncs a plugin from our GitHub marketplace to every surface, the web included. So you don't need a directory listing to use Feima Design on claude.ai.

## Every route

| Route | Where it works | Needs | Skills | Tools run on | Steps |
|---|---|---|---|---|---|
| **Feima Design** plugin (marketplace `feimacode/open-design-agent-kit`) | Claude Code (terminal, IDE, Desktop's Code tab), Desktop Chat with a folder | Node.js 18+ | Yes | Your computer | [Claude Code](claude-code.md), [Claude Desktop](claude-desktop.md) |
| **Feima Design Hosted** plugin (same marketplace) | Everywhere the plugin syncs: claude.ai, Desktop Chat, phone, Claude Code | Nothing | Yes (hosted set) | Our hosted server | [Which plugin](claude-code.md#which-plugin) |
| Desktop extension (`open-design-<version>.mcpb`) | Claude Desktop Chat, with or without a folder | Nothing | No (pair it with a plugin) | Your computer, on Desktop's own Node | [Claude Desktop](claude-desktop.md#install-the-desktop-extension) |
| Custom connector (`https://open-design.feimacode.com/mcp`) | claude.ai, Desktop, phone | A plan that allows custom connectors | No | Our hosted server | [Claude and ChatGPT on the web](claude-and-chatgpt-web.md) |
| Directory plugin (serverless) | claude.ai, Desktop, phone | Code execution turned on | Yes (serverless set) | Claude's own sandbox, plus a read-only catalogue | Coming to the directory; see [the web page](claude-and-chatgpt-web.md) |
| Project setup (`init --tools claude`) | Claude Code, one project | Node.js 18+ | Yes | Your computer | [Claude Code](claude-code.md#option-b-write-it-into-your-project) |

Chat (on claude.ai, in Desktop and on your phone) [ignores a plugin's local server](https://claude.com/docs/plugins/platform-support). With **Feima Design** (local) you get the skills there but no tools. Use **Feima Design Hosted** in Chat, or open a folder in Desktop.

## What each kind of route can do

| | Local (plugin, extension, project setup) | Hosted (Feima Design Hosted, custom connector) | Serverless (directory plugin) |
|---|---|---|---|
| Where designs are saved | A folder on your computer (`.open-design/`, or `~/Documents/Open Design/` for the extension) | A project on our server, deleted 7 days after you last use it | Your Claude artifacts |
| Checks and exports | PNG, PDF, editable PowerPoint, video, print | PNG, PDF, PowerPoint, as download links valid for 24 hours | PNG and PDF in the sandbox's browser; PowerPoint through Claude's own file skills |
| Preview | Live browser preview with comments; Desktop's Browser pane | In-chat view and viewer links | The artifact itself |
| Design systems | All 198, plus your own | All 198, plus ones you create there | All 198 from the read-only catalogue; 5 offline |
| Not available | | Your project's files, design systems from a website, Figma, Canva and shop hand-offs, recurring jobs, live preview ([full list](../reference/remote-server.md#what-a-project-can-do)) | Boards, live sharing, upload pages, viewer links, hand-offs |

Install one Feima Design plugin at a time. **Feima Design** and **Feima Design Hosted** share a name, so their skills and tools would clash.

## In the Chrome side panel

Claude in Chrome's side panel runs your skills and connectors next to the page you're on, but it can't reach files on your computer (Max and Team plans, rolling out to Pro, since 12 August 2026). With the Feima Design Hosted plugin or the custom connector, and the Canva connector:

- **Start from the tab.** Ask "import this design" with a Canva design open and the agent imports that design; you don't paste a link. With a website open, ask for its design system, an audit or a redesign.
- **Canva templates.** On a template page, the agent asks once whether to click **Customize this template** for you (it adds a design to your Canva account), then imports the new design. Canva's connector can't open templates any other way.
- **Full-size pictures.** The import downloads Canva's own exports on our hosted server, so photos come in full size. The agent never copies pictures off the page one by one.
- **Results open in a tab**, because the panel is narrow; replies stay short and in-chat pickers sit in one column.

Without the hosted server (the serverless directory plugin), imports from Canva can't download the exports, so pictures come in screen size; the reply says so and how to swap in your originals.

## Next

- [Claude Code](claude-code.md), [Claude Desktop](claude-desktop.md), [Claude and ChatGPT on the web](claude-and-chatgpt-web.md)
- [Feima Design in ChatGPT and Codex](chatgpt.md): the same overview for ChatGPT.
