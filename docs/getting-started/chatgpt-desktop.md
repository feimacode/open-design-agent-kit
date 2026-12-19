# ChatGPT desktop

Other ways to add Feima Design to ChatGPT, including the web, are compared in [Feima Design in ChatGPT and Codex](chatgpt.md).

Feima Design runs in the ChatGPT desktop app (macOS and Windows) as a **desktop plugin**: the same skills Codex uses, plus the Feima Design MCP server, running on your computer. ChatGPT marks plugins like this "Desktop only". They work in threads that run on your computer, in the **Work** and **Codex** tabs, not in ChatGPT on the web or on your phone.

## What you need

- The ChatGPT desktop app. Plugins and the Work tab depend on your plan; Plus and Pro have them.
- [Node.js](https://nodejs.org/) 18 or later. The install points the plugin's server at the Node that ran it, so ChatGPT doesn't need `node` on its own path (on Windows it only has its bundled runtime). Nothing is downloaded when the server starts.

## Install

In a terminal:

```bash
npx @feimacode/open-design-agent-kit install chatgpt
```

It downloads the plugin for its own version from the [GitHub release](https://github.com/feimacode/open-design-agent-kit/releases/latest), checks its checksum, unpacks it into `~/.codex/plugins/feima-design/` and lists it in `~/.agents/plugins/marketplace.json`. Every path it writes is printed. See [`install`](../reference/cli.md#install).

Then:

1. Quit and reopen the ChatGPT desktop app.
2. Open **Plugins**, find **Feima Design** under **Personal**, and turn it on.
3. In a new **Work** thread, type `@` and pick Feima Design, or just ask for a design.

## Your first design

To see what styles there are, ask "show me the design systems": you get a short list and the gallery link, which ChatGPT can open in its built-in browser. "Compare Duolingo and Kami" gives a side-by-side page.


Try: "Make a poster for our café's Saturday jazz night, A3, warm and hand-made." The agent picks a recipe and a design system, writes the page, checks it in a browser and offers to export it.

Designs are saved in **Documents/Open Design** (or **Feima Design** in your home folder), one subfolder per design. To use a project folder instead, say so ("save designs in ~/Projects/menu").

## Updating and removing

- Update: `npx @feimacode/open-design-agent-kit@latest install chatgpt`, then restart ChatGPT.
- Remove: `npx @feimacode/open-design-agent-kit uninstall chatgpt`. Your designs are kept.

## If the tools don't appear

ChatGPT shows no error when it can't start a plugin's server: the skills load, but Feima Design's tools are missing, and the assistant may say so. Run this in a terminal. It changes nothing and says what's wrong:

```bash
npx @feimacode/open-design-agent-kit install chatgpt --check
```

It looks at the plugin folder, its entry in ChatGPT's plugin list, the Node.js the server starts with, copies of the plugin uploaded to your ChatGPT account, WSL and Windows, and starts the server the way ChatGPT does. Each problem comes with its fix. The usual ones:

- **Node.js not found:** ChatGPT starts the server with the Node.js that ran the install. Run the install again from a terminal where `node --version` shows 18 or later, also after you move, upgrade or remove that Node.
- **An uploaded copy:** a zip built before 2026-12-14 and uploaded in ChatGPT's **Plugins** page brings the skills but its server can't start. Remove it and keep the one under **Personal**, or upload a newer zip. Turn on only one Feima Design at a time.
- **WSL and Windows:** an install inside WSL reaches only a ChatGPT running inside WSL. For ChatGPT for Windows, run the install from PowerShell too.
- **An older copy still in use:** after upgrading, turn Feima Design off and on under **Plugins → Personal**, then quit and reopen ChatGPT.

The install itself also starts the server once and stops with the reason if it doesn't start. If the check passes and the tools are still missing, [open an issue](https://github.com/feimacode/open-design-agent-kit/issues) with its output, which includes the Codex version from ChatGPT's logs.

## Good to know

- **In-chat previews.** Whether ChatGPT shows Feima Design's inline preview, pickers and question cards for a desktop plugin is still being checked. Until then, the Files list starts with **Preview (click to comment)**, which opens in ChatGPT's built-in browser: click **Comment**, then any part, write a note, press **Copy feedback** and paste it into the chat.
- **Claude-only features** (Claude Design systems, Claude artifacts) aren't offered in ChatGPT.
- **ChatGPT on the web** uses the web zip or the hosted connector instead. See [Claude and ChatGPT on the web](claude-and-chatgpt-web.md).
