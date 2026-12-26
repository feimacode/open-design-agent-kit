# Feima Design documentation

Feima Design brings [Open Design](https://github.com/nexu-io/open-design)'s design skills, brand design systems and remixable examples into the agent you already use: GitHub Copilot Chat in VS Code, Claude Code, Claude Desktop, Codex, ChatGPT, or any MCP-capable agent. Your agent's own model writes the design as plain files, checks how it renders, and exports it.

## Key concepts

- **Skills:** recipes for a kind of design (a deck, a dashboard, a social card). The agent picks one, or you name it. See [Generate a design](guides/generate-a-design.md).
- **Design systems:** a brand's visual language (colors, type, spacing, components). One is **active per workspace**, and every new design follows it until you switch. See [Design systems](guides/design-systems.md), especially [Specify and switch](guides/design-systems.md#specify-and-switch).
- **Artifacts:** the designs themselves: plain files in your repo, each with a small manifest. See [Artifact manifest](reference/artifact-manifest.md).
- **Checks:** before the agent calls a design done, it renders it in a real browser, fixes what the checks find (clipped text, contrast, focus states, a generic "AI" look), and gets a second opinion from a critic that hasn't seen the conversation. See [Generate a design](guides/generate-a-design.md#second-opinion).

## Start here

Pick the place you work ([all getting-started pages](getting-started/README.md)):

- [VS Code (GitHub Copilot Chat)](getting-started/vscode.md)
- [Claude Code](getting-started/claude-code.md)
- [Claude Desktop](getting-started/claude-desktop.md): the Code tab, Chat with a folder, the desktop extension and Chat without a folder
- [ChatGPT desktop](getting-started/chatgpt-desktop.md): the Work and Codex tabs, through a desktop plugin
- [Claude and ChatGPT on the web](getting-started/claude-and-chatgpt-web.md): the hosted connector, with nothing to install
- [Codex CLI](getting-started/codex.md)
- [Command line and scripts](getting-started/cli.md): `init`, and exporting or rendering without an agent

## Guides

Task-by-task, for every host ([how the guides are laid out](guides/README.md)):

- [Generate a design](guides/generate-a-design.md): skills, briefs, collections of screens
- [Explore design directions](guides/explore-directions.md): 2–4 different sketches side by side, then build out the one you pick
- [Show your designs](guides/showcase-your-designs.md): one page with up to six designs live, for a team review, a demo or a client pitch
- [Interaction moments](guides/interaction-moments.md): the 2 or 3 things to try on a design, checked, recorded as clips and played in a showcase
- [Turn a document into a deck](guides/deck-from-a-document.md): reports, spreadsheets, PDFs or repo files to slides, storyline first, numbers checked
- [Rebuild a design from a file](guides/import-a-design-file.md): a PDF, PowerPoint, SVG or picture (or a Canva download) back as an editable design
- [Diagrams of your code](guides/diagrams.md): architecture and dependency diagrams drawn from the repo, laid out automatically
- [3D objects and product shots](guides/3d-objects.md): a lit three.js scene, exported as a still, a transparent cut-out or a turntable video
- [3D scenes](guides/3d-scenes.md): a small world (a room, a courtyard, a diorama) planned first, lit by a real sky, with free CC0 textures and models, as stills or a flythrough video
- [Engineering documents](guides/engineering-docs.md): RFCs, ADRs, postmortems, PR explainers and changelog pages grounded in git, and a folder of Markdown docs as designed pages
- [Libraries](guides/libraries.md): where your designs are kept, their versions, bringing older designs in, and keeping a library in GitHub
- [Design systems](guides/design-systems.md): the active design system, and how to specify, switch, invent or import one
- [Remix and the gallery](guides/remix-and-gallery.md): start from a real example instead of a blank page
- [Community designs](guides/community-designs.md): the awesome-open-design catalog, and contributing your own (VS Code)
- [Create for the gallery](guides/create-for-the-gallery.md): what makes a gallery design, which pictures are fine, and what sharing means
- [Preview, comment and edit](guides/preview-comments-edit.md) (VS Code)
- [Browser preview and comments](guides/browser-preview.md) (Claude Code, Codex, Cursor)
- [Inline preview in Claude Desktop Chat](guides/inline-preview.md)
- [Figma](guides/figma.md): frame to code, and artifact to Figma layers
- [Prompts to try](guides/prompts-to-try.md)
- [Promote to app code](guides/promote-to-app-code.md): turn a prototype into real components
- [Works with Impeccable](guides/impeccable.md): Feima Design for the design, Impeccable for polishing the app code, sharing `PRODUCT.md` and `DESIGN.md`
- [Build a component set](guides/component-library.md): reusable MUI (Material 3) or shadcn/ui components and a theme from a design
- [Social media posts](guides/social-posts.md): X, Instagram, LinkedIn, Xiaohongshu, Stories, YouTube thumbnails
- [HTML email](guides/html-email.md): newsletters and launch emails that render in real inboxes, ready to paste into your email tool
- [Paste into WeChat, Notion and newsletters](guides/paste-html.md): HTML that keeps its look when pasted into another editor
- [Posters and print](guides/posters.md): print-ready PDFs with bleed, preflight checks, real QR codes, other sizes, one per spreadsheet row, and cards for a print house
- [Sell what you make](guides/sell-what-you-make.md): product images, parcel cards and game card sets from your list and photos, and into your shop
- [Photo albums](guides/photo-albums.md): a printed photo book from your own photos, wherever they are, laid out from tested layouts, checked for print and changed through its plan
- [SVG files, logos and icons](guides/svg-logos-icons.md): export clean SVG for the web, Office, Figma, Canva and print; logo packs and icon sets as SVG designs, checked at 16 px
- [Restaurant menus](guides/restaurant-menus.md): a printed menu, a phone menu behind a QR code and a screen menu board from one menu file, kept in step
- [Run a campaign](guides/campaigns.md): one master design in every channel size and language, with a campaign sheet
- [YouTube videos](guides/youtube-video.md): HyperFrames compositions rendered to MP4
- [Export images](guides/export-images.md): PNG and JPEG, sizes, cards, file-size budgets
- [Export decks and PDFs](guides/export-decks.md): PowerPoint, deck PDF, page PDF
- [Export animations](guides/export-animations.md): MP4, WebM and GIF, frame-exact
- [Share and publish](guides/share-and-publish.md): one HTML file, a temporary link, or your own Netlify, Vercel, Cloudflare or GitHub Pages
- [Recurring design jobs](guides/recurring-jobs.md): rebuild a design every day, week or month on a schedule, in the cloud or on your computer, without duplicates
- [Connect other services](guides/integrations.md): let the agent use Canva, Figma, Notion, Google Drive, Slack or a posting service directly, with your consent

## Reference

[About the reference pages](reference/README.md):

- [Tools](reference/tools.md): every tool, its arguments and results
- [Prompts and commands](reference/prompts-and-commands.md): slash commands, skills, MCP prompts, VS Code commands
- [CLI](reference/cli.md): `init`, `export`, `check`, `render-video`
- [Settings and environment variables](reference/settings-and-env.md)
- [Artifact manifest](reference/artifact-manifest.md): `.artifact.json` and the `exports/` folder
- [Hosted server](reference/remote-server.md): the gateway behind the directory listings

## Help

- [Troubleshooting](troubleshooting.md)
- [Privacy policy](legal/privacy.md) and [terms of service](legal/terms.md)
- [Directory listings kit](listing/directory-listings.md): what the Claude and ChatGPT directory submissions ask for

## Automation

- [Social media pipeline](automation/social-pipeline.md): scripted X images and YouTube videos, CI setup

## Contributing

- [Roadmap](ROADMAP.md): northstar areas, and what's shipped, in progress, next, later and parked in each
- [Contributing](contributing/README.md): architecture, content sync, adding skills and prompts, upstream ports, releasing
- [Screenshots](screenshots/README.md): how the README images were made, and photo credits
- [3D test cases](test-cases/3d/README.md): manual quality benchmarks for 3D designs, adapted from the Gemini 4 Argon showcase
