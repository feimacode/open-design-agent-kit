# Gallery

A static site of the bundled design systems and remixable examples, built by `scripts/build-gallery.ts` and deployed to GitHub Pages by the **Gallery** workflow.

The home page is the grid of designs, and everything else hangs off it:

- **Home page** (`/`): a search box, a row of types and every example, whole at its own shape. The first 48 show until **Show all**. A row of design systems (the ones in `pilot.json`) follows.
- **Hubs**: `examples/` is the same grid with everything shown, at the address the kit and older links use. `design-systems/` is a grid of covers with a search box, tag filters and compare.
- **Pages** (`<hub>/<id>/`): title and actions in one bar, the item across the full width, then its summary, brief and files, and more like it. An example made of cards or printed sides shows each as a picture (`pages/<n>.webp`), slides and films are live and scaled whole, and a web page fills the frame. Without a browser at build time every example shows live instead.

**Types and order** are in `scripts/galleryDesigns.ts`. A type comes from the folder name first, then the category; a name that fits nothing is a document. The order is: designs the panel scored 5 and featured ones, then the other gallery-grade ones, then the rest, with the types taking turns in each step.

**Names.** A design goes by its `SKILL.md` name, or its name in `packages/content/local/example-titles.json` when upstream gave it none.

**Labels.** Each card, and the line over the title on a design's page, says what the design is: Font, Logo, Flyer, Business card. `designLabel` reads it from the folder name within the design's type and falls back to the type's own word (Poster, Website). Searching for a label finds its designs.

**Pictures of 3D designs.** A page that draws with WebGL is pictured in a browser with software WebGL, after its scene says it's ready (`window.odScene.ready`). The build log says `Check the picture of …` when a scene fails to load or comes out as one flat colour.

A design system has three views: **Feima Design**, the kit's own Visualize page; **Showcase**, a sample product page in its tokens (`#showcase`); and **Claude Design**, its cover, tokens by family and README from the Claude-format files (`#claude`). Its **Use this design system** and **Add to Claude Design** panels hand the next step to the visitor's agent: a prompt for the Feima Design kit ("Use the Feima Design design system …"), with **Open in Claude** and **Open in ChatGPT** links that start a new chat with it (`claude.ai/new?q=`, `chatgpt.com/?q=`; Feima Design must be on in that chat), and one for Claude Design with **Open in Claude**. An example's page offers the kit's remix prompt in its **Remix this design** panel, and the example's brief under the design, each with both links.

The designs follow `packages/content/local/example-tiers.json`: featured examples lead with the panel's best, with a **Featured** label, and hidden ones get no card or page. Under the grid of `examples/`, "N examples are hidden from this list" opens the hidden ones with each one's reason and id, since they still remix by id. `gallery.json` marks featured examples with `"featured": true`.

A hub's filter lives in its hash, so a link can open it filtered: `examples/#tag=poster`, `design-systems/#q=warm`, or both (`#tag=poster&q=cafe`). The home page and `examples/` also take `#type=poster`, with the types in `scripts/galleryDesigns.ts`.

**Compare** (`design-systems/compare/#ids=a,b,c`): two to four design systems side by side on their Showcase pages, with a switch to their Visualize pages (`&view=visualize`). Unknown ids are dropped with a note and more than four are cut. It's one static page for every combination: each column frames the system's own `showcase.html` or `preview.html`. On the design-systems hub, **Compare** turns on pick mode (tick up to four, then **Open compare**), and each system's page has **Compare with…**, which opens the hub with that system picked (`#pick=<id>`). `compare` is reserved: the build fails if a bundled design system takes that id.

**Creators** (`creators/`, `creators/<slug>/`, `creators/<slug>/<collection>/`): the people behind the community designs. Their details come from `community/creators/<number>.json`, then, with `--profiles`, from their public GitHub profile (`scripts/galleryCreators.ts`); if GitHub doesn't answer, the build takes them from the published `creators/profiles.json`. `creators/<slug>/profile.json` is the page as data. The link preview is drawn at build time and the post and story pictures in the visitor's browser, by one function (`scripts/galleryShare.ts`), so they take no room on the site. The build log ends with the site's size and warns at 700 MB, since GitHub Pages stops at 1 GB.

**`gallery.json`** at the site root lists every item for agents: id, title, summary, tags, page and thumbnail URLs, file links, and the same prompts the spokes show, plus each hub's URL and tags. An example with an artifact page carries `artifact: { url, bytes, routes }`, where routes are `claude-chat` (Open in Claude, pages up to 60 KB with nothing base64-inlined), `claude-code` and `download`.

