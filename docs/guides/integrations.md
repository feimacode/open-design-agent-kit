# Connect other services

Some steps end in another service: importing a design into Canva, reading a Figma frame, saving to Google Drive, writing a Notion page, sharing in Slack or posting to a social network. When that service's own MCP server is connected to your agent, the agent can do the step itself instead of handing you a file to upload by hand.

Feima Design keeps a short list of **trusted integrations**: official servers run by the vendors, plus well-known posting services. The agent looks them up with [`list_feima_design_integrations`](../reference/tools.md#list_feima_design_integrations). If one is already connected, it uses it. If not, it can help you connect one, but only after you say yes.

## Supported integrations

<!-- integrations:start -->
| Integration | What the agent can do with it | Sign-in | Notes |
|---|---|---|---|
| Canva | Import a design, upload assets, export, read brand kits | Canva account | Also a claude.ai connector |
| Figma | Read frames into code, push designs in as editable layers, export and upload assets | Figma account | Only approved clients; Codex can write to Figma Design and FigJam only |
| Notion | Read pages, create pages, upload files | Notion account | Available tools depend on your workspace plan |
| Google Drive | Search, read and save files | Google account | Outside claude.ai, needs your own Google Cloud OAuth client |
| Slack | Share a message or image in a channel | Slack account | Only Slack's partner clients |
| Buffer | Draft and schedule posts on X, LinkedIn, Instagram, Facebook, Threads, Bluesky, Mastodon, TikTok, Pinterest, YouTube | **API key** you set as `BUFFER_API_KEY` | Images must be public URLs; text only on X, Mastodon, Threads and Bluesky |
| Metricool | Schedule posts on Instagram, Facebook, LinkedIn, TikTok, YouTube | Metricool account | Also a claude.ai connector |
| X | Post through X's own server | Your X developer app | Self-hosted; set up by hand from [xdevplatform/xmcp](https://github.com/xdevplatform/xmcp) |
| Shopify | Update products and descriptions in your store | Shopify store owner or staff account | A claude.ai connector; writes to a live store |
<!-- integrations:end -->

For social posts, X's own server comes first when you have it. Otherwise the agent uses whichever posting service you've connected. If more than one would work and none is connected, it asks which one you use.

## See what's connected

Every integration has one of three statuses:

- 🟢 **Connected**: its tools are available, so workflows use it automatically.
- 🟡 **Installed, not connected**: it's configured but not usable yet. It usually needs a sign-in or a restart.
- ⚪ **Not installed**.

**In chat (any agent):** run `/feima-design-integrations` (`/feima-design:feima-design-integrations` with the Claude Code plugin), or just ask "which integrations are connected?". The agent lists them by purpose with their status and next step, and offers to set up any you pick. In Claude Code and Codex it also checks `claude mcp list` / `codex mcp list` to spot 🟡 ones.

> **In VS Code:** the **Integrations** view in the Feima Design sidebar shows the same list with coloured dots. Click one to open its setup view:
> - **Install in VS Code** opens VS Code's own install page; you confirm there, and API keys go into VS Code's secure prompt.
> - Or copy the `mcp.json` snippet and add it yourself (**Open User MCP Configuration**).
> - It also shows how to manage without the integration.
>
> A connected integration offers **Use in chat** instead. The view refreshes when you open it or return to VS Code; use its refresh button after installing.

## What the agent does

1. **Looks up the providers** for the step, then **checks its own tools** for one that's already connected.
2. **Uses it** if it's there. Each action that touches your account still goes through your agent's normal approval prompt. Feima Design never pre-approves another service's tools.
3. **Offers setup once** if none is connected, saying what the integration does and what sign-in it needs. **Nothing is installed until you say yes.**
4. After your yes, it adds the server to **your user-level configuration**, never to a file committed to the project. It then helps you sign in, reloads if needed, and checks that the tools appeared.
5. **If you say no**, it carries on with the manual steps the workflow already had, such as exporting a file for you to upload.

Publishing, sending or posting always waits for your go-ahead, connected or not.

## Canva

The **Publish to Canva** button in the VS Code preview, and the [`publish_feima_design_artifact_to_canva`](../reference/tools.md#publish_feima_design_artifact_to_canva) tool on every agent, use your Canva connection when there is one. After exporting the design, the agent asks which route you want:

- **Editable design (recommended):** the exported PDF or PowerPoint is put on a temporary public link (you confirm first; it lasts about an hour with `cloudflare-temporary`), and Canva converts it into a design. The agent checks the result and gives you the edit link, and can publish it as a Brand Template if you say yes.
- **Private upload:** the file goes straight into your Canva **Uploads**, and nothing goes public. Open it there to start editing.

Without a Canva connection, the agent offers to set one up once, and otherwise gives you the file and Canva's **Import a file** steps. Decks arrive as one image per slide either way, so their text isn't separately editable.

### Remix a Canva design

You can also go the other way: give the agent a Canva design link and it rebuilds the design as a kit design you can steer, resize, explore and export ([`import_feima_design_canva_design`](../reference/tools.md#import_feima_design_canva_design)). The agent reads the design through your Canva connection without changing it (it opens a read-only editing session and cancels it straight away) and exports it as PowerPoint and PNG for the font names, the full-size pictures and a reference image. Each page comes back at Canva's exact size and positions, and the agent then sorts it into named parts so steering and resizing work.

- **Templates:** open a public template in Canva with **Customize this template** first, then share that design's link. A brand template becomes a design only after you agree.
- **Fonts:** Canva hands over font names, not files, so fonts that aren't on Google Fonts get a close Google stand-in, which the reply lists. If you own the font, add its files to the design.
- **Stock photos:** pictures from Canva's library stay licensed for your own designs. A design holding them can't be saved as a template, and the agent mentions the licence before a public link or a shop listing.

No Canva connection? Download the design from Canva as PowerPoint or PDF and give the agent the file instead ([Rebuild a design from a file](import-a-design-file.md#a-canva-design-without-the-canva-connector)).

To carry the result into Claude Design, export it with `format: "claude-design"` (a canvas you can keep editing in Claude) or, for a deck, `"claude-slides"`, and publish it with `provider: "claude-design"`.

## API keys

Some services, Buffer for example, use an API key instead of a browser sign-in. The agent **never asks you for the key in chat and never writes it into a file.** You set it yourself:

- **Claude Code, Codex, Cursor:** set the environment variable (e.g. `export BUFFER_API_KEY=…` in your shell profile) and restart the agent from that shell. The configuration only refers to the variable by name.
- **VS Code:** the agent shows you a snippet to add with **MCP: Open User Configuration**. VS Code then asks for the key once and stores it securely.

> **In Claude Code:** if you sign in with a claude.ai account, the agent suggests connecting Canva, Figma, Notion, Google Drive, Slack or Metricool at [claude.ai/customize/connectors](https://claude.ai/customize/connectors). A connector added there works in every Claude app, and Claude Code picks it up in its next session. Built-in claude.ai features that aren't MCP servers, such as the GitHub integration, don't appear in Claude Code.

> **In Claude Desktop** (Chat with a folder, Cowork, claude.ai): servers come only from your claude.ai account's connectors, so the agent asks you to connect Canva, Figma, Notion, Google Drive, Slack or Metricool under **Settings > Connectors** (or at [claude.ai/customize/connectors](https://claude.ai/customize/connectors)), then start a new chat so its tools load. Another service with a browser sign-in is added as a custom connector by URL; on Team and Enterprise plans only an Owner can add one. Services that need an API key, such as Buffer, can't be added in Desktop, so the workflow's manual path applies.

> **In VS Code:** the agent adds a server with `code --add-mcp`, or asks you to use **MCP: Add Server** (choose Global). VS Code asks you to sign in the first time the server starts.

> **In Codex:** the agent runs `codex mcp add <name> --url <url>`, then `codex mcp login <name>` for services with a browser sign-in.
