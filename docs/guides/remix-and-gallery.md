# Remix and the gallery

Instead of generating from nothing, start from one of 167 real rendered examples (decks, dashboards, landing pages, cards, résumés…) and let the agent adapt it. Remixing copies the example into your workspace and tells the agent to **modify** it, which is faster and keeps the example's craft.

## Remix by asking

> Start from the Swiss International deck example and turn it into our Q3 board update.

The agent finds remixable entries with [`list_feima_design_skills`](../reference/tools.md#list_feima_design_skills) (`remixableOnly: true`) and calls [`remix_feima_design_example`](../reference/tools.md#remix_feima_design_example). The example and its assets are copied to `.open-design/<name>/` and registered, and the agent edits the copy.

> **In Claude Code / Codex:** the overview skill ships `references/remixable-examples.md`, a list of every example grouped by mode, which the agent can read without a tool call. Each example is also an MCP prompt named `od-<mode>-<id>` (in Claude Code, `/mcp__feima-design__od-…`). Selecting one prefills a remix request for you to edit and send.

## Featured and hidden examples

Some examples are **featured**: they meet the gallery bar (no check errors), and every list shows them first, in the online gallery, the inline picker, VS Code's gallery, `list_feima_design_skills` and `remixable-examples.md`. Some are **hidden**, because they're broken, duplicate another example or were replaced by a better one of the same kind. Hidden examples are left out of every list, but `remix_feima_design_example` and `get_feima_design_example_files` still take their ids, so an old link or prompt keeps working. The online gallery lists the hidden ones, each with its reason, under the examples grid.

Which examples are featured or hidden is set in [`packages/content/local/example-tiers.json`](../../packages/content/local/README.md), and each example's check result is in `example-scorecard.json` beside it.

## Menus and photo books remix from their source

A restaurant menu or a photo book is made from a source file (`menu.json`, or `album.json` with its photos), and the HTML is only its render. Remixing one of these examples copies the source (and the menu's spreadsheet, or the book's photos as a new photo set), renders it with the menu or photo book tool and registers it as a real menu or book. The agent then changes it with `edit_feima_design_menu` or `edit_feima_design_photo_book`, never by editing the HTML, so its checks, outputs and edit history all work. The examples:

| Example | What it shows |
|---|---|
| `menu-trattoria-trifold` | An A4 tri-fold, its phone menu and a 1080p menu board, from one `menu.json` |
| `menu-cafe-square` | A one-page café menu made from a Square item library CSV, kept beside it for refreshes |
| `menu-wine-list` | A wine list with glass and bottle prices, and tonight's specials on a table tent from a variant |

The restaurants, dishes and prices are made up. On the online gallery, each one's page also offers its source files.

## Motion examples

Twelve films made with the kit, one per common use: a 9:16 social short with captions, an animated poster loop, a logo sting with a clear background, an animated chart, a product launch, an explainer with a narration slot, a talking-head caption layout, a brand film template, a countdown in three sizes, a slide build, a set of app micro-interactions and an email or web hero loop. Their ids start with `motion-`. Each has its `MOTION.md` (the shot list, what stays and what to replace), and remixing one copies it, so the agent keeps the film's timing when it swaps in your brand. Sound, where a film has it, is the kit's own code-made cues; footage slots (the clinician's camera clip, a screen recording) are marked in `MOTION.md` for your own files.

In the online gallery and in VS Code's gallery, the **motion** tag shows only films. A film's card plays its preview, muted, while you point at it or tab to it, and shows a still frame otherwise; with reduced motion turned on, it never plays.

The photo book example, a 24-page travel book of the Cinque Terre from 20 public-domain photos, isn't built in, because its photos would make every install bigger. It is in the [older VS Code catalog](community-designs.md#the-older-vs-code-catalog) as `photo-book-travel`, so it can be remixed from VS Code once a catalog release that has it is synced.

## The online gallery

The [Feima Design gallery](https://gallery.feimacode.com/) opens on the designs themselves, with no install: search them or pick a type, such as Posters or Presentations (a link can carry the filter, such as `#type=poster` or `examples/#tag=poster`). The design systems are under them and in the header. Open one to see it large and download its files. Each page hands the next step to your agent:

- **A design** gives the remix prompt ("Remix the Feima Design example …") under **Remix this design**, and the brief it was made from, each with **Open in Claude** and **Open in ChatGPT**, or paste it into any agent with Feima Design.
- **Put it in Claude** on an example makes it a Claude artifact of your own without Feima Design. In Claude Code or Claude Desktop, copy the prompt: Claude downloads the example's `artifact.html` and publishes it unchanged as a private artifact, pictures and all. A small example with no pictures (under 60 KB) also has **Open in Claude** for a claude.ai chat, where Claude fetches the page and writes it out as an artifact. Or download `artifact.html` and upload it anywhere that takes an HTML file. A few examples that load data or pictures from other sites have no artifact page, because the artifact viewer blocks those sites.
- **A design system** gives a prompt to use it with Feima Design, with **Open in Claude** and **Open in ChatGPT** to start a chat with it (Feima Design must be on in that chat), and one to add it to Claude Design, with **Open in Claude**. See [Use one in Claude Design](design-systems.md#use-one-in-claude-design). Systems you made yourself aren't in the online gallery; the agent exports one for Claude Design with `export_feima_design_design_system`.

Each page also says which Feima Design version first has the design. A design marked **New** comes with the next release, so an installed Feima Design may not find it yet. **Report this design** opens a form for a rights, safety or quality problem. To make designs for the gallery, see [Create for the gallery](create-for-the-gallery.md).

Agents can read the same list as data from `gallery.json` at the site root. How the site is built: [gallery/README.md](../../gallery/README.md).

## Browse the gallery in Claude Desktop Chat

Where the inline preview shows (see [Inline preview](inline-preview.md#pick-an-example)), ask Claude to show you the examples. A gallery of live previews appears in the conversation, filterable by mode; **Remix this** sends your pick to Claude, which remixes it.

## Browse the gallery (VS Code)

Three ways into the same examples (the older **Open Gallery Grid** still runs by its command id, `openDesign.openGalleryGrid`, but is no longer in the palette):

| Where | How | Clicking an example… |
|---|---|---|
| **Feima Design: Open Gallery** (or the home button on the Gallery view's header) | The page ChatGPT's sidebar shows, in an editor tab: ready prompts per kind of design, four typical examples, every example with large previews and mode filters, the design systems and your recent designs | **Remix this** opens a draft in a new chat naming the example (not sent); the expand button shows it larger |
| **Gallery view** (Feima Design activity-bar icon) | Tree grouped by category | prefills Copilot Chat with the example's brief (not sent). Inline icons preview or remix directly |
| **Feima Design: Browse Gallery** | Keyboard quick-pick | remixes it |

## Community designs

Designs people shared in the gallery are listed with the kit's own once the gallery opens, with a **Community** badge and the creator's name, and remix the same way in every app. See [Community designs](community-designs.md) for how they are checked, what is downloaded, how to turn them off and how to share yours.

## What you get

A normal artifact, registered as kind `html`, with `metadata.remixedFrom` naming the example it came from. Remixed decks still [export as decks](export-decks.md#how-decks-are-detected). A remixed menu or photo book is registered by its own tool, as a menu or a book, with the same `metadata.remixedFrom`.

## Credit for remixes

A remix remembers the designs it came from, oldest first, in [`metadata.lineage`](../reference/artifact-manifest.md#metadatalineage). A remix of a remix lists both. The credit stays when you edit, adapt, restore or export the design, and when you import a page the kit exported.

- **Web pages** (`site` and one-file HTML) name every one of those designs in the page's head, with the creator and licence, whether or not the badge is on. The [badge](share-and-publish.md#the-made-with-feima-design-badge), when it's on, names the nearest one.
- **Images, PDFs, slides and videos** aren't changed. When a design came from a community design, the export gives you a line for the caption, such as "Based on Night Market by @ana (CC BY 4.0)".
- **Feima Design's own examples** need no credit from you, so remixing one adds no note and no caption line.

If your design no longer has anything from the original, ask the agent to remove the credit. It never does that on its own.

## Related

[Generate a design](generate-a-design.md) · [Preview, comment and edit](preview-comments-edit.md)
