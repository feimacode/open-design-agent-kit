<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/hero/hero-still.jpg">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/hero/hero.gif" alt="Feima Design: pro-grade design, in the coding agent you already use. Four requests are typed one after another, and each becomes a finished design: a poster, a website, a trip planner app and a lesson slide." width="100%">
</picture>

# Feima Design

**Pro-grade UI design, built right into GitHub Copilot Chat.**

Ask Copilot for a pitch deck, a landing page, a dashboard, or a mobile prototype, and get something that looks designed, not generated. Feima Design gives Copilot [Open Design](https://github.com/nexu-io/open-design)'s library: 310+ design skills and templates, 190+ brand design systems, 300+ remixable examples, and the craft rules that keep output from looking like AI slop. Copilot's own model then builds the result as real files in your workspace.

**No desktop app. No daemon. No MCP server. No API keys, no model settings, no extra account.** Install it and ask.

<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/vscode/gallery-grid.png" alt="Feima Design Gallery Grid inside VS Code — searchable card grid of remixable examples with live thumbnails" width="100%"/>

## Built into Copilot, not bolted on

Most design tools for AI make you leave your editor: another app to install, a background service to keep running, another model provider to configure and pay for. This extension goes the other way. Everything plugs into what VS Code and Copilot already have:

- **Native Copilot tools.** The library ships as VS Code `languageModelTools`, chat instructions, and `/` slash commands. Copilot's agent mode finds and calls them on its own, so you don't need to learn anything new. Just describe what you want.
- **Your model, your subscription.** Generation uses whichever model you already picked in Copilot Chat. There's no second provider, API key, or bill.
- **Nothing running in the background.** No daemon, no local server, no ports, no MCP config. The extension is data plus instructions; Copilot does the work with its own file-editing tools.
- **Zero setup.** Nothing to configure before your first prompt. The one piece of state that matters, your active design system, is remembered per workspace once you pick it.
- **Real files, in your repo.** Artifacts are plain HTML on disk, with a small JSON manifest beside them. Diff them, review them, commit them, open them in a browser. There's no project database to export from.
- **Stays in your flow.** Preview, comment, edit, and promote to production code without leaving the editor or the chat you're already in.

## See what it builds

Flagship examples from the library, rendered as they ship (click one to open it in the [online gallery](https://gallery.feimacode.com/)), then four more design types: photo books, boards, restaurant menus and logos.

<table>
<tr>
<td colspan="2" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/posters.jpg" alt="Three posters: a turquoise ocean pool reopening with a swimmer between lane ropes, a red theatre poster whose title forms a lighthouse, and a blue winter sale with stacked knitwear" width="100%"/></a><br/>
<sub><b>"A poster for our ocean pool reopening, seen from above." "A two-hander set in a lighthouse." "Our winter clearance, loud and colourful."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-site-lodge/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/lodge-website.jpg" alt="Website for six cabins: a lit timber cabin under a starry sky, with a night picker below" width="100%"/></a><br/>
<sub><b>"A website for our six cabins under the stars, with a night picker."</b></sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-app-trip-planner/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/trip-planner-app.jpg" alt="Trip planner app on three phones: dated stops, a hand-drawn route map and a shared-costs receipt" width="100%"/></a><br/>
<sub><b>"A trip planner for three friends: days, a map and who owes whom."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-dashboard-home-budget/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/budget-dashboard.jpg" alt="Household budget dashboard with a spending wheel, upcoming bills and a savings goal" width="100%"/></a><br/>
<sub><b>"A household budget that shows what is left to spend."</b></sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-deck-lesson-water/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/lesson-deck.jpg" alt="Four slides from a water cycle lesson: cover, diagram, full-photo slide and experiment steps" width="100%"/></a><br/>
<sub><b>"A Year 5 lesson on the water cycle, with a diagram and an activity."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/photo-book.jpg" alt="A photo book open on a spread of sunflower photos in the preview" width="100%"/><br/>
<sub><b>"A photo book of our spring garden, a chapter per flower."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/board.png" alt="A board with sections of sticky notes, votes and three rough screens joined by arrows" width="100%"/><br/>
<sub><b>"Brainstorm onboarding ideas on a board, then sketch the flow."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/menu.png" alt="A restaurant menu in print, on a phone and on a menu board, from one menu file" width="100%"/><br/>
<sub><b>"Our menu for print, a QR code menu and the screen by the counter."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/logo-pack.png" alt="A logo usage sheet with primary, stacked, mark, one-colour, reversed and favicon versions" width="100%"/><br/>
<sub><b>"A logo for Luma, a lighting studio, with the whole pack as SVG."</b></sub>
</td>
</tr>
</table>

## What you get

- **A 314-entry skill catalog.** 200 skills and 114 design templates covering prototypes, decks, dashboards, images, video, and more. Browse with `#od-skills` or just ask; Copilot's agent mode calls `list_feima_design_skills` on its own.
- **198 brand design systems.** Use `#od-design-systems`, or **Feima Design: Browse Design Systems** in the Command Palette or status bar (fuzzy-searchable, grouped into ~22 categories). Picking one makes it the workspace's active design system, and `prepare_feima_design_brief` applies its tokens automatically from then on. Say "use Starbucks" once per session, not on every request.
- **300+ remixable examples,** browsable as a searchable card grid with live thumbnails (above) via **Feima Design: Open Gallery** (the same gallery page as ChatGPT's sidebar), or from the Feima Design activity-bar icon. Picking one copies it into your workspace and tells the model to modify it instead of starting from scratch.
- **Community designs.** Designs people share appear next to the built-in gallery with their creator's name, and you can turn them off. When you're proud of something you built, `#od-share-to-community` packs it, checks it and opens a pull request to share it in the gallery. It always checks with you before publishing.
- **27 one-click slash commands** for the most-curated entries: `/od-deck-guizang-ppt`, `/od-prototype-data-report`, `/od-deck-deck-swiss-international` and more. There's also `/feima-design-new` (pick what to make: a wireframe, a poster, a diagram…), `/feima-design-generate` and `/feima-design-list-skills` as general entry points, workflow commands such as `/feima-design-social-post`, `/feima-design-poster`, `/feima-design-campaign` and `/feima-design-explore`, and `/feima-design-custom-design-system` for inventing a design system. [All prompts and commands](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/prompts-and-commands.md).
- **Explore before you commit.** `/feima-design-explore` builds 2–4 genuinely different directions (or style tiles) side by side, with a comparison page and contact sheet; pick one and it becomes the full design. [Guide](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/explore-directions.md).
- **Decks from your documents.** Point Copilot at a report, spreadsheet, PDF, PowerPoint or Word file and `/feima-design-deck-from-source` reads it, agrees a storyline with you first, then builds the deck with the numbers checked against the source. [Guide](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/deck-from-a-document.md).
- **Multi-screen collections.** Generate a whole flow (onboarding, checkout, a set of app screens) as one collection. The **Collections** view lists each collection's screens, and the preview has next/previous navigation between them.
- **Figma, Canva and more.** Paste a Figma frame link and `#od-pull-figma-frame` rebuilds it as code. Going the other way, `#od-push-to-figma` pushes a design into Figma as editable layers through your Figma connection (or use the bundled import plugin), and `#od-publish-to-canva` gets it into Canva. The **Integrations** view shows which services (Canva, Figma, Notion, Google Drive, Slack, posting schedulers) your agent is connected to and how to connect the rest, always with your consent.
- **A live artifact preview** that opens automatically for generated HTML, with three modes:

  **Comment**: hover to highlight, then click an element to pin a note. The toolbar's **Send** button hands the notes you select to Copilot as a scoped edit request. Comments are saved as a plain, git-trackable `<entry>.html.comments.json` sidecar.

  <img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/vscode/comment-mode.png" alt="Feima Design Artifact Preview in Comment mode — a pinned note on the trend chart, and an in-progress comment on the '1,842' KPI with alignment guides" width="100%"/>

  **Edit** (HTML only): click an element to open a panel. Its content fields adapt to what you clicked (text, link href, image src and alt, or raw HTML for containers), and a style section covers color, background, opacity, typography, border, and per-side padding and margin. Changes are written straight back to the file through a real `WorkspaceEdit`, so undo and redo work as usual.

  <img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/vscode/edit-mode.png" alt="Feima Design Artifact Preview in Edit mode — WYSIWYG style panel open on the '1,842' KPI value, with typography, border, padding, and margin fields" width="100%"/>

  **View**: just the rendered page.

  The toolbar also has **Tweaks** (live controls for a design's colors, type and spacing, saved as variants or applied to your own design system), a **Shape** picker with preflight **Check** for fluid posters, and **Export** and **Share** menus. If the page throws errors, a banner offers to send them to the agent to fix.
- **Your own design systems** beyond the bundled 198. Invent one from a brief (`create_feima_design_design_system`, optionally seeded from a reference URL), or import an existing one from a file, pasted content, or a GitHub repo with **Feima Design: Import Design System**. Import doesn't use a model, and the original source is always kept.
- **From prototype to production.** When you're happy with an artifact, `port_feima_design_artifact_to_app` (or the "Promote to code" button in the preview toolbar) ports it into your real app as idiomatic production code, modeled on an existing component you point to or one it finds itself. It runs once rather than syncing, and it leaves routing and navigation for you to wire up. To get reusable components instead, `prepare_feima_design_component_library` ("A component set" under the same button) builds a themed MUI (Material 3) or shadcn/ui set with a gallery from one or more designs, after you approve the component list.
- **Social posts, ready to upload.** `/feima-design-social-post` asks where you're posting (X, Instagram, LinkedIn, Xiaohongshu, Stories/Reels, a YouTube thumbnail or video), picks the right size and skill, and exports PNG/JPEG files into the artifact's `exports/` folder with `export_feima_design_artifact` (`#od-export`). Carousels come out as one image per card, and files over the platform's size limit are re-encoded as JPEG. YouTube videos render to MP4 with the HyperFrames CLI.
- **Posters, print and campaigns.** `/feima-design-poster` makes one fluid design that reflows to any size, from A0 to an Instagram story, and exports print-ready PDFs with bleed, real QR codes, and one copy per spreadsheet row (name cards, certificates). `/feima-design-campaign` takes one master design to every channel size and language. Preflight checks catch clipped text, low contrast and low-resolution photos before you export. [Posters](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/posters.md), [campaigns](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/campaigns.md).
- **Boards, photo books, menus and logos.** Brainstorm on a board you and Copilot both edit (`/feima-design-board`), then turn it into screens, a deck or a brief. Make a printed photo book from your own photos (`/feima-design-photo-book`), a restaurant menu in print, on phones behind a QR code and on a screen from one menu file (`/feima-design-menu`), a logo pack and icon set as clean SVG files (`/feima-design-logo`, `/feima-design-icons`), or a display font built from drawn letters (`/feima-design-font`). [Boards](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/boards.md), [photo albums](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/photo-albums.md), [restaurant menus](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/restaurant-menus.md), [logos, icons and SVG](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/svg-logos-icons.md).
- **Present and proof.** **Present** shows any deck one slide at a time, full screen, with notes. The **View** menu shows each design the way it will be seen (a print piece on its sheet with bleed and trim guides, a post in a feed card, an email in an inbox, or a mockup), and `proof_feima_design_print` proofs print pieces before they go to the printer. [Present a deck](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/present-a-deck.md), [posters and print](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/posters.md#proof-before-printing).
- **Bring designs in.** `import_feima_design_file` rebuilds a PDF, PowerPoint, SVG or picture (a Canva download, or a poster an image model made) as a design you can edit, steer and export, and `import_feima_design_claude_artifact` brings in a Claude artifact or Claude Design export. Brand templates turn a design into named slots you fill from values or a spreadsheet. [Rebuild a design from a file](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/import-a-design-file.md), [brand templates](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/brand-templates.md). `review_feima_design_import` then lists every difference from the original (font stand-ins, letter-spacing, alignment, offsets, colours) to snap, fix or accept, and the View menu's Original views put the original beside, through or over the rebuild.
- **Decks to PowerPoint and PDF.** Ask Copilot to "export this deck as PowerPoint" (or PDF) and `export_feima_design_artifact` writes a `.pptx` with one full-bleed image per slide (pixel-perfect, not editable text) or a one-page-per-slide `.pdf`. Ask for slides you can edit and you get an editable `.pptx` instead: text boxes, shapes and pictures, close to the deck. Ordinary pages export to a vector PDF with selectable text.
- **Animations, email and paste-ready HTML.** Export an animated design as a frame-exact MP4, WebM or GIF, a newsletter as inbox-safe email HTML, or any design as HTML that keeps its look when pasted into WeChat, Notion or a newsletter tool.
- **Share a link.** `/feima-design-publish` packages a design as one self-contained HTML file or a static site, and walks Copilot through publishing it to a temporary link or your own Netlify, Vercel, Cloudflare Pages or GitHub Pages. [Guide](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/share-and-publish.md).
- **Diagrams and engineering docs from your repo.** Ask for an architecture or dependency diagram and Copilot reads the code first, then draws what it found, laid out automatically. RFCs, ADRs, postmortems, PR explainers and changelog pages are grounded in git, and `/feima-design-docs` turns a folder of Markdown into designed pages. [Diagrams](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/diagrams.md), [engineering docs](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/engineering-docs.md).
- **Grounded in your codebase.** When the workspace looks like a React, Vue, Next.js, Nuxt, Svelte, Angular, Astro, or Solid project, the instructions have the model look at a few of your real components first, so prototypes look like they belong in your app.

## Requirements

- VS Code 1.104+
- [GitHub Copilot Chat](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat), or any other chat agent that can call VS Code's built-in language model tools. The Gallery, Collections, and preview work without one; generation needs a chat agent.
- For exporting to PNG/JPEG/PDF/PPTX: an installed Chrome, Edge, or Chromium (found automatically; nothing is downloaded). On Linux, install an emoji font (e.g. `fonts-noto-color-emoji`) if your designs use emoji.
- For exporting animations as MP4/WebM/GIF: [FFmpeg](https://ffmpeg.org/) (found automatically, or set `openDesign.export.ffmpegPath`). For rendering YouTube/HyperFrames videos: Node and FFmpeg.

## Install

Search "Feima Design" in the Extensions view, or install from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit). That's the whole setup.

## Quick start

Open Copilot Chat in agent mode and just ask:

> Make me a pitch deck for a Series A fintech startup, editorial style.

Copilot calls `list_feima_design_skills` and `list_feima_design_design_systems` on its own and writes the files. Or be explicit:

- `/od-deck-guizang-ppt A 10-slide pitch deck for...` runs one of the 27 curated one-click commands
- `/feima-design-social-post An X post announcing our v2 launch` designs the post and exports the PNG
- "Use the Starbucks design system, then build me a landing page" sets it active and generates against it
- Click **Remix this** in **Feima Design: Open Gallery** to remix a real example instead of starting blank
- `/feima-design-explore Three directions for our pricing page` sketches options side by side before building one
- "Turn this Figma frame into code: <link>" rebuilds a frame (through your Figma connection, or after **Feima Design: Set Figma Access Token**)
- `#od-artifact` has Copilot look at what's already registered in the workspace

## Learn more

- **First steps:** [Get started in VS Code](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/vscode.md), or open **Welcome → Walkthroughs → Get started with Feima Design**.
- **Guides:** [explore design directions](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/explore-directions.md), [posters and print](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/posters.md), [share and publish](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/share-and-publish.md), [connect other services](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/integrations.md), [social media posts](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/social-posts.md), [export images](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/export-images.md), [export decks and PDFs](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/export-decks.md), [preview, comment and edit](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/preview-comments-edit.md), [Figma](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/figma.md), and more.
- **Reference:** [settings](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/settings-and-env.md#vs-code-settings), [commands and prompts](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/prompts-and-commands.md#vs-code), [tools](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/tools.md).
- **Help:** [troubleshooting](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/troubleshooting.md). The **Feima Design: Open Docs** command opens [the full documentation](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/README.md).

## Not using VS Code?

The same library is built natively into other agents too: a Claude Code plugin, Codex skills, and a standalone [MCP server](https://www.npmjs.com/package/@feimacode/open-design-agent-kit-mcp) for Cursor and any other MCP-capable agent. See [Claude Code](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/claude-code.md), [Codex](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/codex.md) and the [CLI](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/cli.md).

## Content & attribution

Skills, design systems, craft rules, and examples are vendored from the official [open-design](https://github.com/nexu-io/open-design) repo (Apache-2.0), pinned to a tagged release — see [Content sync](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/contributing/content-sync.md) for how the sync works, and [Upstream ports](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/contributing/upstream-ports.md) for what code was adapted.

## License

MIT — see [LICENSE](https://github.com/feimacode/open-design-agent-kit/blob/main/LICENSE).
