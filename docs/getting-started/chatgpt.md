# Feima Design in ChatGPT and Codex

ChatGPT has several ways to add Feima Design. Which one works depends on where you use ChatGPT (web, desktop app, phone, Codex) and on your plan. This page lists every route, what each can do, and links to the steps.

**Short version:**

- **ChatGPT desktop app, and you can install Node.js:** add the [desktop plugin](chatgpt-desktop.md#install) by uploading its zip in **Plugins** or from our GitHub marketplace (no terminal), or with one terminal command. Everything works.
- **Codex (CLI, IDE extension, or the desktop app's Codex mode):** add the [GitHub marketplace](codex.md#install-the-plugin-all-projects). Everything works.
- **ChatGPT on the web:** upload the [web zip](claude-and-chatgpt-web.md#chatgpt-on-the-web-upload-feima-design) under **Plugins**. ChatGPT makes the design in its own Python sandbox; nothing is installed and nothing is sent to us. Or add the [hosted server as a custom MCP server](claude-and-chatgpt-web.md) if your plan allows it. The directory listing is in review.

## Every route

| Route | Where it works | Needs | Skills | Tools run on | Steps |
|---|---|---|---|---|---|
| `install chatgpt` (desktop plugin) | ChatGPT desktop: Work and Codex tabs | Node.js 18+, a terminal once | Yes | Your computer | [ChatGPT desktop](chatgpt-desktop.md) |
| GitHub marketplace (**Plugins → Add → Add a marketplace** in ChatGPT desktop, or `codex plugin marketplace add feimacode/open-design-agent-kit`) | ChatGPT desktop, Codex CLI, Codex IDE extension | Node.js 18+, no terminal in the app | Yes | Your computer | [Add the marketplace](chatgpt-desktop.md#add-the-marketplace), [Codex](codex.md#install-the-plugin-all-projects) |
| Local zip uploaded in **Plugins** (`open-design-chatgpt-plugin-<version>.zip` from the release) | ChatGPT desktop only | Node.js 18+, no terminal | Yes | Your computer | [Upload the zip](chatgpt-desktop.md#upload-the-zip) |
| Workspace admin imports the GitHub marketplace | ChatGPT desktop for the workspace's members | Business or Enterprise admin; Node.js on each computer | Yes | Each member's computer | [Add the marketplace](chatgpt-desktop.md#add-the-marketplace) |
| Custom MCP server (`https://open-design.feimacode.com/mcp`, no authentication) | Web, desktop, phone | A plan that offers **Add custom MCP server** | No | Our hosted server | [Claude and ChatGPT on the web](claude-and-chatgpt-web.md) |
| ChatGPT directory listing | Web, desktop, phone | Nothing | Yes (hosted set) | Our hosted server | Not listed yet: in review |
| Web zip (`feima-design-chatgpt-web-<version>.zip` from the release, skills only) | Web, and probably desktop (not yet checked) | An account that can upload plugins | Yes (web set) | ChatGPT's own sandbox | [Upload Feima Design](claude-and-chatgpt-web.md#chatgpt-on-the-web-upload-feima-design) |
| Project setup (`init --tools codex`) or `codex mcp add` | Codex, one project | Node.js 18+ | `init`: yes; `mcp add`: no | Your computer | [Codex](codex.md) |

Two routes look like they should work on the web and don't:

- **The hosted zip uploaded by hand** (`…-hosted.zip`) is marked **Desktop only**. ChatGPT gives that label to any uploaded plugin that brings its own MCP server settings, even when the server is our hosted one. The hosted zip is the file we submit to the directory. Once it's listed, it works on the web.
- **A local plugin on the web or phone** never gets its tools. ChatGPT runs local servers only in the desktop app.

## What each kind of route can do

| | Local (desktop plugin, marketplace, local zip) | Hosted (custom MCP server, directory listing) | Web zip |
|---|---|---|---|
| Where designs are saved | A folder on your computer | A project on our server, deleted 7 days after you last use it | ChatGPT's chat files, plus a zip you download each round and attach to continue |
| Checks and exports | PNG, PDF, editable PowerPoint, video, print | PNG, PDF, PowerPoint, as download links valid for 24 hours | Checks in the sandbox's browser; PNG, PDF, PowerPoint with one picture per slide |
| Preview | Live browser preview with comments; ChatGPT's built-in browser, opened on a commentable copy of the design | In-chat view where ChatGPT shows it, and viewer links, both with comments | ChatGPT's side browser, with comments |
| Design systems | All 198, plus your own | All 198, plus ones you create there | 12 included; the rest are linked in the gallery, and you can attach one's DESIGN.md and tokens.css |
| Not available | | Your project's files, design systems from a website, Figma, Canva and shop hand-offs, recurring jobs, live preview ([full list](../reference/remote-server.md#what-a-project-can-do)) | Everything that needs a network or our server: website extraction, hand-offs, sharing links, boards, video |

**Comments on every route.** Whichever page ChatGPT opens, the preview, a viewer link or the side browser, has a **Comment** button: click any part of the design, write a note, then press **Copy feedback** and paste it into the chat. The notes start with `Feedback on <page>:` and name each part, so ChatGPT changes only what you pointed at. On the desktop plugin, the Files list starts with **Preview (click to comment)**: a copy of the design kept in a hidden `.preview` folder beside it, which never changes the design or its exports.

Use one Feima Design at a time. Two copies, for example the desktop plugin and an uploaded zip, give ChatGPT two sets of the same skills.

## In a browser side chat

ChatGPT's browser extension (Chrome, Edge, Brave, Vivaldi) has a side chat that reads the open page; ChatGPT Atlas closed on 9 August 2026. OpenAI's docs don't yet say whether plugins run in the side chat, and we haven't checked. When the Feima Design tools are there, the skills behave as in [Claude's Chrome side panel](claude.md#in-the-chrome-side-panel): start from the open tab, click **Customize this template** on a Canva template page only after you say yes, and open results in a tab.

## Next

- [ChatGPT desktop](chatgpt-desktop.md), [Codex](codex.md), [Claude and ChatGPT on the web](claude-and-chatgpt-web.md)
- [Feima Design in Claude](claude.md): the same overview for Claude.
