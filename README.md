<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/hero/hero-still.jpg">
<img src="docs/screenshots/hero/hero.gif" alt="Feima Design: pro-grade design, in the coding agent you already use. Four requests are typed one after another, and each becomes a finished design: a poster, a website, a trip planner app and a lesson slide." width="100%">
</picture>

# Feima Design

English | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**Pro-grade design, built right into the coding agent you already use.**

Feima Design brings [Open Design](https://github.com/nexu-io/open-design)'s design skills, brand design systems, and remixable examples into **GitHub Copilot Chat, Claude Code, Codex, Cursor**, and any other MCP-capable agent. Ask for a pitch deck, landing page, dashboard, or mobile prototype in the chat you already have open. Your agent's own model builds it with its own file tools, guided by a library that keeps the result from looking AI-generated.

**No desktop app. No daemon. No extra account, API key, or model settings.** Install it, ask, and the files show up in your repo.

## Why built-in beats another app

Open Design itself is a full local-first desktop app with its own daemon, project database, and model setup. It's excellent, but it's one more thing to install, keep running, configure, and switch into. Most of what makes it valuable day to day isn't the app. It's the **content**: 200 skills, 114 design templates, 198 brand design systems, more than 300 remixable examples, and 18 craft docs (typography, color, accessibility, anti-"AI slop"). Feima Design takes that content, adds 150+ flagship examples of its own, and builds it all into your agent with the generation workflow around it:

| | Open Design desktop app | Feima Design |
|---|---|---|
| **Install** | Desktop app plus a background daemon | One VS Code extension, Claude Code plugin, or `npx` command |
| **Where you work** | A separate app window | The agent chat you already have open |
| **Model** | Chosen and configured in the app | Whatever model your agent already uses, with no second key or bill |
| **Setup** | Providers, keys, and projects set up in the app | Nothing to configure. Your active design system is remembered per workspace. |
| **Output** | Stored in the app's project database | Plain files in your repo: diff, review, and commit them like any other code |
| **Getting to production** | Export and hand off | Promote the prototype into your real app's components, in the same session |

## What makes it different

- **Native to each agent.** It isn't a wrapper or a separate UI; each integration uses the agent's own mechanism. In Copilot, that's VS Code `languageModelTools`, chat instructions, and slash commands. In Claude Code, it's a plugin with skills and a bundled MCP server. In Codex, it's `.agents/skills` plus MCP. The agent finds the tools on its own, so you just describe what you want.
- **A curated library, not a prompt.** Task-specific recipes, brand-accurate design tokens, and hard-won craft rules. That's the difference between "a generic gradient card layout" and something that looks designed.
- **Remix, don't start blank.** Start from any of 300+ real rendered examples, plus a growing community catalog, and let the model adapt one instead of inventing from scratch.
- **Brand-consistent by default.** Pick a design system once (bundled, invented from a brief, or imported from your own) and every generation after that uses it.
- **Grounded in your codebase, and headed there.** Generation looks at your real components first. When the prototype is right, one tool call ports it into your app as idiomatic production code.
- **Checked before it's done.** The agent renders every design in a real browser, fixes what the checks find (clipped text, low contrast, missing focus states, print bleed, a generic "AI" look), then asks a critic with fresh eyes for a verdict. It asks at most three questions up front, and keeps new designs from all looking alike.
- **Everything is a file.** Artifacts, manifests, comments, and custom design systems are plain files in your workspace. There's no database, no lock-in, and nothing to export.

Ways in:

- **[VS Code extension](packages/vscode/README.md)**: native tools for GitHub Copilot Chat, plus a gallery, a live artifact preview with comments, WYSIWYG editing and a Tweaks panel, multi-screen collections and explorations, and an Integrations view.
- **[Claude Code plugin](docs/getting-started/claude-code.md)**: `/plugin install feima-design` gives you skills that trigger on design requests (including social posts, posters, campaigns, explorations, decks from documents, boards, photo books, restaurant menus and logos), 27 curated `/feima-design:*` commands, and the MCP server, registered automatically.
- **[Claude Desktop](docs/getting-started/claude-desktop.md)**: the same plugin in the Code tab, Chat and Cowork, with designs shown inline in the conversation. An optional desktop extension (`.mcpb`) needs no Node.js and works in a Chat with no folder.
- **[ChatGPT desktop](docs/getting-started/chatgpt-desktop.md)**: a desktop plugin for the Work and Codex tabs, installed with one `npx` command.
- **[Claude and ChatGPT on the web](docs/getting-started/claude-and-chatgpt-web.md)**: a hosted connector, nothing to install, for when you can't run anything locally. Designs live on the server and every export comes back as a download link.
- **[Codex CLI](docs/getting-started/codex.md)**: the same skills in Codex's own `.agents/skills` format, plus the MCP server.
- **[One-command project setup](packages/cli/README.md)**: `npx @feimacode/open-design-agent-kit init` wires Claude Code and/or Codex into your project.
- **[MCP server](packages/mcp-server/README.md)**: `npx @feimacode/open-design-agent-kit-mcp` for Cursor or any other MCP-capable agent.
- **Any agent via [`npx skills add`](https://github.com/vercel-labs/skills)**: `npx skills add https://github.com/feimacode/open-design-agent-kit/tree/main/packages/claude-plugin/skills/feima-design` drops the same skill into any of the 75+ agents `skills` supports (Cursor, OpenCode, Cline, and more). It registers the MCP server itself the first time you ask it to design something — nothing else to run first.

Published under the **feimacode** entity; the VS Code extension's publisher id is `feima`.

## See what it builds

Some of the 150+ flagship examples made for Feima Design, rendered as they ship. The quotes are short versions of the briefs behind them. Click one to open it in the [online gallery](https://gallery.feimacode.com/), or ask your agent to remix it:

<table>
<tr>
<td colspan="2" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/"><img src="docs/screenshots/flagships/posters.jpg" alt="Three posters: a turquoise ocean pool reopening with a swimmer between lane ropes, a red theatre poster whose title forms a lighthouse, and a blue winter sale with stacked knitwear" width="100%"/></a><br/>
<sub><b>"A poster for our ocean pool reopening, seen from above." "A two-hander set in a lighthouse." "Our winter clearance, loud and colourful."</b><br/>Print posters with real type, drawn or photographic images, and PDF export: <a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/">ocean pool</a>, <a href="https://gallery.feimacode.com/examples/gallery-poster-theatre/">theatre</a>, <a href="https://gallery.feimacode.com/examples/gallery-poster-seasonal-sale/">winter sale</a>.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-site-lodge/"><img src="docs/screenshots/flagships/lodge-website.jpg" alt="Website for six cabins: a lit timber cabin under a starry sky, with a night picker below" width="100%"/></a><br/>
<sub><b>"A website for our six cabins under the stars, with a night picker."</b><br/>A responsive site where the picker shows free cabins and the price for the dates you choose.</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-app-trip-planner/"><img src="docs/screenshots/flagships/trip-planner-app.jpg" alt="Trip planner app on three phones: dated stops, a hand-drawn route map and a shared-costs receipt" width="100%"/></a><br/>
<sub><b>"A trip planner for three friends: days, a map and who owes whom."</b><br/>Three linked phone screens with a drawn map and a receipt that splits the costs.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-dashboard-home-budget/"><img src="docs/screenshots/flagships/budget-dashboard.jpg" alt="Household budget dashboard with a spending wheel, upcoming bills and a savings goal" width="100%"/></a><br/>
<sub><b>"A household budget that shows what is left to spend."</b><br/>One clear number, a segmented wheel, the next bills and a savings goal, on sample data.</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-deck-lesson-water/"><img src="docs/screenshots/flagships/lesson-deck.jpg" alt="Four slides from a water cycle lesson: cover, diagram, full-photo slide and experiment steps" width="100%"/></a><br/>
<sub><b>"A Year 5 lesson on the water cycle, with a diagram and an activity."</b><br/>Four of ten slides, in one playful style.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-social-story-adopt/"><img src="docs/screenshots/flagships/stories.jpg" alt="Four yellow story cards for a dog rescue: Milo, Pip, Bea and a meet-and-greet invitation" width="100%"/></a><br/>
<sub><b>"Instagram stories for three dogs looking for homes."</b><br/>Four cards at story size, ready to export as images.</sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-pack-tea/"><img src="docs/screenshots/flagships/tea-labels.jpg" alt="Three tea labels in plum, violet and green, each with a drawn botanical" width="100%"/></a><br/>
<sub><b>"Labels for our three teas, as one family."</b><br/>A7 print labels with a drawn plant, tasting notes and a steeping guide on each.</sub>
</td>
</tr>
</table>

To make your own, your agent uses `remix_feima_design_example` (copy an example, then change it) or `prepare_feima_design_brief` (write a brief and build from scratch). They are the same two tools in every app below. The businesses and people shown are made up, and many of the photos are AI-generated; each example's `IMAGES.md` says where its images came from.

## Beyond the screen: menus, photo books, boards and logos

The newest design types, each made with the kit's own tools and shown in its browser preview:

<table>
<tr>
<td colspan="2" valign="top">
<img src="docs/screenshots/features/menu.png" alt="A restaurant menu from one menu file: the inside of a printed A4 tri-fold, the phone menu a QR code opens, and a menu board for a screen" width="100%"/><br/>
<sub><b>"Make our menu from this Square export: print, a QR code menu and a screen by the counter."</b><br/>One <code>menu.json</code> makes the printed tri-fold, the phone menu and the menu board, and keeps them the same. See <a href="docs/guides/restaurant-menus.md">Restaurant menus</a>.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/features/photo-book.jpg" alt="A landscape photo book open on a spread of sunflower photos in the preview, with the strip of all spreads below" width="100%"/><br/>
<sub><b>"A photo book of our spring garden, a chapter per flower."</b><br/>Photos from your folder, Google Photos, Drive, Dropbox or OneDrive, laid out from tested spreads and checked for print. See <a href="docs/guides/photo-albums.md">Photo albums</a>.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/features/board.png" alt="A board with three coloured sections of sticky notes, vote counts, and three rough screens joined by arrows" width="100%"/><br/>
<sub><b>"Brainstorm onboarding ideas on a board, group them, then sketch the flow."</b><br/>A whiteboard you and your agent both edit, in every host, that turns into screens, a deck or a brief. See <a href="docs/guides/boards.md">Boards</a>.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/features/logo-pack.png" alt="A logo usage sheet: primary, stacked, mark, one-colour, reversed and favicon versions of the Luma logo" width="100%"/><br/>
<sub><b>"Design a logo for Luma, a lighting studio, and give me the whole pack."</b><br/>Clean SVG files (lockup, stacked, mark, one-colour, reversed, favicon), checked at 16 and 32 px and on dark. See <a href="docs/guides/svg-logos-icons.md">Logos, icons and SVG</a>.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/features/library.png" alt="The browser preview's list of designs in a library: cards with live thumbnails, kind, age and check status" width="100%"/><br/>
<sub><b>"Set up a design library for this folder and track all my designs."</b><br/>Every design keeps its versions and can be found again from any folder. See <a href="docs/guides/libraries.md">Libraries</a>.</sub>
</td>
</tr>
</table>

Also new:

- **Present any deck** from the preview, full screen, with a presenter view (notes, timers, next slide). See [Present a deck](docs/guides/present-a-deck.md).
- **See it the way it will be seen:** the preview's **View** menu shows a print piece on its sheet with bleed, trim and fold guides, a slide in a slide frame, a post in a feed card, an email in an inbox, or the design in a mockup (a poster on a wall, a phone, a laptop), without changing the design. **Proof before printing** checks every page and side and writes a proof PDF. See [Browser preview](docs/guides/browser-preview.md#views-frames-guides-and-mockups) and [Posters and print](docs/guides/posters.md#proof-before-printing).
- **Bring designs in:** rebuild a PDF, PowerPoint, SVG or picture as an editable design, including a Canva download, a Canva design read through your Canva connector, or a Claude artifact. Give it a picture of a poster an image model made, and it rebuilds it with real text you can edit, then offers a refine round. See [Rebuild a design from a file](docs/guides/import-a-design-file.md).
- **Brand templates:** turn a design into a template with named slots, then fill it from values or one design per spreadsheet row. See [Brand templates](docs/guides/brand-templates.md).
- **Show several designs on one page** for a team review, a demo or a client pitch, each live with its interaction moments. See [Show your designs](docs/guides/showcase-your-designs.md).
- **SVG export** of a logo, an icon, a chart or a whole diagram from any design. See [Logos, icons and SVG](docs/guides/svg-logos-icons.md).

## Get started

- **VS Code (GitHub Copilot Chat):** install "Feima Design" from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit). See the [getting-started guide](docs/getting-started/vscode.md).
- **GitHub Copilot CLI and the Copilot app:** `copilot plugin install feima-design@awesome-copilot` (needs Node.js). See the [plugin README](packages/copilot-plugin/README.md).
- **Claude Code:** `/plugin marketplace add feimacode/open-design-agent-kit`, then `/plugin install feima-design`. No Node.js, or Node blocked at work? Install `feima-design-hosted` instead: the same skills, with the tools on our [hosted server](docs/getting-started/claude-and-chatgpt-web.md) (designs live there and you get links, not files). Or run `npx @feimacode/open-design-agent-kit init --tools claude` in your project. See the [getting-started guide](docs/getting-started/claude-code.md).
- **Claude Desktop:** install the same plugin (**Feima Design**, or **Feima Design Hosted** without Node.js) from **Customize → Plugins**, then use it in the Code tab or in a Chat with a folder. Optionally add the desktop extension (`open-design-<version>.mcpb` from the [releases](https://github.com/feimacode/open-design-agent-kit/releases/latest)) for the tools without Node.js, a Figma token form, and Chat without a folder. See the [getting-started guide](docs/getting-started/claude-desktop.md).
- **ChatGPT desktop (macOS, Windows):** `npx @feimacode/open-design-agent-kit install chatgpt`, restart ChatGPT, and turn on Feima Design under **Plugins → Personal**. Works in the Work and Codex tabs; needs Node.js. See the [getting-started guide](docs/getting-started/chatgpt-desktop.md).
- **ChatGPT on the web:** upload `feima-design-chatgpt-web-<version>.zip` from the release under **Plugins**; ChatGPT makes the design in its own sandbox. See [ChatGPT on the web](docs/getting-started/claude-and-chatgpt-web.md#chatgpt-on-the-web-upload-feima-design).
- **Claude or ChatGPT on the web, or your phone:** add the hosted connector `https://open-design.feimacode.com/mcp`. See the [getting-started guide](docs/getting-started/claude-and-chatgpt-web.md).
- **Codex CLI:** `npx @feimacode/open-design-agent-kit init --tools codex`. See the [getting-started guide](docs/getting-started/codex.md).
- **Any MCP agent (Cursor and others):** register `npx -y @feimacode/open-design-agent-kit-mcp` as a stdio MCP server. See the [MCP server README](packages/mcp-server/README.md).
- **Any of the [75+ agents `skills` supports](https://github.com/vercel-labs/skills):** `npx skills add https://github.com/feimacode/open-design-agent-kit/tree/main/packages/claude-plugin/skills/feima-design` (add `--agent <name>` to target one directly). The skill wires up the MCP server on its own the first time it runs.
- **Scripts and CI:** `npx @feimacode/open-design-agent-kit export …`, `check …` and `render-video …`. See the [CLI guide](docs/getting-started/cli.md).

## Works with the tools you already use

When your agent is connected to one of these services' official MCP servers, Feima Design's workflows use it directly instead of handing you a file to upload: importing into Canva, pushing designs into Figma, saving to Drive, posting through a scheduler. Nothing is installed without your yes. See [Connect other services](docs/guides/integrations.md).

<!-- integrations:start -->
| Integration | What your agent can do with it |
|---|---|
| Canva | Import a design, upload assets, export, read brand kits |
| Figma | Read frames into code, push designs in as editable layers, export and upload assets |
| Notion | Read pages, create pages, upload files |
| Google Drive | Search, read and save files |
| Slack | Share a message or image in a channel |
| Buffer | Draft and schedule posts on X, LinkedIn, Instagram, Facebook, Threads, Bluesky, Mastodon, TikTok, Pinterest, YouTube |
| Metricool | Schedule posts on Instagram, Facebook, LinkedIn, TikTok, YouTube |
| X | Post through X's own server |
| Shopify | Update products and descriptions in your store |
<!-- integrations:end -->

## Documentation

Everything lives in [`docs/`](docs/README.md):

- **Which install:** [Feima Design in Claude](docs/getting-started/claude.md), [Feima Design in ChatGPT and Codex](docs/getting-started/chatgpt.md): every route, where it works, what it can't do.
- **Getting started:** [VS Code](docs/getting-started/vscode.md), [Claude Code](docs/getting-started/claude-code.md), [Claude Desktop](docs/getting-started/claude-desktop.md), [ChatGPT desktop](docs/getting-started/chatgpt-desktop.md), [Claude and ChatGPT on the web](docs/getting-started/claude-and-chatgpt-web.md), [Codex](docs/getting-started/codex.md), [command line](docs/getting-started/cli.md).
- **Guides:**
  - [generate a design](docs/guides/generate-a-design.md), [app screens and flows](docs/guides/app-screens.md), [explore design directions](docs/guides/explore-directions.md), [audit a website](docs/guides/site-audit.md), [redesign a website](docs/guides/redesign-a-website.md), [steer one part of a design](docs/guides/steer-a-design.md), [how Feima Design keeps designs good](docs/guides/design-quality.md), [prompts to try](docs/guides/prompts-to-try.md), [turn a document into a deck](docs/guides/deck-from-a-document.md), [present a deck](docs/guides/present-a-deck.md), [rebuild a design from a file](docs/guides/import-a-design-file.md), [boards](docs/guides/boards.md), [dashboards](docs/guides/dashboards.md), [data and charts](docs/guides/data-and-charts.md), [diagrams of your code](docs/guides/diagrams.md), [3D objects](docs/guides/3d-objects.md), [3D scenes](docs/guides/3d-scenes.md), [engineering documents](docs/guides/engineering-docs.md);
  - [design systems](docs/guides/design-systems.md), [design from your app](docs/guides/design-from-your-app.md), [remix and the gallery](docs/guides/remix-and-gallery.md), [community designs](docs/guides/community-designs.md), [libraries](docs/guides/libraries.md);
  - [preview, comment and edit](docs/guides/preview-comments-edit.md) (VS Code), [browser preview](docs/guides/browser-preview.md), [inline preview in Claude Desktop](docs/guides/inline-preview.md), [Figma](docs/guides/figma.md), [promote to app code](docs/guides/promote-to-app-code.md), [build a component set](docs/guides/component-library.md), [work with Impeccable](docs/guides/impeccable.md), [show your designs](docs/guides/showcase-your-designs.md), [interaction moments](docs/guides/interaction-moments.md), [connect other services](docs/guides/integrations.md);
  - [social media posts](docs/guides/social-posts.md), [HTML email](docs/guides/html-email.md), [paste into WeChat, Notion and newsletters](docs/guides/paste-html.md), [posters and print](docs/guides/posters.md), [brand templates](docs/guides/brand-templates.md), [photo albums](docs/guides/photo-albums.md), [restaurant menus](docs/guides/restaurant-menus.md), [logos, icons and SVG](docs/guides/svg-logos-icons.md), [sell what you make](docs/guides/sell-what-you-make.md), [run a campaign](docs/guides/campaigns.md), [YouTube videos](docs/guides/youtube-video.md);
  - [export images](docs/guides/export-images.md), [export decks and PDFs](docs/guides/export-decks.md), [export animations](docs/guides/export-animations.md), [share and publish](docs/guides/share-and-publish.md), [portfolios](docs/guides/portfolio.md), [recurring design jobs](docs/guides/recurring-jobs.md).
- **Reference:** [tools](docs/reference/tools.md), [prompts and commands](docs/reference/prompts-and-commands.md), [CLI](docs/reference/cli.md), [settings and environment variables](docs/reference/settings-and-env.md), [artifact manifest](docs/reference/artifact-manifest.md), [hosted server](docs/reference/remote-server.md).
- **Help:** [troubleshooting](docs/troubleshooting.md), [privacy policy](docs/legal/privacy.md), [terms](docs/legal/terms.md).
- **Automation:** [social media pipeline](docs/automation/social-pipeline.md).
- **Contributing:** [architecture](docs/contributing/architecture.md), [content sync](docs/contributing/content-sync.md), [adding a skill or prompt](docs/contributing/adding-a-skill-or-prompt.md), [upstream ports](docs/contributing/upstream-ports.md), [releasing](docs/contributing/releasing.md), [evals](docs/contributing/README.md#evals).

## Community

- **Gallery:** browse every bundled example and design system in the [online gallery](https://gallery.feimacode.com/), with prompts to remix one or add a design system to Claude Design. It shows designs from the community too. Made something good? [Submit it](docs/guides/create-for-the-gallery.md#submit-a-design).
- **Questions and show-and-tell:** [GitHub Discussions](https://github.com/feimacode/open-design-agent-kit/discussions).
- **Bugs and requests:** [open an issue](https://github.com/feimacode/open-design-agent-kit/issues/new/choose).
- **Roadmap:** what's shipped, in progress and next, grouped by northstar area, in [docs/ROADMAP.md](docs/ROADMAP.md).
- **Contributing:** start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [`good first issue`](https://github.com/feimacode/open-design-agent-kit/labels/good%20first%20issue) label.

**Made by the community.** The newest people to share designs in the gallery:

<!-- community-creators:start -->
<a href="https://gallery.feimacode.com/creators/haitsoumen007/" title="Soumen Hait"><img src="https://avatars.githubusercontent.com/u/328813904?s=96&v=4" width="48" height="48" alt="Soumen Hait"></a> <a href="https://gallery.feimacode.com/creators/phantom6paradise7/" title="Phantom6Paradise7"><img src="https://avatars.githubusercontent.com/u/246823359?s=96&v=4" width="48" height="48" alt="Phantom6Paradise7"></a> <a href="https://gallery.feimacode.com/creators/ivenxu/" title="Iven Xu"><img src="https://avatars.githubusercontent.com/u/248655?s=96&v=4" width="48" height="48" alt="Iven Xu"></a>

3 people have shared designs in the [gallery](https://gallery.feimacode.com/). See [every creator](https://gallery.feimacode.com/creators/).
<!-- community-creators:end -->

## Provenance

A film's `MOTION.md` follows the Motion.md format of [OpenMotion](https://github.com/nexu-io/openmotion) (Apache-2.0, `docs/motion-md.md` at ce1962a). HyperFrames compositions and project ZIPs follow [HyperFrames](https://github.com/heygen-com/hyperframes) 0.10.70 (Apache-2.0); no HyperFrames code is bundled. Some code is adapted from open-design (Apache-2.0): the artifact manifest logic, parts of the preview editor, and deck export. See [Upstream ports](docs/contributing/upstream-ports.md), and [`packages/core/src/vendored/SOURCE.md`](packages/core/src/vendored/SOURCE.md) for the exact record.

## License

MIT — see [LICENSE](LICENSE). Skill/design-system/craft/example content is vendored from [open-design](https://github.com/nexu-io/open-design), licensed Apache-2.0; see [Provenance](#provenance) above for which files that applies to. The licence texts of open-design and the other projects the content comes from are in [`packages/content/assets/open-design/notices/`](packages/content/assets/open-design/notices/).