**Artifact pages.** Each example whose standalone page fits a Claude artifact (16 MB at most, loading only from the artifact viewer's allowed hosts, per `artifactPreflight` in core) gets `examples/<slug>/artifact.html` and a **Put it in Claude** section. The build log lists the examples left out and why. Its links are absolute: the workflow passes the Pages address (`--base-url`), and a build without it uses the address in `packages/content/local/gallery-site.json`.

No page acts for the visitor. Claude has no API for adding a design system, and a web page can't reach the kit's MCP server, so every button copies a prompt, opens a new chat, or links to files.

## Build it

```bash
npx tsx scripts/build-gallery.ts                # the pilot in gallery/pilot.json, into dist/gallery/
npx tsx scripts/build-gallery.ts --all          # every bundled design system and example
npx tsx scripts/build-gallery.ts --no-thumbs    # skip thumbnails (no browser needed)
npx tsx scripts/build-gallery.ts --profiles     # read creators' details from GitHub (the workflow does)
```

Thumbnails need Chrome, Edge or Chromium, found the same way as for exports (`OPEN_DESIGN_BROWSER_PATH` overrides it). Design systems use their Claude Design cover with the system's tokens; examples use their first card or side, their first slide, or the top of the page at 1280 px wide. Without a browser, cards show the system's colors instead.

**Sharing.** Every design, creator and collection page holds what it shares as JSON (`scripts/galleryShare.ts`), and `share.js` (`scripts/gallery/share.js`) makes the dialog, the pictures, the zip and the PDF from it in the visitor's browser. The table at the top of that file has each app's address, picture sizes and limits: change them there when an app does. `scripts/gallery/icons.json` holds the apps' icons, from [Simple Icons](https://github.com/simple-icons/simple-icons) 13 (CC0).

**Badges** (`badges/`): the badges on a creator's page (First design, 10 designs, Featured, Remixed) are worked out from the listed community designs at each build, in `scripts/galleryBadges.ts`. The pictures are `scripts/gallery/badges/<id>.svg` for the gallery and `<id>-label.svg`, with the badge's name, for GitHub profiles. Those addresses are on people's profiles, so never rename or remove one. Letters in them are outlines, because a picture on GitHub can't load a font.

**Slide view** (`<design>/view/`, `creators/<slug>/view/`, `creators/<slug>/<collection>/view/`, from `scripts/galleryView.ts`): the design alone, one slide at a time, with `#<n>` in the address. It shows `pages/<n>.webp`, which decks have too (up to 40 slides); a design without pages is live there and has one large picture, `picture.webp`, for sharing. The build log says `Check the slides of …` when a slide comes out blank.

**Link previews.** Every page has a canonical address and `og:` tags. The build makes a 1200×630 JPEG (150 KB at most) for each item under `<hub>/og/`: the top of an example's page (a tall design is shown whole on a blur of itself), a film's poster frame, or a design system's cover above its colors. The hubs and the home page get a mosaic of the first nine. Without a browser the pictures are left out.

**First version.** Each spoke says which stable release first has the item, looked up in the git tags (`since` in `gallery.json`, `null` when it's unreleased). An unreleased item's source links go to `dev`, because `main` doesn't have it yet. A clone without tags leaves the line out: run `git fetch --tags`.

**Reports.** **Report this design** on a spoke opens the `gallery-report.yml` issue form with the page's address filled in.

## The switch: public or not

`packages/content/local/gallery-site.json` holds the site's address (`url`) and `live`, the one switch for public. It is `false` until the maintainer decides.

| | `live: false` | `live: true` |
|---|---|---|
| Deploys | By hand only | Also after a merge into `dev` that changes the gallery |
| Builds | The pilot, or everything with `all` | Always everything |
| Search engines | Every page the gallery writes has `noindex` | Hubs and spokes are open, with a `sitemap.xml` |
| Links in the kit | None | [See below](#linking-it-from-the-kit) |

A live build fails when the address it's built for isn't `url`, so a new domain has to be set in both places. Pages shown inside a frame (`preview.html`, `showcase.html` and so on) always have `noindex`, so a search result opens the item's own page. `artifact.html` and the download files never have it, because people copy them as they are.

`--index` builds as if live, to check locally. The workflow never uses it.

## Linking it from the kit

While `live` is `false`, nothing in the kit links the gallery. With `live: true`:

- `show_feima_design_examples`, `show_feima_design_design_systems`, `list_feima_design_skills` and `list_feima_design_design_systems` return `gallery.url` (the hub, filtered with `#q=` when the call had a query), in every host; the inline views show **See them all in the gallery**.
- `recommend_feima_design_design_systems` returns `galleryUrl` on each bundled system and one `compareUrl` for them; `show_feima_design_design_systems` with `ids` returns `compareUrl` too, and its inline view shows **Compare in the gallery**.
- `register_feima_design_artifact` returns `designSystem.galleryUrl` for a bundled design system.
- The overview skill tells the agent to link the gallery on browsing requests and to name the design system with its page when a design is ready, once each per conversation.
- This build always builds every design system and example, whatever `--all` says, so every link has a page.

The kit gets the switch with its next release, because the file ships in the content package.

## Deploy it

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. In **Settings → Environments → github-pages**, allow the `dev` branch to deploy. Without it the deploy job fails with "Branch "dev" is not allowed to deploy".
3. Run the **Gallery** workflow from the Actions tab, on `dev`. Leave **all** off for the pilot.

Anyone with the address can open a deployed site, live or not. `live: false` only keeps it out of search results and out of the kit.

## The pilot

`pilot.json` lists 10 genre design systems (no brand names) and 10 examples across posters, pages, a résumé, an email and decks. Edit it to change what the pilot shows.
