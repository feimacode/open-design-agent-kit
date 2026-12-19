# Claude and ChatGPT on the web

Feima Design also runs as a hosted connector, so you can use it in Claude and ChatGPT without installing anything: on the web, in the desktop apps' ordinary chats, and on your phone. It's the same tools, run on our server at `https://open-design.feimacode.com/mcp` instead of your computer. This is the version listed in Claude's connector directory and ChatGPT's plugin directory.

If you can install something, the local versions do more: they save designs in a folder you can see, work with your project's files and your own accounts (Figma, Canva, your shop), and keep everything on your computer. See [Claude Desktop](claude-desktop.md), [Claude Code](claude-code.md) or [ChatGPT desktop](chatgpt-desktop.md).

## Add it

On claude.ai, the local **Feima Design** plugin isn't enough: Chat [ignores a plugin's local server](https://claude.com/docs/plugins/platform-support), so you'd get the skills without the tools. Use **Feima Design Hosted** or the connector below.


**Claude, with the skills:** install the **Feima Design Hosted** plugin: in **Customize → Plugins**, choose **Add marketplace**, enter `feimacode/open-design-agent-kit` and install **Feima Design Hosted** (in Claude Code, `/plugin install feima-design-hosted`). It connects to this server and adds the skills, so results match the local plugin more closely. Needs no Node.js, so it suits work computers where Node is blocked.

**Claude:** find **Feima Design** in the connector directory once it's listed. Until then, add it as a custom connector: in **Settings → Connectors**, choose **Add custom connector** and give the URL above. No sign-in is needed. Custom connectors depend on your plan.

**ChatGPT:** find **Feima Design** in the plugin directory once it's listed. Until then, add it yourself on the web: open **Plugins** (chatgpt.com/plugins), press **Add** and choose **Add custom MCP server**, paste the URL above, set **No authentication**, and press **Create as a plugin**. OpenAI offers custom servers on Business, Enterprise and Edu, and on Pro for read-only tools.

**Claude, serverless (coming to the directory):** a lighter plugin, `packages/claude-plugin-serverless`, where Claude builds the design in its own code sandbox with readable scripts that come with the plugin, checks it in the sandbox's own browser, exports PNG and PDF, and keeps it as your Claude artifact. Nothing you make is sent to us: its only connector is a read-only catalogue of design systems and examples (`https://open-design.feimacode.com/catalogue/mcp`). It needs code execution turned on (**Settings → Capabilities**). To continue a design in another chat, give Claude the artifact's link. It doesn't have boards, live sharing, upload pages or viewer links; use Feima Design Hosted for those.

## ChatGPT on the web: upload Feima Design

A lighter Feima Design that ChatGPT on the web accepts as an upload. It has only skills and small Python scripts: ChatGPT builds the design in its own Python sandbox, checks it in the sandbox's browser, shows a preview in the side browser and exports PNG, PDF and PowerPoint. The sandbox has no network and the plugin has no server, so nothing you make is sent to us.

1. Download `feima-design-chatgpt-web-<version>.zip` from the [latest release](https://github.com/feimacode/open-design-agent-kit/releases) (the [dev build](https://github.com/feimacode/open-design-agent-kit/releases/tag/dev-build) has `feima-design-chatgpt-web-dev.zip`).
2. In ChatGPT on the web, open **Plugins** (chatgpt.com/plugins) and upload the zip. Upload it as it is; don't unzip it.
3. Start a new chat with **Feima Design** turned on and ask for a design. The first time in each chat, ChatGPT copies the scripts into its sandbox and checks them, which takes a minute.

PNG, PDF and PowerPoint need a browser in ChatGPT's sandbox, which ChatGPT doesn't always provide. When a chat has none, you still get the preview and the design's zip; attach the zip in a new chat later for exports, or use [ChatGPT desktop](chatgpt-desktop.md).

To ask for changes, press **Comment** in the preview (or C), click the part you mean, type what should change and press Enter. Numbered pins mark your notes; click one to edit or delete it. Then press **Copy feedback** and paste it into the chat. ChatGPT finds each part and changes only that.

Chat files don't last. At the end of each round ChatGPT gives you the design as a zip: download it, and attach it in a new chat to carry on. Unzipped, it's an ordinary design folder that the desktop versions can open too.

It carries 12 design systems. For any other, open its page in the [gallery](https://feimacode.github.io/open-design-agent-kit/design-systems/), download its `DESIGN.md` and `tokens.css`, and attach them. It can't take a design system from a website, hand off to Figma, Canva or a shop, share links, make boards or video, or make an editable PowerPoint (each slide is a picture). For those, use [ChatGPT desktop](chatgpt-desktop.md).

## Your first design

Try:

> Make an A4 poster for a community seed swap this Saturday at 10am in Riverside Park.

The assistant starts a project, picks a layout and one of the ready-made styles, writes the design, checks it in a real browser and shows it in the chat where the host can show it. Then:

- "Save it as a PDF" (or PNG, JPEG, PowerPoint): the reply has a download link, valid for 24 hours. Long exports, such as PowerPoint or video, run in the background and the assistant checks back.
- "Make an Instagram post version": the design is adapted to another size.
- "Give me a link I can share": a read-only viewer link, where the server offers one.

## Where your designs are

Each design lives in a project on the server, which the assistant names with a short handle. Projects without an account are deleted 7 days after you last used them; ask the assistant to delete one sooner. Download what you want to keep.

The hosted server keeps only the files of your designs and what's needed to run them. See the [privacy policy](../legal/privacy.md#the-hosted-server).

## What's different from the local versions

The hosted connector can't reach your computer or your accounts, so these aren't offered: saving into a folder of yours, opening a live browser preview, turning a document from your disk into a deck, taking a design system from a website, Figma, Canva and shop hand-offs, porting to app code, and recurring jobs. The full list is in [Hosted server](../reference/remote-server.md#what-a-project-can-do).

With the connector alone, the skills that guide each kind of design aren't loaded. The server gives the assistant a short version of the main flow instead, so results can be a little less polished than with a plugin.

The hosted plugins (**Feima Design Hosted**, the Claude directory plugin and the ChatGPT directory app) carry the skills, minus the ones that need your computer: website audits, recurring jobs, the live browser preview and turning a docs folder into pages. Ask for one of those and the assistant says it needs the local version. The skills they keep are written for the hosted server, for example asking you to attach a document instead of reading it from a folder.

In ChatGPT the assistant keeps the design's working files in its own Python sandbox and edits them there, then syncs them to our server before it checks, shows or exports the design (`sync_feima_design_folder`). Only the files that changed travel, as one zip. If ChatGPT resets its sandbox, the next sync brings the files back from the server, which keeps them as long as the project lives.

## Next

- [Generate a design](../guides/generate-a-design.md) and [Posters and print](../guides/posters.md): what to ask for.
- [Design systems](../guides/design-systems.md): the ready-made styles.
- [Hosted server](../reference/remote-server.md): how the service works, for administrators and the curious.
