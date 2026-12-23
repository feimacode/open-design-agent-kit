# ChatGPT desktop

Other ways to add Feima Design to ChatGPT, including the web, are compared in [Feima Design in ChatGPT and Codex](chatgpt.md).

Feima Design runs in the ChatGPT desktop app (macOS and Windows) as a **desktop plugin**: the same skills Codex uses, plus the Feima Design MCP server, running on your computer. ChatGPT marks plugins like this "Desktop only". They work in threads that run on your computer, in the **Work** and **Codex** tabs, not in ChatGPT on the web or on your phone.

## What you need

- The ChatGPT desktop app. Plugins and the Work tab depend on your plan; Plus and Pro have them.
- [Node.js](https://nodejs.org/) 18 or later, installed with the normal installer from nodejs.org. Feima Design's server runs on your computer with it. Nothing is downloaded when the server starts.

## Install

Pick one of three ways. The first two need no terminal.

| Way | Best for | You do |
|---|---|---|
| [Upload the zip](#upload-the-zip) | Most people | Download one file, upload it in **Plugins** |
| [Add the marketplace](#add-the-marketplace) | Staying up to date, and workspaces | **Plugins → Add → Add a marketplace**, Source `feimacode/open-design-agent-kit`, then install from it |
| [Install from a terminal](#install-from-a-terminal) | People comfortable with a terminal, or when the others don't start the tools | Run one command |

Install only one of them. Two copies of Feima Design give ChatGPT two sets of the same skills.

### Upload the zip

1. From the [latest release](https://github.com/feimacode/open-design-agent-kit/releases/latest), download `open-design-chatgpt-plugin-<version>.zip`. Not the `-hosted.zip`: that one is for the plugin directory.
2. In the ChatGPT desktop app, open **Plugins**, choose **Add**, then **Upload plugin**, and pick the zip. Upload it as it is; don't unzip it.
3. Turn **Feima Design** on, then start a new **Work** or **Codex** thread.

To update, download the newer zip and upload it the same way (**Upload new version** in the plugin's details, where ChatGPT offers it). An uploaded plugin is saved to your account, but its tools run only in the desktop app, so ChatGPT marks it **Desktop only**.

### Add the marketplace

Feima Design's GitHub repository is also a plugin marketplace: `https://github.com/feimacode/open-design-agent-kit`. Install **Feima Design** (`feima-design`) from it, not **Feima Design Hosted**, which is for Claude.

- **Your own account:** in the ChatGPT desktop app, open **Plugins**, press **Add** and choose **Add a marketplace**. In the **Add plugin marketplace** form, enter `feimacode/open-design-agent-kit` as **Source**, leave **Git ref** and **Sparse paths** empty, and press **Add marketplace**. Then install **Feima Design** from it and turn it on. For preview builds, enter `feimacode/feima-design-next` instead.
- **Workspace admins (Business, Enterprise, Edu):** in the **Admin console**, open the workspace's **Plugins**, choose **Add**, then **Import marketplace**. In **Source**, enter `https://github.com/feimacode/open-design-agent-kit`, leave **Path** and **Branch, tag, or commit** empty, and choose **Import marketplace**. Then make **Feima Design** available to members. Daily sync keeps it up to date. Each member still needs Node.js. See OpenAI's [Importing and syncing plugin marketplaces from GitHub](https://help.openai.com/articles/20001504).
- **With the Codex CLI instead:**

  ```bash
  codex plugin marketplace add feimacode/open-design-agent-kit
  codex plugin add feima-design@open-design-agent-kit
  ```

  Then quit and reopen ChatGPT.

Preview builds come from the `feimacode/feima-design-next` marketplace (`feima-design-next@feima-design-next`).

### Install from a terminal

```bash
npx @feimacode/open-design-agent-kit install chatgpt
```

It downloads the plugin for its own version from the [GitHub release](https://github.com/feimacode/open-design-agent-kit/releases/latest), checks its checksum, unpacks it into `~/.codex/plugins/feima-design/` and lists it in `~/.agents/plugins/marketplace.json`. Every path it writes is printed. See [`install`](../reference/cli.md#install). It also points the plugin's server at the Node.js that ran it, which helps on Windows, where ChatGPT may not find `node` by itself.

Then:

1. Quit and reopen the ChatGPT desktop app.
2. Open **Plugins**, find **Feima Design** under **Personal**, and turn it on.
3. In a new **Work** thread, type `@` and pick Feima Design, or just ask for a design.

## Start from the sidebar

Once the plugin is on, **Feima Design** appears in the sidebar under **More** (ChatGPT desktop 26.1218 or later). It opens a full page with ready prompts (poster, social post, slide deck, landing page, dashboard, logo), the remixable examples and design systems, and your recent designs with **Continue**. A prompt opens as a draft in a new chat for you to fill in the brackets and send; nothing is sent without you. Inside a chat, the same page is a tab in the side panel, where prompts go into that chat.

The page works in both kinds of thread. That matters in ChatGPT threads, where the agent calls tools from a script and the in-chat views (pickers, previews) don't show.

If it doesn't appear, update ChatGPT desktop, make sure the plugin is turned on under **Plugins**, and run the check in [If the tools don't appear](#if-the-tools-dont-appear): an old Codex setting can run an older Feima Design server in the plugin's place.

## Your first design

To see what styles there are, ask "show me the design systems": you get a short list and the gallery link, which ChatGPT can open in its built-in browser. "Compare Duolingo and Kami" gives a side-by-side page.


Try: "Make a poster for our café's Saturday jazz night, A3, warm and hand-made." The agent picks a recipe and a design system, writes the page, checks it in a browser and offers to export it.

Designs are saved in **Documents/Open Design** (or **Feima Design** in your home folder), one subfolder per design. To use a project folder instead, say so ("save designs in ~/Projects/menu").

## Updating and removing

- **Uploaded zip:** upload the newer zip; remove it in **Plugins**.
- **Marketplace:** a workspace import syncs daily; on your own computer, `codex plugin marketplace upgrade` (or remove and add it again), then restart ChatGPT. Remove it in **Plugins** or with `codex plugin remove feima-design@open-design-agent-kit`.
- **Terminal:** `npx @feimacode/open-design-agent-kit@latest install chatgpt`, then restart ChatGPT. Remove with `npx @feimacode/open-design-agent-kit uninstall chatgpt`.

Your designs are kept in every case.

## If the tools don't appear

ChatGPT shows no error when it can't start a plugin's server: the skills load, but Feima Design's tools are missing, and the assistant may say so. Run this in a terminal. It changes nothing and says what's wrong:

```bash
npx @feimacode/open-design-agent-kit install chatgpt --check
```

It looks at the plugin folder, its entry in ChatGPT's plugin list, the Node.js the server starts with, copies of the plugin uploaded to your ChatGPT account, WSL and Windows, and starts the server the way ChatGPT does. Each problem comes with its fix. The usual ones:

- **Uploaded zip or marketplace, tools missing:** these start the server with the `node` ChatGPT finds on its own. On Windows that is often none. Install Node.js from nodejs.org and restart ChatGPT, or use the terminal install, which points the server at a Node.js it knows.

- **An older version, or no page in the sidebar:** if you once set Feima Design up by hand for Codex, `~/.codex/config.toml` may still have an `[mcp_servers.feima-design]` section. ChatGPT runs that server instead of the plugin's. Delete the section and restart ChatGPT.

- **Node.js not found:** ChatGPT starts the server with the Node.js that ran the install. Run the install again from a terminal where `node --version` shows 18 or later, also after you move, upgrade or remove that Node.
- **An uploaded copy:** a zip built before 2026-12-14 and uploaded in ChatGPT's **Plugins** page brings the skills but its server can't start. Remove it and keep the one under **Personal**, or upload a newer zip. Turn on only one Feima Design at a time.
- **WSL and Windows:** an install inside WSL reaches only a ChatGPT running inside WSL. For ChatGPT for Windows, run the install from PowerShell too.
- **An older copy still in use:** after upgrading, turn Feima Design off and on under **Plugins → Personal**, then quit and reopen ChatGPT.

The install itself also starts the server once and stops with the reason if it doesn't start. If the check passes and the tools are still missing, [open an issue](https://github.com/feimacode/open-design-agent-kit/issues) with its output, which includes the Codex version from ChatGPT's logs.

## Good to know

- **In-chat previews.** Whether ChatGPT shows Feima Design's inline preview, pickers and question cards for a desktop plugin is still being checked. Until then, the Files list starts with **Preview (click to comment)**, which opens in ChatGPT's built-in browser: click **Comment**, then any part, write a note, press **Copy feedback** and paste it into the chat.
- **Claude-only features** (Claude Design systems, Claude artifacts) aren't offered in ChatGPT.
- **ChatGPT on the web** uses the web zip or the hosted connector instead. See [Claude and ChatGPT on the web](claude-and-chatgpt-web.md).
