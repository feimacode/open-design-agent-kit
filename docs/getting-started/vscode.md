# VS Code (GitHub Copilot Chat)

The extension builds Feima Design into Copilot Chat as native language-model tools, chat instructions and slash commands. No daemon, MCP server, API key or model setting is involved: Copilot's own model does the work with its own file tools.

## Before you start

- VS Code 1.104 or later.
- [GitHub Copilot Chat](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat), or any chat agent that can call VS Code's language-model tools. The gallery, collections and preview work without one; generating needs one.
- Optional:
  - an installed Chrome, Edge or Chromium, for exporting images, PDFs and PowerPoint;
  - [FFmpeg](https://ffmpeg.org/), for video and for exporting animations as MP4, WebM or GIF.

## Install

Search "Feima Design" in the Extensions view, or install it from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit). There's nothing to configure. Open **Welcome → Walkthroughs → Get started with Feima Design** for a guided tour.

## Your first design

1. Open a folder, then open Copilot Chat in **agent** mode.
2. Ask in plain words:

   > Make me a pitch deck for a Series A fintech startup, editorial style.

3. Copilot browses the catalog (`list_feima_design_skills`), picks a recipe, gets instructions (`prepare_feima_design_brief`), writes the files, and registers the artifact.
4. The result opens in the **Feima Design Artifact Preview**, and the files are in your workspace:

   ```
   .open-design/series-a-fintech-pitch/series-a-fintech-pitch.html
   .open-design/series-a-fintech-pitch/series-a-fintech-pitch.html.artifact.json
   ```

Or be explicit:

- `/od-deck-guizang-ppt A 10-slide pitch deck for…` runs a [curated recipe](../reference/prompts-and-commands.md#curated-entries).
- `/feima-design-social-post An X post announcing our v2 launch` designs a post and exports the PNG.
- **Feima Design: Open Gallery** (or the home icon on the **Gallery** section's header) opens the same page ChatGPT's sidebar shows: "What will you design today?" with ready prompts (poster, social post, slide deck, landing page, dashboard, logo), four typical examples, every remixable example with large previews, the design systems, and your recent designs. Each prompt and **Remix this** opens a draft in a new chat for you to finish and send.
- "Use the Starbucks design system, then build me a landing page" sets the active design system and uses it from then on.

## Where things are

- **The Feima Design activity-bar icon:** the **Gallery** (examples to remix; the home icon on its header opens the full gallery page), **Design Systems** (browse and preview them), **Collections** (multi-screen flows and [explorations](../guides/explore-directions.md)) and **Integrations** ([which services are connected](../guides/integrations.md#see-whats-connected)).
- **The status bar:** the active design system. Click it to change it.
- **Right-click an `.html` file → Open Artifact Preview:** view, comment on, edit or tweak any artifact, and export or share it from the toolbar. See [Preview, comment and edit](../guides/preview-comments-edit.md).
- **Feima Design: Open Docs:** opens this documentation.

## Next

- [Generate a design](../guides/generate-a-design.md), [Explore design directions](../guides/explore-directions.md) and [Design systems](../guides/design-systems.md)
- [Social media posts](../guides/social-posts.md), [Posters and print](../guides/posters.md), [Export images](../guides/export-images.md), [Export decks and PDFs](../guides/export-decks.md)
- [Share and publish](../guides/share-and-publish.md) and [Connect other services](../guides/integrations.md)
- [All guides](../guides/README.md)
- [Settings](../reference/settings-and-env.md#vs-code-settings)
