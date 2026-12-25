# Gallery

A static site of the bundled design systems and remixable examples, built by `scripts/build-gallery.ts` and deployed to GitHub Pages by the **Gallery** workflow.

It is hub and spoke:

- **Hubs** (`design-systems/`, `examples/`): a grid of thumbnails, titles and tags, with a search box and tag filters.
- **Spokes** (`<hub>/<id>/`): the item full size (a design system has three views: **Feima Design**, the kit's own Visualize page; **Showcase**, a sample product page in its tokens (`#showcase`); and **Claude Design**, its cover, tokens by family and README from the Claude-format files; `#claude` links to the second), its files to download, and buttons that hand the next step to the visitor's agent. A design system spoke offers a prompt for the Feima Design kit ("Use the Feima Design design system …"), with **Open in Claude** and **Open in ChatGPT** links that start a new chat with it (`claude.ai/new?q=`, `chatgpt.com/?q=`; Feima Design must be on in that chat), and one for Claude Design with **Open in Claude**. An example spoke offers the kit's remix prompt and the example's brief, each with both links.

The examples hub follows `packages/content/local/example-tiers.json`: featured examples come first, with a **Featured** label, and hidden ones get no card or page. Under the grid, "N examples are hidden from this list" opens the hidden ones with each one's reason and id, since they still remix by id. `gallery.json` marks featured examples with `"featured": true`.

A hub's filter lives in its hash, so a link can open it filtered: `examples/#tag=poster`, `design-systems/#q=warm`, or both (`#tag=poster&q=cafe`).

**Compare** (`design-systems/compare/#ids=a,b,c`): two to four design systems side by side on their Showcase pages, with a switch to their Visualize pages (`&view=visualize`). Unknown ids are dropped with a note and more than four are cut. It's one static page for every combination: each column frames the system's own `showcase.html` or `preview.html`. On the design-systems hub, **Compare** turns on pick mode (tick up to four, then **Open compare**), and each system's page has **Compare with…**, which opens the hub with that system picked (`#pick=<id>`). `compare` is reserved: the build fails if a bundled design system takes that id.

**`gallery.json`** at the site root lists every item for agents: id, title, summary, tags, page and thumbnail URLs, file links, and the same prompts the spokes show, plus each hub's URL and tags. An example with an artifact page carries `artifact: { url, bytes, routes }`, where routes are `claude-chat` (Open in Claude, pages up to 60 KB with nothing base64-inlined), `claude-code` and `download`.

**Artifact pages.** Each example whose standalone page fits a Claude artifact (16 MB at most, loading only from the artifact viewer's allowed hosts, per `artifactPreflight` in core) gets `examples/<slug>/artifact.html` and a **Put it in Claude** section. The build log lists the examples left out and why. Its links are absolute: the workflow passes the Pages address (`--base-url`), and a build without it uses the address in `packages/content/local/gallery-site.json`.

No page acts for the visitor. Claude has no API for adding a design system, and a web page can't reach the kit's MCP server, so every button copies a prompt, opens a new chat, or links to files.

## Build it

```bash
npx tsx scripts/build-gallery.ts                # the pilot in gallery/pilot.json, into dist/gallery/
npx tsx scripts/build-gallery.ts --all          # every bundled design system and example
npx tsx scripts/build-gallery.ts --no-thumbs    # skip thumbnails (no browser needed)
```

Thumbnails need Chrome, Edge or Chromium, found the same way as for exports (`OPEN_DESIGN_BROWSER_PATH` overrides it). Design systems use their Claude Design cover with the system's tokens; examples use the top of the page at 1280×800. Without a browser, cards show the system's colors instead.

Every page carries `noindex` until the site is built with `--index`.

## Linking it from the kit

`packages/content/local/gallery-site.json` holds the site's address and a `live` switch, `false` until the site is public. While it's `false`, nothing in the kit links the gallery. With `live: true`:

- `show_feima_design_examples`, `show_feima_design_design_systems`, `list_feima_design_skills` and `list_feima_design_design_systems` return `gallery.url` (the hub, filtered with `#q=` when the call had a query), in every host; the inline views show **See them all in the gallery**.
- `recommend_feima_design_design_systems` returns `galleryUrl` on each bundled system and one `compareUrl` for them; `show_feima_design_design_systems` with `ids` returns `compareUrl` too, and its inline view shows **Compare in the gallery**.
- `register_feima_design_artifact` returns `designSystem.galleryUrl` for a bundled design system.
- The overview skill tells the agent to link the gallery on browsing requests and to name the design system with its page when a design is ready, once each per conversation.
- This build always builds every design system and example, whatever `--all` says, so every link has a page.

Turning it on doesn't drop `noindex`; that's still `--index`.

## Deploy it

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. Run the **Gallery** workflow from the Actions tab. Leave **all** and **index** off for the pilot.

The workflow runs by hand only, because the site is public once deployed.

## The pilot

`pilot.json` lists 10 genre design systems (no brand names) and 10 examples across posters, pages, a résumé, an email and decks. Edit it to change what the pilot shows.
