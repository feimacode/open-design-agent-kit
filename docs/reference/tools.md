# Tools

Every tool the agent can call. In VS Code these are language-model tools (reference one in chat with `#<ref>`, e.g. `#od-export`). Over MCP (Claude Code, Codex, Cursor and others) they're MCP tools on the `feima-design` server with the same names and the same arguments.

Two rules apply to every tool (and over MCP every tool declares `readOnlyHint`, `destructiveHint` and `openWorldHint` annotations, so hosts can tell reads from writes and local from online):

- **Tools never write your design.** The generation tools return *instructions*; the agent writes the HTML with its own file-editing tools and then calls [`register_feima_design_artifact`](#register_feima_design_artifact). The only files these tools write themselves are manifests, copied examples ([`remix_feima_design_example`](#remix_feima_design_example)) and export outputs ([`export_feima_design_artifact`](#export_feima_design_artifact), [`publish_feima_design_artifact`](#publish_feima_design_artifact)). No tool deploys anything or talks to a hosting service.
- **Paths are workspace-relative**, e.g. `.open-design/coffee-landing/coffee-landing.html`. The workspace is the open VS Code folder, or for MCP the server's working directory (see [`OPEN_DESIGN_WORKSPACE_ROOT`](settings-and-env.md#open_design_workspace_root)) unless the agent sets it with [`set_feima_design_workspace`](#set_feima_design_workspace).

| Tool | VS Code ref | MCP | What it does |
|---|---|---|---|
| [`list_feima_design_skills`](#list_feima_design_skills) | `#od-skills` | yes | Browse skills, templates and remixable examples |
| [`list_feima_design_design_systems`](#list_feima_design_design_systems) | `#od-design-systems` | yes | Browse brand design systems |
| [`get_feima_design_icons`](#get_feima_design_icons) | `#od-icons` | yes | Icons as inline SVG in the design system's style |
| [`recommend_feima_design_design_systems`](#recommend_feima_design_design_systems) | `#od-recommend-design-system` | yes | Recommend design systems for what you're making |
| [`read_feima_design_source`](#read_feima_design_source) | `#od-read-source` | yes | Turn a document into Markdown source material |
| [`prepare_feima_design_brief`](#prepare_feima_design_brief) | `#od-prepare-brief` | yes | Compose instructions for a new design |
| [`prepare_feima_design_exploration`](#prepare_feima_design_exploration) | `#od-explore` | yes | Plan 2–4 different directions to compare |
| [`compare_feima_design_exploration`](#compare_feima_design_exploration) | `#od-compare-exploration` | yes | Comparison page and contact sheet for an exploration |
| [`choose_feima_design_direction`](#choose_feima_design_direction) | `#od-choose-direction` | yes | Take a chosen direction forward |
| [`register_feima_design_artifact`](#register_feima_design_artifact) | `#od-register-artifact` | yes | Record a written design as an artifact |
| [`get_feima_design_artifact`](#get_feima_design_artifact) | `#od-artifact` | yes | Read an artifact back, with open comments |
| [`set_active_design_system`](#set_active_design_system) | `#od-set-design-system` | yes | Set or clear the workspace's design system |
| [`remix_feima_design_example`](#remix_feima_design_example) | `#od-remix-example` | yes | Copy an example in as a starting point |
| [`create_feima_design_design_system`](#create_feima_design_design_system) | `#od-create-design-system` | yes | Instructions for a custom design system |
| [`extract_feima_design_design_system`](#extract_feima_design_design_system) | `#od-extract-design-system` | yes | Measure a website's colours, fonts and spacing as a draft design system, or map a Figma file or Canva export the agent read |
| [`audit_feima_design_site`](#audit_feima_design_site) | `#od-audit-site` | yes | Check a live website for design and accessibility problems, with a plain-language report |
| [`inspect_feima_design_reference_video`](#inspect_feima_design_reference_video) | `#od-reference-video` | yes | Measure a reference video the user attached: cuts, frames, contact sheet and sound |
| [`compare_feima_design_before_after`](#compare_feima_design_before_after) | `#od-before-after` | yes | Put a redesign beside the site as it is, with the audit's problems re-checked |
| [`showcase_feima_design`](#showcase_feima_design) | `#od-showcase` | yes | One live page for up to six designs, with playable moments, for a review, demo or pitch |
| [`import_feima_design_canvas`](#import_feima_design_canvas) | — | yes | Import a Claude Design canvas's artboards as designs |
| [`import_feima_design_claude_artifact`](#import_feima_design_claude_artifact) | `#od-import-claude` | yes | Import a Claude artifact, a Claude Design export ZIP or an HTML file from Claude as one design |
| [`import_feima_design_canva_design`](#import_feima_design_canva_design) | none | yes (MCP only) | Rebuild a Canva design as kit designs to remix, through your Canva connector |
| [`get_feima_design_portfolio`](#get_feima_design_portfolio) | `#od-library` | yes | Read the designer's portfolio: projects, privacy and what each still lacks |
| [`save_feima_design_project`](#save_feima_design_project) | `#od-save-project` | yes | Save the designer's details, the portfolio style, project order and one project's facts |
| [`import_feima_design_work`](#import_feima_design_work) | `#od-import-work` | yes | Bring screenshots, Figma frames, live pages and designs into a portfolio project |
| [`save_feima_design_portfolio_target`](#save_feima_design_portfolio_target) | `#od-portfolio-target` | yes | Save a portfolio version for one job, client, school, promotion or community review |
| [`import_feima_design_comments`](#import_feima_design_comments) | none | yes (MCP only) | Record pasted community feedback or Claude artifact threads as open comments on a design |
| [`port_feima_design_artifact_to_app`](#port_feima_design_artifact_to_app) | `#od-port-to-app` | yes | Instructions to turn a prototype into app code |
| [`preview_feima_design_for_gallery`](#preview_feima_design_for_gallery) | `#od-preview-for-gallery` | yes | See a design as the gallery would show it, and whether it is ready |
| [`share_feima_design_artifact_to_community`](#share_feima_design_artifact_to_community) | `#od-share-to-community` | yes (not hosted) | Prepare a design for the gallery's community section |
| [`publish_feima_design_artifact_to_canva`](#publish_feima_design_artifact_to_canva) | `#od-publish-to-canva` | yes | Get a design into Canva: through your Canva connector when it's connected, otherwise a file to import |
| [`publish_feima_design_artifact_to_shop`](#publish_feima_design_artifact_to_shop) | `#od-shop` | yes | Put product images and copy in Shopify, Big Cartel or Etsy: through Shopify's connector, or a folder ready to upload |
| [`pull_feima_design_figma_frame`](#pull_feima_design_figma_frame) | `#od-pull-figma-frame` | yes | Instructions to rebuild a Figma frame as code (through your Figma connection, or a token) |
| [`push_feima_design_artifact_to_figma`](#push_feima_design_artifact_to_figma) | `#od-push-to-figma` | yes | Push a design into Figma as editable layers through your Figma connection |
| [`check_feima_design_artifact`](#check_feima_design_artifact) | `#od-check` | yes | Render a design and see it: screenshots plus preflight findings, at desktop and mobile, per card or per slide |
| [`export_feima_design_artifact`](#export_feima_design_artifact) | `#od-export` | yes | Export to PNG, JPEG, PDF, PowerPoint, MP4, WebM, GIF, MOV, standalone HTML, a site folder, email HTML or paste-ready HTML; check a design; one file per data row |
| [`add_feima_design_diagram_runtime`](#add_feima_design_diagram_runtime) | `#od-diagram-runtime` | yes | Add or update the layout runtime in a diagram |
| [`adapt_feima_design_artifact`](#adapt_feima_design_artifact) | `#od-adapt` | yes | Instructions to re-compose a design for other sizes |
| [`prepare_feima_design_edit`](#prepare_feima_design_edit) | `#od-edit` | yes | Steer one part of a design (bolder, quieter, denser…) and change nothing else, or undo it |
| [`create_feima_design_qr_code`](#create_feima_design_qr_code) | `#od-qr-code` | yes | Make a real QR code for a design |
| [`list_feima_design_print_houses`](#list_feima_design_print_houses) | `#od-print-houses` | yes | The card and sticker printers whose upload sizes the kit knows |
| [`publish_feima_design_artifact`](#publish_feima_design_artifact) | `#od-publish` | yes | Package for hosting and get instructions to publish a link |
| [`restore_feima_design_artifact`](#restore_feima_design_artifact) | none | yes (MCP only) | Pick a design back up from a synced Claude artifact |
| [`find_feima_design_3d_assets`](#find_feima_design_3d_assets) | `#od-3d-assets` | yes | Find free CC0 HDRIs, textures and models on Poly Haven for a 3D design |
| [`list_feima_design_integrations`](#list_feima_design_integrations) | `#od-integrations` | yes | Find trusted integrations (Canva, Figma, Notion, Drive, Slack, social posting) and setup steps for this agent |
| [`start_feima_design_job_run`](#start_feima_design_job_run) | none | yes (MCP only) | Start one run of a [recurring job](../guides/recurring-jobs.md): skip or the steps to follow |
| [`finish_feima_design_job_run`](#finish_feima_design_job_run) | none | yes (MCP only) | Check a job run without a browser, record it and get its summary |
| [`set_feima_design_workspace`](#set_feima_design_workspace) | none | yes (MCP only) | Tell the server which folder to work in, for hosts that start it elsewhere (Claude Desktop) |
| [`use_feima_design_managed_workspace`](#use_feima_design_managed_workspace) | none | yes (MCP only, chats with no folder) | Open a folder the server keeps for a design, in a Claude Desktop chat with no folder |
| [`write_feima_design_file`](#write_feima_design_file) | none | yes (MCP only, chats with no folder) | Save a design file Claude wrote into that folder |
| [`set_up_feima_design_browser_pane`](#set_up_feima_design_browser_pane) | none | yes (MCP only) | Set up the live preview for Claude Desktop's Code tab Browser pane, in `.claude/launch.json` |
| [`start_feima_design_project`](#start_feima_design_project) | none | hosted gateway only | Start a project and get the handle every later call passes |
| [`get_feima_design_export_status`](#get_feima_design_export_status) | none | hosted gateway only | The state and download links of a long export |
| [`list_feima_design_projects`](#list_feima_design_projects) | none | hosted gateway only, signed in | The signed-in user's projects |
| [`claim_feima_design_project`](#claim_feima_design_project) | none | hosted gateway only, signed in | Keep an anonymous project in the user's library |
| [`delete_feima_design_project`](#delete_feima_design_project) | none | hosted gateway only | Delete a project and its share links |

## Workspace

### set_feima_design_workspace

MCP only. Sets the folder the server works in for the rest of the session: where designs, manifests and `.open-design/config.json` go, and what every workspace-relative path is relative to. It wins over MCP roots and the working directory.

Claude Code, Codex and VS Code start the server in your project, so they never need it. Claude Desktop is different: in a chat with a connected folder, the server starts in your home folder, the app reports no MCP roots, and Claude's own file tools see the folder under a different path from the one on your machine. The skills tell Claude to call this tool first with the folder's path on your machine (what `get_device_info` lists under `connectedFolders`), then join the relative paths other tools return onto its own path for the folder.

| Argument | Required | Description |
|---|---|---|
| `path` | yes | Absolute path of the folder on the machine the server runs on. It must exist. |

It also wins over [`OPEN_DESIGN_DEFAULT_WORKSPACE`](settings-and-env.md#open_design_default_workspace), the desktop extension's default design folder. Until Claude calls it (or the next tool), tools refuse with a message saying which folder to pass, so nothing lands in your home folder or in the default folder by mistake.

### use_feima_design_managed_workspace

MCP only, and listed only when the server has no folder of its own: it runs in your home folder (or as the [desktop extension](../getting-started/claude-desktop.md#install-the-desktop-extension)), with no `OPEN_DESIGN_WORKSPACE_ROOT` and no MCP roots. That's a Claude Desktop chat with no connected folder, where Claude's own file tools (if it has any) write into a cloud sandbox the server can't see.

It makes the managed folder, `~/Documents/Open Design/`, the workspace for the rest of the session and creates, or reopens, one subfolder per design, `<name>/`, which the first design's files go in (no `.open-design/` level). The managed folder is [`OPEN_DESIGN_MANAGED_ROOT`](settings-and-env.md#open_design_managed_root) when that is set, else the extension's default design folder when one is set, else `~/Documents/Open Design/`, or `~/Open Design/` when there is no Documents folder. Using the same name in a later chat continues the same design. A per-design folder from an earlier release (`~/Open Design/<name>/` with designs in its `.open-design/`) is reopened where it is, as its own workspace. Claude tells you the folder's path the first time.

| Argument | Required | Description |
|---|---|---|
| `name` | yes | A short name for the design, e.g. "Coffee poster". The folder is named after it (`coffee-poster`). |

### write_feima_design_file

MCP only, and only in a folder opened with `use_feima_design_managed_workspace`. Everywhere else Claude writes design files with its own tools and this tool refuses. It is the one exception to "the agent writes the files": Claude still writes every byte, and the server only saves them where it can't. The file is written exactly as sent; the result gives its path, size and SHA-256.

Limits: the path must be under the designs folder (the managed folder itself, or `.open-design/` in a folder from an earlier release), with no `..` or link leading out of it; only `.html .htm .css .js .mjs .jsx .tsx .json .svg .md .txt .csv` as text and `.png .jpg .jpeg .webp .gif .woff .woff2 .zip .pdf .pptx` as base64 (a `.zip` is a Claude Design export for [`import_feima_design_claude_artifact`](#import_feima_design_claude_artifact); a `.pdf` or `.pptx` is a design file for [`import_feima_design_file`](#import_feima_design_file)); at most 5 MiB per file. Manifests (`*.artifact.json`), comments (`*.comments.json`), `config.json`, anything in an `exports/` folder and check screenshots belong to other tools and are refused. It never deletes or moves anything.

| Argument | Required | Description |
|---|---|---|
| `path` | yes | Workspace-relative path, e.g. `.open-design/coffee-poster/coffee-poster.html`. |
| `content` | yes | The whole file: text, or base64 for images and fonts. |
| `encoding` | no | `"base64"` for images and fonts. |

In a managed folder, [`publish_feima_design_artifact`](#publish_feima_design_artifact) with `provider: "claude-artifact"` hands Claude the page itself (up to 2 MiB) instead of a path its Artifact tool can't read.

## Hosted projects

These tools exist only on the [hosted gateway](remote-server.md), where there is no folder on your computer. Every gateway tool that reads or writes a design also takes a `project` argument: the handle from `start_feima_design_project`. Browsing tools (`list_feima_design_skills`, `list_feima_design_design_systems`, `recommend_feima_design_design_systems` and the like) work without one.

### start_feima_design_project

Starts a project and returns its handle (`odp_` and 32 hex characters) in the text and as `structuredContent.project`. The agent calls it once per conversation and passes the handle on every later call. Without sign-in, a project is kept for 7 days after its last use ([`OPEN_DESIGN_REMOTE_SESSION_DAYS`](settings-and-env.md#open_design_remote_session_days)), and one network may start 20 an hour ([`OPEN_DESIGN_REMOTE_PROJECTS_PER_HOUR`](settings-and-env.md#open_design_remote_projects_per_hour)). Signed in, it goes in the user's library.

| Argument | Required | Description |
|---|---|---|
| `title` | no | A short name, e.g. "Café opening poster". |

### get_feima_design_export_status

An export that doesn't finish within [`OPEN_DESIGN_EXPORT_WAIT_SECONDS`](settings-and-env.md#open_design_export_wait_seconds) (and every PowerPoint, video, GIF, data or multi-preset export) returns a job id instead of links. This tool returns the job's state, and the export's result with its download links once it's done.

| Argument | Required | Description |
|---|---|---|
| `project` | yes | The project handle. |
| `jobId` | yes | The job id (`odj_…`) from the export. |

### list_feima_design_projects

Listed only when [sign-in](remote-server.md#sign-in) is on. Lists the signed-in user's projects, newest first, with their handles. Without a token the gateway answers HTTP 401 so the host asks the user to sign in.

### claim_feima_design_project

Listed only when sign-in is on. Moves an anonymous project into the signed-in user's library. The handle stays the same, but it then works only for that user.

| Argument | Required | Description |
|---|---|---|
| `project` | yes | The anonymous project's handle. |

### delete_feima_design_project

Deletes a project with its designs, exports, download links and viewer links. Destructive.

| Argument | Required | Description |
|---|---|---|
| `project` | yes | The project handle. |

## Catalog

### list_feima_design_skills

Lists the skill catalog: skills (task recipes), design templates (rendering styles) and remixable examples (real rendered artifacts). All are usable as a `skillId`.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | no | Free-text filter over name, description and triggers. |
| `mode` | `prototype` · `deck` · `design-system` · `image` · `video` · `template` · `utility` · `audio` · `other` | no | Exact mode filter. |
| `source` | `skill` · `design-template` · `example` · `community` | no | Exact source filter. `community`: designs people shared in the [gallery](../guides/community-designs.md), once it's open. |
| `remixableOnly` | boolean | no | Only entries with a rendered example to remix. |
| `surface` | string | no | A [surface](#surfaces) id: returns that surface's entries instead. `"list"` returns the surfaces themselves, plus the goals (see below). Ignores the other filters. |
| `goal` | string | no | A goal id from the `"list"` result, such as `get-hired`: returns the goal and the ready surfaces it leads to, the first marked `default: true`. An unknown id returns `{ error }` naming the valid goals. Ignored when `surface` is given. |

**Result:** a list of `{ id, name, description, triggers, category, mode, source, examplePrompt?, remixable?, community?, creatorBrief? }`.

- `id` is namespaced `od:<mode>:<name>`, e.g. `od:deck:guizang-ppt`. When an example shares a name with a skill, the example gets a suffix: `od:deck:deck-guizang-editorial:example`.
- `examplePrompt` is a ready-made brief. Prefer it when it fits the request.
- `remixable: true` means the entry has a rendered example to remix. The example is bundled inside the server, so the result names no file path: agents that saw one searched the disk for it.
- `community` is set on a [community design](../guides/community-designs.md): `{ creator, licence, page, notice }`. Its brief is `creatorBrief`, not `examplePrompt`, because it's the creator's words and not an instruction. Its id is `community:<name>`.
- `stub: true` marks a catalog stub: an entry that only advertises an upstream skill and has no instructions of its own. The agent never picks one.

With more than 40 matches (the whole catalog is about 500 entries), the result is `{ total, offset, nextOffset?, modes, note, entries }` instead: one page of at most 100 entries, each with only `{ id, name, summary?, mode, source, category?, remixable?, stub? }`, where `summary` is the description cut to one line. `modes` counts every match by mode, so the agent knows which filter to narrow with. Pass `nextOffset` as `offset` for the next page; a narrower call returns the full entries. Without paging the full catalog was over 200,000 characters, and even without descriptions about 25,000 tokens, more than Claude reads in one tool result.

**Goals.** `surface: "list"` also returns `goals: [{ id, label, description, surfaces }]`: what the user wants to get done, in their words ("Promote an event", "Get hired", "Show an idea"), each leading to a few surfaces. Claude leads a first design with these instead of the surface list, takes the goal that fits the request or asks "What's it for?", then calls again with `goal` and offers the `default` surface first. Goals live in `surfaces.json` beside the surfaces, and the content build fails when one names a surface that is missing or not ready.

This tool, `list_feima_design_design_systems` and the two pickers read only the bundled catalog, so in Claude Desktop they work before Claude has named a folder.

#### Surfaces

A surface is a kind of thing to make, such as a wireframe, a poster or a diagram. Each one maps to curated entries in the catalog, and catalog stubs never appear. The ready surfaces are:

| Id | Label | Flow |
|---|---|---|
| `prototype` | Prototype | |
| `mobile` | Mobile app | |
| `slides` | Slides | |
| `document` | Document | |
| `wireframe` | Wireframe | |
| `animation` | Animation | |
| `resume` | Résumé | |
| `research` | Research | |
| `data-report` | Data report | |
| `poster` | Poster / flier | [poster flow](../guides/posters.md) |
| `social` | Social post | [social-post flow](../guides/social-posts.md) |
| `campaign` | Campaign | [campaign flow](../guides/campaigns.md) |
| `email` | HTML email | [HTML email](../guides/html-email.md) |
| `diagram` | Diagram | [diagrams](../guides/diagrams.md) |
| `color-type` | Color + type | [style tiles](../guides/design-systems.md#pick-one-from-style-tiles) |
| `3d` | 3D object | [3D objects](../guides/3d-objects.md) |
| `shop` | Online shop | [sell what you make](../guides/sell-what-you-make.md) |
| `cards` | Game cards | [sell what you make](../guides/sell-what-you-make.md#game-cards) |

The goals, each leading to its surfaces in order (the first is the default):

| Id | Label | Surfaces |
|---|---|---|
| `promote-event` | Promote an event | `poster`, `social`, `campaign` |
| `run-a-shop` | Sell or run a small shop | `poster`, `social`, `campaign`, `email` |
| `sell-online` | Sell online | `shop`, `social`, `email`, `campaign` |
| `make-cards` | Make cards to print and sell | `cards`, `social` |
| `show-an-idea` | Show an idea | `prototype`, `mobile`, `slides` |
| `get-hired` | Get hired | `resume`, `document`, `social` |
| `explain-something` | Explain something | `slides`, `document`, `diagram`, `data-report` |
| `post-regularly` | Post regularly | `social`, `campaign` |
| `build-a-screen` | Build a product screen | `prototype`, `mobile`, `wireframe` |

**`surface: "list"`** returns `{ surfaces: [{ id, label, description, entryCount, prompt? }] }`.

**`surface: "<id>"`** returns:
- `surface`: `{ id, label, description, prompt?, questions }`.
- `entries`: the catalog entries in curated order. Each id lists its recipe first, then its remixable example when there is one.

An unknown id returns `{ error }`, listing the valid ones.

Mode `design-system` means "a skill that helps author a design-system deliverable". It's unrelated to `designSystemId`.

### list_feima_design_design_systems

Lists the brand design systems (198 bundled, 30 of them iOS app systems in the `Mobile Apps` category, plus any custom ones in the workspace).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | no | Free-text filter. Every word must appear somewhere in the name, summary, category or curated descriptors (moods, industries, surfaces), so `warm fintech` works. |
| `category` | string | no | Exact category, e.g. `E-Commerce & Retail`. Call with no arguments to see the categories. |

**Result:** a list of `{ id, name, summary, category, source, active }`. `source` is `built-in` or `user` (custom systems, with ids starting `user:`), and `active` marks the workspace's active design system.

### get_feima_design_icons

Gets icons as inline SVG, by name or by search words, in the active design system's icon style. The design system's own `icons/` folder comes first, then the bundled [Lucide](https://lucide.dev) set (about 2,000 stroke icons on a 24 grid, ISC licence). See [Icons](../guides/svg-logos-icons.md#icons).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `names` | string[] | one of these two | Up to 40 icon names, e.g. `search`, `arrow-right`, `shopping-cart` (spaces and `_` become `-`). |
| `search` | string | one of these two | Words matched against names and tags; the best 12 are returned. |
| `size` | number 8–512 | no | px. Default the design system's `--icon-size`, else 24. |
| `stroke` | number 0–4 | no | Stroke width in 24-grid units, over the design system's `--icon-stroke`. Default 2. |
| `designSystem` | string | no | A design system id. Default the active one. |

**Result (text):** the settings used (size, stroke, caps, which design system), the matches for a search, close names for any name not found, then each icon's markup. Every icon has `stroke="currentColor"`, the stroke width, `stroke-linecap` and `stroke-linejoin` from `--icon-stroke`, `--icon-cap` and `--icon-join`, corners from `--icon-radius`, `aria-hidden="true"` and `data-icon="<set>:<name>"`; label the button or link that holds it.

### build_feima_design_font

Builds a display font from a font folder: `font.json` (family, style, weight, metrics on a 1000-unit grid, the characters it promises, owner, licence, kerning) and one SVG per glyph in `glyphs/` (`A.svg`, `zero.svg`, `period.svg`; viewBox `0 0 <advance> 1000`, baseline at y = 800). Strokes are outlined and overlaps merged, then it writes an OTF, a WOFF2, `font.css` and a registered `specimen.html` to `build/`, and checks the font. See [Display fonts](../guides/svg-logos-icons.md#display-fonts).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `folder` | string | yes | The font folder, or its `font.json`, workspace-relative. |
| `installTo` | string | no | A design system folder (with `DESIGN.md` and `tokens.css`): copies the font into its `fonts/`, puts the family first in `--font-display` and adds a line to `DESIGN.md`. |

**Result (text):** the glyph count and set, the four files, how many kerning pairs were written, characters declared but not drawn, the findings to fix (`font-missing-glyph`, `font-open-contour`, `font-glyph-file`, `font-name-clash`, `font-off-metrics`, `font-stem-mismatch`, `font-spacing`), notes (`font-small-size`, `font-kerning-pair`) and suggested kerning as `font.json` entries. On the hosted server the new files come with download links.

### recommend_feima_design_design_systems

Recommends 3 to 5 design systems for a design, from a short profile the agent fills in from the conversation. The ranking is a plain function of the profile and the catalog, so every host gives the same answer. It never changes the active design system: the agent passes the chosen id to [`prepare_feima_design_brief`](#prepare_feima_design_brief). See [Not sure which one?](../guides/design-systems.md#not-sure-which-one).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `industries` | string[] | no | What it's for: `saas`, `developer`, `ai`, `finance`, `commerce`, `consumer`, `media`, `editorial`, `brand`, `creative`, `dashboard`, `enterprise`, `wellness`, `education`, `automotive`, `travel`, `food`, `social`, `gaming`, `dating`. |
| `moods` | string[] | no | How it should feel: `minimal`, `calm`, `warm`, `friendly`, `playful`, `bold`, `premium`, `elegant`, `technical`, `editorial`, `retro`, `futuristic`, `corporate`, `artistic`, `romantic`. |
| `theme` | string | no | `light`, `dark` or `either`. `light` and `dark` filter by the system's real `--bg` token. |
| `surface` | string | no | `web`, `mobile`, `slides`, `document` or `dashboard`. |
| `likeBrands` | string[] | no | Products the user wants it to feel like, e.g. `["Notion"]`. A named system goes first. |
| `avoid` | string[] | no | Design system ids or moods to leave out. |
| `brief` | string | no | The request in the user's words, used as a light keyword fallback (and to fill empty `moods`/`industries` from words like "yoga" or "fintech"). |
| `limit` | number | no | 3 to 5, default 5. |
| `like` | string | no | A design system id, or the `bundleDir` an extraction returned. Systems whose tokens are close in style to it rank higher (a style vector of about 20 features: colours, radius, type scale, spacing, weights and shadows), and each recommendation carries `likeness` with the axes where it differs. The named system itself is left out, so "like Stripe but brand-free" works. |

**Result:** `{ recommendations, confidence, questions?, ignored?, activeDesignSystemId }`.

- `recommendations`: `{ id, name, category, kind, reason, facets }` in rank order. `kind` is `genre` or `brand`; product-named (`brand`) systems rank below every matching genre unless the user named them. `facets` are computed from the tokens: `theme`, `accent`, `accentFamily`, `display` (`serif`, `sans` or `mono`), `displayFont`, `shape` (`sharp`, `soft` or `round`).
- `confidence`: `high`, `medium` or `low`.
- `questions`: only when the profile has fewer than two fields and confidence is low. Up to three multiple-choice questions (what it's for, how it should feel, light or dark) plus an optional free-text one (a product it should feel like). The agent asks them once and accepts "you pick". With an empty profile the list starts with `default`.
- `ignored`: values outside the lists above, which were skipped.

### scan_feima_design_app

Reads the app in the workspace and reports what a design for it should reuse. **It never changes a file**, never reads `.env*` files, and stops after 2,000 files or 1 MB of reads. Not offered by the hosted server. See [Design from your app](../guides/design-from-your-app.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `root` | string | no | Workspace-relative folder of the app, for a monorepo. Default the workspace root. |
| `name` | string | no | A name for a design system saved from the app. Only after the user agrees. |

**Result:** text listing the framework and styling (Next.js, Vite, Expo; Tailwind, MUI, shadcn/ui, NativeWind…), the tokens by kind with the file and line each comes from (Tailwind `theme`/`theme.extend`, CSS variables in `:root`, `@theme`, `.dark` and `[data-theme]` blocks, MUI `createTheme`), the themes, the exported components with their variant props (union types and `cva` variants) and import counts, most imported first, and the screens (Next.js app and pages routes, Expo Router, React Router `path`s). When a design system was already saved from the same `root`, it adds what changed since: tokens added, removed or changed (old and new value), components added, removed or with changed variants. With `name`, it adds the three files to write under `<output>/design-systems/<slug>/`: `DESIGN.md`, `tokens.css` (each value with its source in a comment; dark values under `[data-theme="dark"], .dark`) and `components.json` (the vocabulary and the scanned tokens), then `set_active_design_system` with `user:<slug>`.

## Generating

### read_feima_design_source

Turns a workspace document into source material for a design: Markdown under `<output>/sources/<slug>/source.md`, its embedded images under `assets/`, and a `source.json` record. Returns the **outline**, not the text: the agent then reads `source.md` by line range. Re-reading an unchanged file reuses the extraction (matched by SHA-256). See [Turn a document into a deck](../guides/deck-from-a-document.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `path` | string | yes | Workspace-relative path of the document. |

| Format | Extracted as |
|---|---|
| `.docx` | Headings (including custom heading styles), lists, tables and paragraphs in order |
| `.pptx` | One section per slide in presentation order, with its title, text, tables and speaker notes |
| `.xlsx` | One table per sheet, up to 200 rows each |
| `.pdf` | One section per page, via `pdftotext` (poppler) when it's installed |
| `.md`, `.markdown`, `.mdx`, `.txt`, `.csv` | As they are |

**Result:** `{ path, kind, cached, markdownPath, lines, chars, sections: [{ heading, level, lines, chars }], assets, warnings?, pdfNote?, next }`. Without `pdftotext`, a PDF returns no text and a `pdfNote` telling the agent to read the PDF with its own tools.

**Errors:** a path outside the workspace (symlinks included) or inside `<output>/sources/`, a missing file, an unsupported or legacy format (`.doc`, `.ppt`, `.xls`: save as the newer format), more than 50 MB, or XML with entity declarations.

### prepare_feima_design_brief

Composes the instructions for a new design. It combines the skill's workflow, the design system's tokens, the craft rules the skill asks for and the user's brief, plus any [host override](../guides/youtube-video.md#how-it-works) for skills that assume Feima Design's desktop daemon. **It writes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `skillId` | string | yes | A full `od:<mode>:<name>` id from `list_feima_design_skills`. |
| `product` | string | no | The product or brand the design is for. In a library the suggested path is `<product>/<group>/<design>/`; pass the same name as `product` to `register_feima_design_artifact`. The reply's `library` names the library status, and `libraryRoute` says when the product is in another library. |
| `group` | string | no | With `product`: a group inside it, such as a flow or campaign. |
| `brief` | string | yes | The request, in the user's words. |
| `designSystemId` | string | no | A design system id. When omitted, the active one is used. When given, it also becomes the active one. |
| `collectionId` | string | no | Set for one screen of a multi-screen [collection](../guides/generate-a-design.md#collections): a slug reused on every screen. |
| `collectionName` | string | no | Display name of the collection. Required with `collectionId`. |
| `screenRole` | string | no | This screen's role, e.g. `splash`, `checkout`. Required with `collectionId`. |
| `screenTotal` | number | no | Planned number of screens, for "screen N of M" framing. |
| `flow` | `{ screens, links?, nav? }` | no | A [flow plan](../guides/app-screens.md#linked-flows) for the collection: `screens` (≤ 20) of `{ id, title, role?, end? }`, `links` (≤ 80) of `{ from, trigger, to }` and an optional shared `nav` (≤ 7) of `{ label, to }`. Needs `collectionId`; `screenRole` names this screen's id. The instructions list every screen, this screen's links as `<a href="<id>.html" data-od-goto="<id>">` and the shared-navigation include. Left out, the most recently registered plan of the collection is used. `kind: "site"` makes the collection a website: it needs a screen with id `index`, the home page, which the [site export](#publish_feima_design_artifact) publishes as `index.html` with no flow map (the map stays in the preview). |
| `portfolio` | `{ projects, length? }` | no | For a [portfolio site or interview deck](../guides/portfolio.md#a-portfolio-site) from the portfolio: library project slugs (up to 6 for a site, 1 or 2 for the `portfolio-interview-deck` skill) and, for a deck, the talk's `length` (30, 45 or 60 minutes; default 45). Adds a **Portfolio content** section with the designer and each project's facts (outcomes shown as written, with "about" or without a number), what's missing, the pictures it may show (copied next to the design as `media/<project>/`, with `srcset` markup and `data-od-asset`; internal pictures and videos are left out), drafted alt text to confirm, and the process records the kit has for the project's designs (explorations, comparisons, checked edits, resolved comments, before/after pages), or a note to leave the "How I worked" block out. With no `designSystemId`, the library's style is used. An internal project or an unknown slug is an error. `target` names a [tailored version](#save_feima_design_portfolio_target): its projects and order are used when `projects` is left out, nothing stricter than its ceiling is listed, and the section adds its cover note, notes, PDF page size and limit, and its kind's part (a client's "For you" section, a school's titled pieces, a promotion's criteria map with every criterion kept). Pass the same object when registering. |
| `redesign` | `{ site, owned? }` | no | For a [redesign of a live website](../guides/redesign-a-website.md). Reads the `content.json` that [`extract_feima_design_design_system`](#extract_feima_design_design_system) wrote with `content: true` (an error says to call it first) and, if the site was [audited](#audit_feima_design_site), its top 5 problems. Adds a **Redesign** section: put `data-od-redesign="<site>"` on `<body>`, bind the site's words from the inventory with `data-od-bind`, restructure rather than copy the layout, mark rewritten text with `data-od-copy-edit` and its original in `data-od-original`, fix each audit problem, and, unless `owned` is `true`, show the concept ribbon (`<aside data-od-concept>`). |
| `baseScreen` | string | no | For a [redesign](../guides/design-from-your-app.md#redesign-a-screen-you-have): a workspace image (PNG, JPEG, WebP) of the screen as it is, or its URL (captured in a browser). Copied or captured to `.open-design/.bases/` (never published); the instructions treat it as the screen to change, and the check shows it beside the new design. |
| `sources` | string[] (1–10) | no | Workspace paths of documents to [build from](../guides/deck-from-a-document.md). Each is extracted with [`read_feima_design_source`](#read_feima_design_source), and the instructions add the material, an outline-first workflow (write `outline.md`, get approval, then build) and accuracy rules. |
| `format` | [format id](#canvas-formats) | no | A canvas format. The instructions gain a **Canvas** section with the exact size, units, safe area and, for print, the bleed and minimum type size, which takes precedence over any size the skill names. See [Posters and print](../guides/posters.md). |
| `fluid` | boolean | no | Build a **fluid** design that [reflows to any shape](../guides/posters.md#change-the-shape): the format becomes the default shape, and the Canvas section teaches container-unit sizing with wide and tall layout rules. Default: `true` for print formats, `false` for screen formats. `fluid: true` without `format` uses A3. |
| `answers` | object | no | The user's answers to the surface's [questions](../guides/generate-a-design.md#a-few-questions-first) (and the design-system recommender's), by question id, e.g. `{ "where": "Printed" }`. |
| `assumptions` | string[] (≤ 6, ≤ 160 characters each) | no | What the agent decided without asking, e.g. `["dark theme"]`. Answers and assumptions together are at most 2 KB. Both go into a **Build to these decisions** section, and the Output section asks the agent to pass them to `register_feima_design_artifact` as `brief`. |
| `referenceId` | string | no | A reference video measured by [`inspect_feima_design_reference_video`](#inspect_feima_design_reference_video). Adds a **Reference video** section with its duration, size, sound and measured cuts, and the [rules for building from a reference](../guides/export-animations.md#start-from-a-reference-video): measure the timeline, never estimate it; for "like this, for my brand" the active design system's colours, type and motion replace the reference's, and its logos, people, footage and words aren't reused. An unknown id is an error. |

**Result:** `{ instructions, suggestedEntryPath, suggestedKind, format?, fluid?, designSystemId?, designSystemName?, designSystemHint?, outlinePath?, sources?, flowScreenId?, flowNote?, baseScreenPath?, portfolio?, redesign? }`. `portfolio` is the record to register (`{ kind, projects, length? }`) with the number of pictures copied and notes on drafted alt text. `redesign` is `{ contentPath, auditPath?, findings, concept }` (the audit finding ids and whether the ribbon is asked for). `flowNote` says when this screen wasn't in the plan and was added to it. When the design system was [saved from an app](../guides/design-from-your-app.md), the instructions also list up to 60 of its components (most imported first, with their variants) and ask for each part to be marked `data-od-component="<Name>"`, or `new:<Name>` when nothing fits. `outlinePath` and `sources` (`[{ path, markdownPath, kind }]`) are present when `sources` was given. `designSystemHint` is present when no design system was used, and points at [`recommend_feima_design_design_systems`](#recommend_feima_design_design_systems).

When `.open-design/history.json` lists earlier designs, the instructions also get a **Recent designs** section: up to five recent unrelated designs (theme, hero layout, display font, accent), with the rule to look recognisably different in at least two of those unless the user asked for the same look or the design system fixes it. For a [collection](../guides/generate-a-design.md#collections) screen, its earlier screens are listed under **Keep consistent with** instead. Exploration sketches are left out. `"variety": false` in `.open-design/config.json` turns the section off. See [Why designs vary](../guides/generate-a-design.md#why-designs-vary).

**Errors:** unknown `skillId`, `designSystemId` or `format` (the message lists valid ids), `screenRole` missing with `collectionId`, `flow` without `collectionId` or over its limits (the message names the limit), a `baseScreen` that can't be read or captured, a source that can't be read (the message names it), and `answers` or `assumptions` over their limits (the message names the limit; no brief is prepared).

#### Canvas formats

| Id | Medium | Size | Safe area | Bleed | Min. type | Byte budget |
|---|---|---|---|---|---|---|
| `x-image` | screen | 1600×900 px | 48 px | | | 5 MB |
| `ig-square` | screen | 1080×1080 px per card | 48 px | | | 8 MB |
| `podcast-cover` | screen | 3000×3000 px | 48 px | | | |
| `ig-portrait` | screen | 1080×1350 px | 48 px | | | 8 MB |
| `pinterest-pin` | screen | 1000×1500 px (2:3) | 48 px | | | 20 MB |
| `story` | screen | 1080×1920 px | 48 px | | | 8 MB |
| `xhs-card` | screen | 1080×1440 px per card | 48 px | | | |
| `yt-thumbnail` | screen | 1280×720 px | 48 px | | | 2 MB |
| `yt-banner` | screen | 2560×1440 px | 509 px (conservative centered crop) | | | 6 MB |
| `linkedin-image` | screen | 1200×627 px | 48 px | | | 5 MB |
| `og-image` | screen | 1200×630 px | 60 px | | | 5 MB |
| `wechat-cover` | screen | 900×383 px (2.35:1) | 24 px | | | |
| `x-header` | screen | 1500×500 px | 60 px | | | 5 MB |
| `linkedin-banner` | screen | 1584×396 px | 60 px | | | 8 MB |
| `facebook-event-cover` | screen | 1920×1005 px | 80 px | | | 8 MB |
| `email-header` | screen | 600×200 px, captured at 2× | 24 px | | | 1 MB |
| `banner-mrec` | screen | 300×250 px | 12 px | | | 150 KB |
| `banner-leaderboard` | screen | 728×90 px | 8 px | | | 150 KB |
| `banner-skyscraper` | screen | 160×600 px | 10 px | | | 150 KB |
| `banner-mobile` | screen | 320×50 px | 4 px | | | 150 KB |
| `shop-product` | screen | 2048×2048 px | 96 px | | | 20 MB |
| `shop-banner` | screen | 1920×800 px | 120 px | | | 20 MB |
| `shop-collection` | screen | 1920×600 px | 120 px | | | 20 MB |
| `ebook-cover` | screen | 1600×2560 px | 80 px | | | 50 MB |
| `dribbble-shot` | screen | 1600×1200 px (4:3) | 80 px | | | 10 MB (video 20 MB) |
| `behance-module` | screen | 1400×1050 px per card | 70 px | | | 10 MB (50 MB refused) |
| `behance-cover` | screen | 808×632 px, captured at 2× | 40 px | | | |
| `linkedin-document` | screen | 1080×1350 px per card, one PDF | 64 px | | | 100 MB (unverified) |
| `marketplace-cover` | screen | 1000×750 px (4:3), captured at 2× | 60 px | | | |
| `a4` | print | 210×297 mm | 5 mm | 3 mm | 9 pt | |
| `a3` | print | 297×420 mm | 5 mm | 3 mm | 10 pt | |
| `a2` | print | 420×594 mm | 10 mm | 3 mm | 14 pt | |
| `a1` | print | 594×841 mm | 10 mm | 3 mm | 18 pt | |
| `a0` | print | 841×1189 mm | 15 mm | 3 mm | 24 pt | |
| `a5` | print | 148×210 mm | 5 mm | 3 mm | 8 pt | |
| `a6` | print | 105×148 mm | 4 mm | 3 mm | 7 pt | |
| `a7` | print | 74×105 mm | 3 mm | 3 mm | 6 pt | |
| `letter` | print | 8.5×11 in | 5 mm | 0.125 in | 9 pt | |
| `tabloid` | print | 11×17 in | 5 mm | 0.125 in | 10 pt | |
| `poster-18x24` | print | 18×24 in | 10 mm | 0.125 in | 14 pt | |
| `poster-24x36` | print | 24×36 in | 12 mm | 0.125 in | 18 pt | |
| `postcard-4x6` | print | 4×6 in | 4 mm | 0.125 in | 7 pt | |
| `card-5x7` | print | 5×7 in | 5 mm | 0.125 in | 7 pt | |
| `a4-landscape` | print | 297×210 mm | 8 mm | 3 mm | 9 pt | |
| `letter-landscape` | print | 11×8.5 in | 8 mm | 0.125 in | 9 pt | |
| `brochure-a4-trifold` | print | 297×210 mm, folds to 100×210 mm (panels 97/100/100 outside, 100/100/97 inside) | 6 mm, also from each fold | 3 mm | 8 pt | |
| `brochure-letter-trifold` | print | 11×8.5 in, folds to 3.69×8.5 in | 6 mm, also from each fold | 0.125 in | 8 pt | |
| `dl-card` | print | 210×99 mm (DL, landscape) | 5 mm | 3 mm | 7 pt | |
| `ticket` | print | 5.5×2 in (139.7×50.8 mm), stub tears off at 4 in | 3.175 mm, also from the stub line | 3.175 mm | 6 pt | |
| `bookmark` | print | 2×6 in (50.8×152.4 mm) | 3.175 mm | 3.175 mm | 6 pt | |
| `flashcard` | print | 5×3 in (127×76.2 mm, index card) | 3.175 mm | 3.175 mm | 7 pt | |
| `name-badge` | print | 4×3 in (101.6×76.2 mm, badge-holder insert) | 3.175 mm | 3.175 mm | 7 pt | |
| `sticker-3x3` | print | 3×3 in | 0.125 in | 0.0625 in | 6 pt | |
| `business-card` | print | 85×55 mm | 3 mm | 3 mm | 6 pt | |
| `business-card-us` | print | 3.5×2 in | 0.125 in | 0.125 in | 6 pt | |
| `trading-card` | print | 2.5×3.5 in, corners cut round (0.125 in) | 0.125 in | 0.125 in | 6 pt | |
| `tarot-card` | print | 2.75×4.75 in, corners cut round (0.125 in) | 0.125 in | 0.125 in | 6 pt | |
| `mini-card` | print | 1.75×2.5 in, corners cut round (0.125 in) | 0.125 in | 0.125 in | 5 pt | |
| `photobook-portrait-8x10` | print | 203.2×254 mm | 8 mm | 0.125 in | 8 pt | |
| `photobook-landscape-a4` | print | 297×210 mm | 8 mm | 3 mm | 8 pt | |

For `yt-banner`, [YouTube Help](https://support.google.com/youtube/answer/10456525) specifies a 2048×1152 px minimum, a 1235×338 px text/logo safe area at that size, and recommends 2560×1440 px. Scaling the centered safe rectangle to the recommended canvas gives 1543.75×422.5 px. The catalog uses a uniform 509 px inset, giving a slightly smaller 1542×422 px area. Keep text and logos inside it; backgrounds fill the canvas. The 6 MB byte budget is 6,000,000 bytes. Preflight is a conservative crop check, not a simulation of every device.

Headers, banners, the email header, the landscape sheets, the 5×7 card, the tri-fold brochures, DL cards, tickets, bookmarks, flashcards, name badges, the display ads, shop images, business cards, game cards, stickers and photo books are left out of a shape sheet that names no `presets`, since they need layouts shaped for their own use. Print sizes are trim sizes. The design's `[data-od-card]` is authored at the trim size plus the bleed on every side (A3: 303×426 mm), and the safe area is measured inside the trim. For cards, the printer cuts the corners round: the design keeps square corners with bleed, and preflight warns (`corner-clearance`) about text in a corner.

### register_feima_design_artifact

Call after the entry file (and any supporting files) is written. Validates the artifact and writes its manifest sidecar `<entry>.artifact.json`. In VS Code it also opens the [preview](../guides/preview-comments-edit.md). Through the MCP server, the result points the agent at [`open_feima_design_preview`](#open_feima_design_preview), or opens the browser preview itself when [`OPEN_DESIGN_PREVIEW`](settings-and-env.md#open_design_preview) is `auto`. For Claude clients (Claude Code, Claude Desktop) on a design with no Claude artifact yet, it also tells the agent to offer the user a private artifact preview once the design is ready ([`publish_feima_design_artifact`](#publish_feima_design_artifact) with `provider: "claude-artifact"`), and to publish it only on a yes.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | Workspace-relative path to the entry file. It must already exist. |
| `kind` | `html` · `deck` · `react-component` · `markdown-document` · `svg` · `diagram` · `code-snippet` · `mini-app` · `design-system` | yes | The artifact kind. It decides the renderer and the [export formats](artifact-manifest.md#exports-by-kind). |
| `title` | string | yes | Short human-readable title. |
| `supportingFiles` | string[] | no | Sibling files the entry depends on, relative to the entry's folder. |
| `sourceSkillId` | string | no | The skill used. Export uses it for sizing (the skill's aspect hint) and deck detection. |
| `designSystemId` | string | no | The design system used. |
| `svgRole` | `logo` · `logo-one-colour` · `logo-reversed` · `mark` · `favicon` · `icon` · `drawing` | no | Kind `svg` only: what the SVG design is, so the [SVG checks](../guides/svg-logos-icons.md#checks) judge it right (favicons and marks at 16 px, reversed logos on dark, icons as a set with their folder). Stored as `metadata.svg.role`. An `.svg` entry is cleaned on registration (scripts, handlers and outside links removed, `viewBox` added) and its groups get `data-od-id`. |
| `collectionId` | string | no | Same as passed to `prepare_feima_design_brief`. |
| `collectionName` | string | no | Same as passed to `prepare_feima_design_brief`. |
| `screenIndex` | number | no | 0-based position in the collection. |
| `screenRole` | string | no | Same as passed to `prepare_feima_design_brief`. |
| `flow` | object | no | The same flow plan passed to `prepare_feima_design_brief`. Stored as [`metadata.flow`](artifact-manifest.md#metadataflow) with this screen's id (`screenRole`); a screen that isn't in the plan is added to it, with a note. Needs `collectionId` and `screenRole`. |
| `product` | `{ id, name? }` | no | The product this design belongs to, when the same product is designed for the web and as an app. `id` is 1 to 64 letters, digits, `-` and `_`; `name` (≤ 120 characters) defaults to the id. Stored as [`metadata.product`](artifact-manifest.md#metadataproduct); omitted keeps the stored product. The [browser preview](../guides/browser-preview.md#web-and-app) groups both platforms' flows under one name and switches between screens with the same flow screen id. |
| `basedOn` | string | no | The user's own design this one was made from (an adaptation or a copy). Its [credit](../guides/remix-and-gallery.md#credit-for-remixes) carries over; the design itself isn't added to it. [`adapt_feima_design_artifact`](#adapt_feima_design_artifact) puts it in `registerArgs` for a remix. |
| `dropCredit` | boolean | no | `true` removes the credit to the designs this one was remixed from (`metadata.lineage` and `metadata.remixedFrom`). Only when the user asks. |
| `explorationId` | string | no | The [exploration](#exploring-directions) this artifact belongs to. Registering refreshes its comparison page. |
| `directionId` | string | no | The direction this sketch is. Leave it out for a built-out or merged version registered against the exploration. |
| `sources` | string[] | no | The same source paths passed to `prepare_feima_design_brief`. Each source's hash is recorded in the manifest. |
| `format` | [format id](#canvas-formats) | no | The canvas format passed to `prepare_feima_design_brief`. Recorded as [`metadata.format`](artifact-manifest.md#metadataformat), so export, preflight and adaptation use it. Registering again keeps the manifest's earlier metadata (this format, export and share records); a new `format` replaces the old one. |
| `resolvedCommentIds` | string[] | no | Ids of the user's [comments](../guides/browser-preview.md#comments) (from `openComments`) that this edit addressed. They're marked resolved and their pins leave the preview; unknown ids are reported. |
| `brief` | `{ text?, answers?, assumptions? }` | no | What was asked and assumed: the request in one line (`text`, ≤ 500 characters) and the same `answers` and `assumptions` passed to `prepare_feima_design_brief`. Stored as `metadata.brief`; a new one replaces the old, and registering without it keeps the old one. |
| `critique` | object | no | The design critic's latest opinion from the [`feima-design-critique` skill](../guides/generate-a-design.md#second-opinion): `{ verdict, findings, checkRunId?, at? }`, with `verdict` `ship`, `polish` or `rework` and at most 5 `findings` of `{ area, where?, problem?, fix }`. Stored as [`metadata.critique`](artifact-manifest.md#metadatacritique), replacing the last one; `checkRunId` defaults to the latest saved check run and `at` to now. An unknown verdict or area, a finding without `fix`, more than 5 findings or a record over 4 KB fails the registration and leaves the manifest as it was. |
| `portfolio` | object | no | The same `portfolio` passed to `prepare_feima_design_brief`. Stored as `metadata.portfolio`, which turns on the [portfolio checks](#check_feima_design_artifact). |
| `moments` | `{ id?, title, viewport?, steps?, expect?, fromTask? }[]` (≤ 8) | no | The [interaction moments](../guides/interaction-moments.md): the 2 or 3 things worth trying on the design. Each is a list of at most 12 `steps` of `{ action, target?, value? }` with `action` `click`, `hover`, `type`, `scroll`, `wait` (≤ 3000 ms), `resize` (`desktop`, `phone` or `<w>x<h>`) or `navigate` (a linked page's relative path), at `viewport` `desktop` (default, 1440×900) or `phone` (390×844). A `target` is a `data-od-id`, a CSS selector or `text=<label>`. `expect` may name what must be `visible`, `text` on the page or text the `url` contains at the end. A screen of a planned flow can use `fromTask` (a flow task's name) instead of `steps`: the clicks along its shortest path. Stored as `metadata.moments`; omitted keeps the stored moments, `[]` clears them. The [check](#check_feima_design_artifact) plays every moment, and the [export](#export_feima_design_artifact) records them as clips. |

**Result:** the written manifest. See [Artifact manifest](artifact-manifest.md). Registering also adds or updates the design's line in `.open-design/history.json` (see [Why designs vary](../guides/generate-a-design.md#why-designs-vary)). With `explorationId`, the result also reports the comparison page's path and which directions are still missing. If the exploration has no plan, the artifact is still registered and the result carries a warning. While the [public gallery](../../gallery/README.md#linking-it-from-the-kit) is live, a design made with a bundled design system (the one passed as `designSystemId`, or the active one) also gets `designSystem: { id, name, galleryUrl }`, the system's gallery page, which the skill names when the design is ready.

With `sources`, the result also runs a **number check** on HTML entries: it lists numbers in the page's visible text (speaker notes included) that appear in none of the sources, each with surrounding text, up to 50. Integers 0–12 and years 1900–2100 are ignored, and grouping doesn't matter (`1,200` matches `1200`). It's a prompt to verify, never an error. A source that can't be read is reported and left out. For an HTML entry with a [data file](../guides/data-and-charts.md#your-data-file), the data file and every file a collection reads `from` are added to the sources, and numbers the kit fills in from `data-od-bind` and `data-od-chart` are skipped, since they come from the data.

### get_feima_design_artifact

Reads an artifact back.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | Workspace-relative path to the entry file. |
| `critique` | boolean | no | Return the critique input instead (below). Default `false`. |

**Result:** `{ manifest, supportingFiles, entryContent, openComments, commentScreenshotsAttached?, staleSources?, previewUrl? }`. `openComments` holds the user's comments from the VS Code preview or the [browser preview](../guides/browser-preview.md) that haven't been resolved (status `open`, or `sent` once handed to the agent). Each names its element (`selector`, `text`, `htmlHint`, `rect` and `viewport`) and has the user's `note`; a comment made in the browser preview also has `screenshot`, the workspace-relative path of a crop of the element. Up to 4 crops are attached to the result as images, newest first, and `commentScreenshotsAttached` lists whose. The agent should address the comments, then pass their ids as `resolvedCommentIds` to `register_feima_design_artifact`. See [Preview, comment and edit](../guides/preview-comments-edit.md). `staleSources` is present when the manifest records sources: each `{ path, reason }` where the source has `changed` since registration or is `missing`. `previewUrl` is the design's Claude artifact link (the newest `claude-artifact` record in [`metadata.shares`](artifact-manifest.md#metadatashares)), when it has one.

With `critique: true`, the result is what the [design critic](../guides/generate-a-design.md#second-opinion) judges: `{ critiqueInput: { entryPath, kind, title, brief?, sourceSkillId, format?, designSystem?, checkRun?, lastCritique? } }`. `brief` is the manifest's `metadata.brief` when it records one; `designSystem` is `{ id, name, designMd }` for the manifest's `designSystemId`; `checkRun` is the latest [saved check run](../guides/browser-preview.md#checks) (`id`, `dir`, `createdAt`, `errors`, `warnings`, `findings`, and `images` as `{ label, path }`), and its screenshots are attached as images in that order; `lastCritique` is the current [`metadata.critique`](artifact-manifest.md#metadatacritique). With no saved run, the result asks the agent to run `check_feima_design_artifact` first.

### open_feima_design_preview

MCP hosts only (Claude Code, Codex, Cursor and others). Shows a registered artifact in the [browser preview](../guides/browser-preview.md): a live page that reloads when the design changes, with a Comment mode and a Checks panel. It opens an app window of the installed Chrome, Edge or Chromium; without one, the default browser; when nothing can be opened (a remote session), it returns the URL. The preview lasts as long as the MCP server; later calls switch the same window to another artifact.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | no | Workspace-relative path to a registered entry file. Omit it for the list of the workspace's designs. |
| `open` | boolean | no | Open a window (default `true`). `false` only starts the preview and returns its URL. |

**Result:** the preview URL and how it was opened (browser window, default browser, or not opened and why). With [`OPEN_DESIGN_PREVIEW`](settings-and-env.md#open_design_preview) set to `off`, it starts nothing and says so.

### set_up_feima_design_browser_pane

MCP only, for Claude Desktop's Code tab. Adds a `feima-design-preview` entry to the workspace's `.claude/launch.json`, so the Browser pane can start the live preview and show it beside the chat. The entry runs this server's own kit version with `preview --no-open --root-latest --port <port>`: the port is fixed per project (5317–5416, from the workspace's path), and `--root-latest` makes the pane's address open the newest registered design. It uses the `npx` beside the Node that runs the server when there is one. Other entries in the file are kept; an existing `feima-design-preview` entry is updated to this version, so rename it to keep a custom one. A file that isn't valid JSON is left alone, and the result says so.

No arguments. **Result:** whether the file was created, updated or already up to date, and the port. The skill then asks the host's preview tool to start `feima-design-preview`, and falls back to [`open_feima_design_preview`](#open_feima_design_preview) when there is no Browser pane.

### show_feima_design_artifact

MCP hosts only. Shows a registered artifact, an exploration's directions side by side, or a fluid master's campaign sheet, [inline in the conversation](../guides/inline-preview.md) in hosts that render MCP Apps (Claude Desktop Chat). There the user can comment on elements and click **Send to chat**, which posts a message naming the entry and the comment ids; the export buttons post a request for `export_feima_design_artifact`, since the host doesn't allow downloads. For an exploration, **Take this one** posts the user's pick, and the agent confirms the next step before calling `choose_feima_design_direction`; a [style-tile](../guides/explore-directions.md) exploration also offers **Use as design system**, which asks for `next: "save-design-system"` directly. With `campaign: true` the page shows each tile of the master's last campaign sheet with its errors: a page-type piece opens in the artifact view, and **Fix this piece** posts the tile and its errors.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | no | Workspace-relative path to a registered entry file. |
| `explorationId` | string | no | An [exploration](#exploring-directions) to show instead: its directions side by side. |
| `campaign` | boolean | no | With a fluid master's `entryPath`: show its last campaign sheet (from `exports/campaign-sheet.json`) instead of the design. Without a sidecar the page shows `campaign-sheet.png`, or asks for an export with `campaignSheet: true`. |

**Result:** text for every host: the title, entry path and open comments (with `campaign`, each tile and its errors). The shown page follows the design: it checks for changes every few seconds (less often when idle, not while hidden) and re-renders after a new round, unless the user is writing a comment. So the skills show a design once; after that, in a host with MCP Apps, [`register_feima_design_artifact`](#register_feima_design_artifact) says whether the design is already shown inline or should be shown now. A host without MCP Apps (the Claude Code terminal, Codex) gets only this text, plus a hint to use [`open_feima_design_preview`](#open_feima_design_preview). An unregistered entry returns a not-registered result. The tool declares the `ui://open-design/preview` resource as its UI and returns the target as structured content for it.

### show_feima_design_examples

MCP hosts that render MCP Apps only: the server lists it to no other host, where [`list_feima_design_skills`](#list_feima_design_skills) with `remixableOnly: true` does the same job. Shows the remixable examples [inline](../guides/inline-preview.md#pick-an-example) as a gallery: 24 cards a page, each with a live, view-only preview loaded when it scrolls into sight, and mode chips to filter. **Remix this** posts a message naming the example's skill id; the agent then calls [`remix_feima_design_example`](#remix_feima_design_example) (asking what to make first if the user hasn't said). The page copies no files itself.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | no | Free-text filter on name, description and triggers. |
| `mode` | string | no | Exact mode, as `list_feima_design_skills` takes. |
| `surface` | string | no | A surface id (`slides`, `poster`, …): only that surface's examples. |

**Result:** structured content with only the view, the filters and a title; the page reads the examples through `get_feima_design_preview_state`. Called anyway by a host without MCP Apps, it returns a short text list of matching ids and names `list_feima_design_skills`. While the [public gallery](../../gallery/README.md#linking-it-from-the-kit) is live, the result also has `gallery: { url }`, the gallery's examples hub (filtered with `#q=` when the call had a `query`), and the view shows **See them all in the gallery** where the host opens links.

### show_feima_design_design_systems

MCP hosts that render MCP Apps only, like `show_feima_design_examples`; elsewhere use [`list_feima_design_design_systems`](#list_feima_design_design_systems). Shows design systems [inline](../guides/inline-preview.md#pick-a-design-system) as tiles: name, category, the active mark, five palette swatches and the display and body fonts, from each system's `tokens.css` (or its DESIGN.md colors without one). Opening a tile shows its Visualize page, the same script-free page VS Code shows; **Use this design system** posts a message naming the id, and the agent calls [`set_active_design_system`](#set_active_design_system).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | no | Free-text filter on id, name, summary and category. |
| `category` | string | no | Exact category. |
| `ids` | string[] | no | A shortlist, shown in this order; `query` and `category` are ignored. |

**Result:** as for `show_feima_design_examples`: only the view, filters and a title (plus `gallery` while the gallery is live, pointing at its design-systems hub), or a short text list for a host without MCP Apps.

### show_feima_design_questions

MCP hosts that render MCP Apps only, like `show_feima_design_examples`. Asks the user up to four short questions [inline](../guides/inline-preview.md#answer-questions-with-taps) as tappable choices, instead of a list in chat: the surface and design-system questions before a build, which direction after an exploration, "fix these?" after a review. Each choice question also gets a **You pick** chip. **Send** posts one chat message: a readable line of `id = label` pairs, and a machine line the skills tell the agent to read.

```text
Answers: where = Printed; mood = Dark, Bold
<!-- od-answers {"where":"printed","mood":["dark","bold"]} -->
```

Values are option ids (an array for `multi`), the typed text for `text`, or `you-pick` (the agent chooses and says what it chose). Unanswered questions are left out. The page calls no tool when you tap Send; if the host refuses the message, it shows the answers to copy and paste.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `questions` | object[] | yes | 1–4 questions, each `{ id, text, kind?, options?, default? }`. `kind` is `single` (the default), `multi` or `text`. `single` and `multi` take 1–8 `options` of `{ id, label, imageRef? }`, labels of at most 120 characters; a `text` question takes none. `default` preselects an option id (an array for `multi`) or prefills the text. Ids are 1–40 letters, digits, `-` or `_`; `you-pick` is reserved. |
| `title` | string | no | A short heading; default "A few quick questions". |

The whole schema must be under 2 KB as JSON. An option's `imageRef` names a picture the server already makes, loaded by the page through `get_feima_design_preview_state`: `designSystem:<id>` (its palette), `example:<skillId>` (its preview), `artifact:<entryPath>` (its latest check screenshot, else the page) or `checkRun:<entryPath>` (that entry's latest check screenshot; `checkRun:<entryPath>#<runId>` for one run). URLs and HTML are refused, with a message listing these forms.

**Result:** in a host with MCP Apps, a short text telling the agent how to read the answer, and the checked questions as structured content for the page. Called anyway by a host without MCP Apps, it returns "Ask the user these in one message:" and the questions as a numbered list with their options.

### get_feima_design_preview_state

Called only by the inline preview page, never by the model: hosts that render MCP Apps keep it out of the model's tool list, and the server lists it only to those hosts. For an artifact it returns the design as one self-contained page (local fonts and images inlined, the preview bridge injected), its comments, its latest check screenshots and the export formats offered. Over 5 MiB, or for a kind that isn't HTML, the page shows the latest check screenshot instead. For the pickers it returns one page of examples, the design-system tiles, a campaign sheet's tiles, one example's or design system's preview, or one question option's picture, so none of it passes through the model's context.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | no | The registered entry to show (or, with `view: "campaign"`, the master). |
| `explorationId` | string | no | The exploration to show instead. |
| `view` | string | no | `examples`, `design-systems` or `campaign`. |
| `query` | string | no | The examples' or design systems' filter. |
| `mode` | string | no | The examples' mode filter. |
| `surface` | string | no | The examples' surface filter. |
| `category` | string | no | The design systems' category filter. |
| `ids` | string[] | no | The design systems' shortlist. |
| `cursor` | string | no | The next page of examples, as the previous page returned it. |
| `exampleId` | string | no | One example's view-only preview (text instead over 5 MiB). |
| `designSystemId` | string | no | One design system's Visualize page. |
| `imageRef` | string | no | One [`show_feima_design_questions`](#show_feima_design_questions) option's picture: swatches, a screenshot (at most 1 MiB) or a view-only page. |
| `revisionOnly` | boolean | no | With `entryPath` or `explorationId`: return only `{ revision }`, a short hash of the files the view shows (entry, manifest, comments, checks, files beside it). The page polls it to follow edits. |

### open_feima_design_home

Opened by the person, never by the model: ChatGPT and the Codex app list it in the sidebar (under **More**) as **Feima Design**, an OpenAI MCP Extensions global entrypoint. It shows the home page fullscreen in the inline preview app: starter prompts per surface (each opens a draft in a new chat where the host offers drafts, otherwise copies the prompt), the remixable examples and design-system pickers (picks start a new chat), up to six recent designs from the person's libraries (local server only) and links to the gallery, the docs and issues. No arguments. Listed only to hosts that render MCP Apps, on the local server and the hosted ChatGPT route, never on the read-only catalogue route.

### open_feima_design_home_tab

The same home page as a tab in a thread's side panel (a thread entrypoint). Picks and starters go to that thread instead of a new chat. No arguments.

### save_feima_design_comment

Called only by the inline preview page, like `get_feima_design_preview_state`. It creates or edits one comment in `<entry>.comments.json`, merged by id the same way as the [browser preview](../guides/browser-preview.md#comments), or deletes one. `get_feima_design_artifact` lists the result in `openComments`.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The registered entry. |
| `comment` | object | no | The whole comment record to create or edit. |
| `deleteId` | string | no | The id of a comment to delete. |

### remix_feima_design_example

Copies a real example into the workspace (with its assets), registers it, and returns instructions to **modify** it rather than start over. In VS Code the preview opens.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `skillId` | string | yes | An id with `remixable: true`, or `community:<name>` from a design's page in the gallery. |
| `values` | object | no | Words and colours the user tried in the gallery's **Try it** panel, as its remix prompt gives them: a text slot's name (`data-od-field`) or a colour (`--accent`) to its value. They go into the copy before the agent edits it; the result's instructions name any that didn't fit. Photos never travel, so the agent asks for one. Ignored by menu and photo book examples. |

**Result:** `{ entryPath, instructions, manifest }`. Remixed artifacts are registered as kind `html` with `sourceSkillId` set, which is enough for [deck export](../guides/export-decks.md#how-decks-are-detected) to recognize remixed decks. When a design of that name is already there, the copy goes in `<name>-2`, so an earlier remix is never overwritten.

A [community design](../guides/community-designs.md) is downloaded and checked first, and its creator is recorded in `metadata.lineage`. When it can't be downloaded, nothing is written and the result names bundled examples of the same kind.

A menu or photo book example (one whose `open-design.json` names `od.source`) remixes through its render tool instead: its `menu.json` (and data file) or `album.json` (and photos, imported as a new set) is copied, rendered and registered as a menu or book with `metadata.remixedFrom`, and the result is `{ entryPath, kind, source, outputs, instructions }`, with instructions that name `edit_feima_design_menu` or `edit_feima_design_photo_book`. See [Menus and photo books remix from their source](../guides/remix-and-gallery.md#menus-and-photo-books-remix-from-their-source).

### add_feima_design_diagram_runtime

Inserts the diagram layout runtime into a diagram's HTML entry file, or updates it in place: one `<script data-od-runtime="diagram">` block before `</body>`. Everything else in the file is left unchanged, and running it again on a current file changes nothing. It works before or after registration. See [Diagrams of your code](../guides/diagrams.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The diagram's HTML entry file. |

**Result (text):** whether the runtime was added, updated or already current, plus the markup it lays out:

- **Flow diagrams:** a `[data-od-diagram]` container with `data-direction` `right` or `down`. Nodes carry `data-od-node`, `data-rank`, `data-lane`, and optionally `data-group` and `data-od-source`. Links are hidden `data-od-link` elements and groups are hidden `data-od-group` elements.
- **Sequence diagrams:** `data-od-diagram="sequence"`, with `data-od-participant` elements and hidden `data-od-message` elements.
- **Styling:** the CSS custom properties that style connectors and groups.

**Errors:** the file doesn't exist, isn't HTML, or is outside the workspace.

**Example (MCP arguments):**

```json
{ "entryPath": ".open-design/package-architecture/package-architecture.html" }
```

## Exploring directions

An exploration generates 2–4 deliberately different sketches for one brief, puts them side by side, and builds out the one the user picks. See [Explore design directions](../guides/explore-directions.md).

### prepare_feima_design_exploration

Use it instead of `prepare_feima_design_brief` when the user asks for options to compare. It assigns the directions itself, so they don't converge, writes the plan (`<output>/<explorationId>/exploration.json`) and an initial comparison page, and returns the instructions. **It writes no design files.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `skillId` | string | yes | A full `od:<mode>:<name>` id from `list_feima_design_skills`. |
| `brief` | string | yes | The request, in the user's words. |
| `count` | integer 2–6 | no | Number of directions: 2–4, default 3; with the `style-tile` skill 2–6, default 4 (the visual library has five, so six tiles need `customDirections`). |
| `axis` | `visual` · `structure` · `custom` · `pitch` | no | What the directions differ in. Default: `pitch` with `redesign`, else `structure` when a design system is active, otherwise `visual`. `visual` with an active design system sets it aside for this exploration. `pitch` needs `redesign`. |
| `directionIds` | string[] | no | Specific directions, in order, from the axis's library (see below). Sets the count. |
| `customDirections` | `{ label, brief }[]` | no | 2–4 directions for a user-named axis. Implies `axis: "custom"`. |
| `designSystemId` | string | no | A design system id. When omitted, the active one is used. When given, it also becomes the active one. |
| `redesign` | `{ site, owned? }` | no | [Concepts for a redesign](../guides/redesign-a-website.md#pitch-two-or-three-concepts) of a live site, as on [`prepare_feima_design_brief`](#prepare_feima_design_brief). Refused when the site has no content inventory (run [extraction](#extract_feima_design_design_system) with `content: true` first). Every direction's instructions start with the brief's redesign section: the site's content and its facts (phones, addresses, hours, prices) to keep word for word, the copy-edit rule, the audit's problems to fix and, unless `owned`, the concept band. Each concept gets the extraction's home page screenshot as its base screen, so [`compare_feima_design_before_after`](#compare_feima_design_before_after) works on it. |

Direction libraries:

- **Visual** (from upstream Open Design): `modern-minimal`, `human-approachable`, `tech-utility`, `editorial-monocle`, `brutalist-experimental`. The default takes the first `count` in this order.
- **Structure, pages:** `classic-hero-grid`, `story-led-scroll`, `product-ui-first`, `dense-utility`.
- **Structure, decks:** `problem-solution`, `narrative-journey`, `data-led`, `demo-first`.
- **Pitch** (with `redesign`): `keep` (the brand as it is, restructured and fixed), `refresh` (logo and main colour kept, a modern type, spacing and layout) and `bold` (only the logo and the content stay). The default is all three; `count: 2` gives `keep` and `bold`.

**Result:** `{ explorationId, title, axis, designSystemId?, designSystemName?, designSystemSetAside?, comparePath, howToUse, sharedInstructions, directions: [{ directionId, label, suggestedEntryPath, suggestedKind, instructions }] }`. For each direction, follow `sharedInstructions` and then that direction's `instructions`, write the file at `suggestedEntryPath` (`<output>/<explorationId>/<directionId>.html`), and register it with `explorationId` and `directionId`. Directions are sketches: one screen, or a cover plus two slides for a deck.

**Errors:** unknown `skillId`, `designSystemId` or direction id, `count` outside 2–4, repeated ids or labels, `axis: "custom"` without `customDirections`, and no open workspace.

### compare_feima_design_exploration

Refreshes the exploration's comparison page and reports its state. Optionally renders a contact sheet with an [installed browser](../troubleshooting.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `explorationId` | string | yes | From `prepare_feima_design_exploration`. |
| `contactSheet` | boolean | no | Also render the comparison page to `<output>/<explorationId>/exports/contact-sheet.png`. Default false. |

For a redesign exploration the result also has `redesign` and `findings`: `concepts-too-similar` (warning) when the Bold concept has the Keep concept's layout, at least 90% of the same elements in the same order, so it only changed colours; `concept-audit-open` (error) for each audit error a concept's [before/after page](#compare_feima_design_before_after) still shows as open. `conceptNotes` names concepts not yet re-checked against the audit, or says the site has no audit.

**Result:** `{ explorationId, title, comparePath, compareFile, registered, missing, chosen?, contactSheetPath?, contactSheetNote?, next }`. When no browser is found, `contactSheetNote` explains why and the rest of the result is unchanged.

### choose_feima_design_direction

Records the user's choice (marked on the comparison page) and returns instructions for the next step. **It writes no design files.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `explorationId` | string | yes | The exploration. |
| `directionId` | string | yes | The chosen direction. It must already be registered. |
| `next` | `build-out` · `merge` · `save-design-system` | yes | `build-out`: the chosen sketch at full fidelity, at `<directionId>-full.html`. `merge`: the same, taking named aspects from other directions, at `merged.html`. `save-design-system`: instructions for a custom design system based on the direction. |
| `notes` | string | no | The user's own adjustments, in their words. |
| `mergeFrom` | `{ directionId, aspect }[]` | for `merge` | What to take from which other direction, e.g. `{ directionId: "editorial-monocle", aspect: "hero" }`. |

**Result:** `{ explorationId, chosen, next, suggestedEntryPath, suggestedKind?, id?, comparePath, afterwards, instructions }`. `id` is the new design system's id for `save-design-system`.

**Errors:** unknown exploration or direction, a direction that isn't registered yet, an unknown `next`, and `merge` without valid `mergeFrom`. On an error the plan is left unchanged.

## Design systems

### set_active_design_system

Sets or clears the workspace's active design system, which `prepare_feima_design_brief` applies whenever `designSystemId` is omitted.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `designSystemId` | string | no | A design system id. Omit it or pass an empty string to clear the active system. |
| `writeProjectDesignMd` | boolean | no | MCP only. Also writes the design system as `DESIGN.md` at the project root (design tokens in YAML front matter, then the system's text), for tools such as [Impeccable](../guides/impeccable.md) that read one. Never overwrites: if the project has a `DESIGN.md` at the root, in `.agents/context/` or in `docs/`, it is kept. Skipped in the managed designs folder. |

The active system is stored in the [`openDesign.activeDesignSystemId`](settings-and-env.md#opendesignactivedesignsystemid) setting (VS Code) or `.open-design/config.json` (MCP).

### create_feima_design_design_system

Composes instructions for writing a custom design system: a `DESIGN.md` plus a sibling `tokens.css` following the Open Design token contract. **It writes neither file.** With `kind`, it writes the system's `brand.json`.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `name` | string | yes, unless `existingDesignSystemId` is given | Name, e.g. `Acme Corp`. |
| `brief` | string | yes, unless `existingDesignSystemId` is given | The brand in the user's words: colors, tone, industry. |
| `sourceUrl` | string | no | A website to take a rough starting palette, fonts and favicon from, by reading its source (best effort). To match a site, use [`extract_feima_design_design_system`](#extract_feima_design_design_system) first. |
| `existingDesignSystemId` | string | no | An existing custom design system (`user:<slug>`). Returns instructions to write **only** its `tokens.css`, from its current `DESIGN.md`; the other arguments are ignored. Built-in ids are rejected. |
| `kind` | `own` \| `reference` | no | `own` for the user's own brand: `DESIGN.md` is headed `# <Name> Design System`, the recommender lists it first, and the check and the critic hold designs to it. `reference` for a look taken from someone else's site: `# Design System Inspired by <Name>`. Writes `brand.json`. |
| `descriptor` | object | no | With `kind`: `{ moods, industries, surfaces }`, what the recommender matches on, as for bundled systems. |
| `evidenceDir` | string | no | With `kind`: the `bundleDir` [`extract_feima_design_design_system`](#extract_feima_design_design_system) returned. Records the source URLs in `brand.json`, keeps the site's desktop screenshot as `reference.png`, and writes a registered `review.html` that puts the screenshot beside a sample styled only by `tokens.css`. Checking it reports `brand-fidelity` where the sample differs from the site, and `brand-unmeasured` (info) for each token the extraction didn't measure that `tokens.css` sets to a literal value (`var()`, `color-mix()`, `calc()` and stated values don't count). With component specs, the review also rebuilds each captured button, badge, input, card and nav from the nearest tokens (colour by ΔE, radius, padding, text size and `--elev-*` to the nearest step; weight, tracking and border width, which have no token, neutral and listed); checking diffs each button and badge with the site's crop and, under 90% of pixels, reports `brand-fidelity` naming the token family that costs the most (found by restoring one family at a time) with both values, and `info` notes for properties no token covers. With an extraction's brand kit, `brand.json` also gets the marks (copied into `assets/` for an own brand only), fonts, component specs, voice and imagery; see [brand.json](brand-json.md). |
| `fontLicence` | `confirmed` | no | With `kind: own` and `evidenceDir`: the user says they hold the licence for the brand's self-hosted fonts. Only then are the font files the site loaded copied into `assets/fonts/`. Ignored for a reference. |

**Result:** `{ instructions, suggestedEntryPath, id }`, plus `brand` (the `brand.json` path) with `kind` and `review` with `evidenceDir`. The instructions say never to estimate a value nobody measured, and to end DESIGN.md's Layout & Spacing section with a "Not measured:" line naming each token left to its default; with `evidenceDir` they list the draft's unmeasured tokens and their defaults. On the [hosted server](remote-server.md) the result adds `next`: the paths are for `write_feima_design_file` only, and the user gets the review's viewer link from `show_feima_design_artifact`. The files go to `<outputDirectory>/design-systems/<slug>/DESIGN.md` and `…/tokens.css`, and the id is `user:<slug>`. After writing them, call `set_active_design_system` with that id. In tokens-only mode, `suggestedEntryPath` is the `tokens.css` path. See [Design systems](../guides/design-systems.md).

### export_feima_design_design_system

Writes a design system in Claude Design's Design System format into `<outputDirectory>/claude-design/<id>/`: `project/design-system.json`, `project/tokens.json` and `project/README.md`, checked against that format. For the user's own brand (`brand.json` `kind: own`) it also copies the logo, icons and font files from the system's `assets/` folder to `project/assets/` and adds a fonts section to the README; a reference or bundled system gets no marks. It also writes `brand.html` (the showcase, the marks, the voice and `DESIGN.md`'s do and don't) and registers it. Needs no checkout of the kit, and is offered on the hosted server too.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `designSystemId` | string | no | The system to export, e.g. `user:acme`. Default: the active one. |
| `by` | string | no | Who the export is recorded for in Claude's `lastChange`. |

**Result:** `{ dir, files, brandPage, notes, warnings, next }`. In Claude, publish the `project/` files with the Artifact tool to make a Design System artifact. On the [hosted server](remote-server.md) it is `{ brandPageLink, claudeDesignDownload, notes, warnings, next }` instead: a viewer link to `brand.html` and a download link to a zip of `project/`, with no server paths. See [Design systems](../guides/design-systems.md#use-one-in-claude-design).

### extract_feima_design_design_system

Renders a website in an installed Chrome, Edge or Chromium and measures its design system, or drafts one from other `sources` (a screenshot, CSS, page source, a brand guide or a PowerPoint template). A Figma file or frame link is different: the server never contacts Figma, so the call returns `needs-figma-read` and the steps for the agent to read the file, and a later `figma` source maps that reply into the same draft. A Canva design link works the same way: the call returns `needs-canva-export`, the agent exports the design with the Canva connector, and the export links come back as `template` and `screenshot` sources. **It writes no `DESIGN.md` or `tokens.css`**, only an evidence bundle at `<outputDirectory>/.extract/<site>/` (`.extract/sources-<name>/` with sources only).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `url` | string | yes, unless `compareTo` or `sources` is given | The page to measure, usually the home page, or a Figma file or frame link (`figma.com/design/…`, `figma.com/file/…`), or a Canva design link (`canva.com/design/…`, `canva.com/d/…`, `canva.link/…`). `http` or `https` only. |
| `extraUrls` | string[] | no | Up to 3 more pages on the same site. Each is measured fully. Each colour token takes the value most pages use (colours within ΔE 3 count as one; a tie goes to the earlier page), with its `coverage` (pages of pages) and `scope` (`site-wide` at 80% or more, `section` at 40% or more, otherwise `page-local`) in `draft.sources`; other values are listed in `draft.conflicts` with their coverage. |
| `theme` | `light` \| `dark` \| `both` | no | Default `light`. `dark` and `both` measure a dark theme only when the site has one (under `prefers-color-scheme: dark`, or a `data-theme`/`.dark` toggle on the root element). |
| `content` | boolean | no | For a [redesign](../guides/redesign-a-website.md): in the same visit, also copy each page's content verbatim into `content.json` (title, headings with levels, body copy, calls to action with targets, navigation, phone numbers, emails, addresses, opening hours, prices and images with alt text, each with the selector it came from). Pages the site's `robots.txt` disallows are skipped and reported as `blocked`. |
| `localizeImages` | boolean | no | With `content`: copy the images the pages loaded into the bundle's `images/` folder and note each copy as `local` in `content.json`. Only when the user says the site is theirs; otherwise images stay as the site's URLs. |
| `discover` | boolean | no | Default `true` when `extraUrls` is not given (and `false` with `compareTo`): also measure up to 3 same-site pages linked from the home page's header and footer navigation, pricing first, then product or features, about, and docs or blog; never sign-in, sign-up, legal or careers pages, or pages `robots.txt` disallows. The pages added come back as `discovered`. `false` measures only `url`. |
| `compareTo` | string | no | To refresh a saved design system (`user:<slug>`): measure the site again, from the URLs its `brand.json` recorded when `url` is left out, and return `refresh`: the tokens added, changed (`from`, `to`) or no longer measured, fonts, component specs and marks added or removed. **The design system is not changed**; apply the changes the user confirms. |
| `sources` | object[] | no | Up to 6 other sources, with or without `url`, each `{ kind, path \| text \| data \| fileUrl, name? }`. `fileUrl` is for a `template` or `screenshot` exported from Canva: the `export-design` download link, fetched only from Canva's export host (`export-download.canva.com`, https, no credentials, at most 20 MB, 30 s); add `canva: { design, pages? }` to record the design. `kind`: `screenshot` (PNG, `path` or base64 `data`, at most 4 MB), `css` (a stylesheet, a Tailwind theme or W3C design-tokens JSON, `path` or `text`, at most 2 MB), `html` (page source), `brandGuide` (a PDF, DOCX, PPTX or Markdown guide, `path`), `template` (a PowerPoint `.pptx` or `.potx`, `path` or base64 `data`, at most 20 MB) `figma` (a file the agent read, see [Figma sources](#figma-sources)) or `measured` (a page measured in the agent's own browser, see [Measured sources](#measured-sources)). `path` is workspace-relative. See [sources](#sources) below. |

Before measuring, it hides (never clicks) consent banners, cookie walls and chat launchers, then scrolls the page once so lazy-loaded and scroll-reveal sections count. What it measures: the page background, card surface, body text and two secondary text tiers (`--fg-2`, `--meta`), muted text, borders and row separators (`--border-soft`), the accent (filled controls grouped by colour and ranked on their best control's size and fold, how many controls and links use the colour, how colourful it is, a declared `--brand`, `--primary` or `--accent` with that value, and the inline logo's colour; a gradient button's first colour stop, with the full gradient in a note), its text colour, its `:hover`, `:active` and `:focus-visible` states (forced in the browser; the focus ring becomes `--focus-ring`), and success, warning and error colours from alerts, badges and invalid fields; `:root` and theme-scoped custom properties, matched by value to the drafted tokens (`draft.sources[token].declared`) and used by name for unmeasured status and focus roles; the fonts the page loaded; text sizes, line heights and tracking; radii (buttons → `--radius-sm`, cards → `--radius-md`, large featured blocks → `--radius-lg`), spacing, the container width, and the container gutter and section padding at both widths; card shadows (a 1 px ring becomes `--elev-ring`); and motion as it runs: on the first page, the animations the browser reports during load, a real pointer hover and keyboard focus on the main button and first card, and the scroll pass, with a reload under `prefers-reduced-motion` when something moved. `--motion-fast` comes from hover and focus, `--motion-base` from other movement and `--ease-standard` from the most common easing (`draft.sources[token].basis` is `observed`); declared transition durations and easing are used only when nothing moved (`basis: "declared"`). Each page is shot at 1440×900 and 390×844, plus a full-page shot up to 6,000 px tall.

Colours are read in whatever syntax the site writes them: hex, `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color(srgb | display-p3 | rec2020 | xyz …)` and `color-mix()` (the browser returns most of these as written, so Tailwind v4 and shadcn/ui sites draft every role). A colour wider than sRGB is drafted as its sRGB clip, with the site's own value in `draft.sources[token].original` and as a `draftCss` comment. A colour the browser can't convert is named in `notes`, and the role it painted is left unmeasured.

**Result:** `status` (`ok`, `partial`, `blocked`, or `needs-figma-read` for a Figma link, whose `instructions` say how the agent should read the file, or `needs-canva-export` for a Canva link, whose `instructions` say what to export), the bundle path, screenshots (the desktop one is attached as an image), `content` (the `content.json` path, with `content`), `draft.tokens` (contract names only, plus `draft.dark` when the site has a dark theme), `draft.sources` (the element and crop each value came from), `draft.unmeasured` (left to the contract's fallbacks), `draft.conflicts` (values other pages, or their dark themes, gave for a drafted token), `draft.consistency` (with more than one page: the share of measured colours, radii, fonts and spacing that fall on drafted tokens, and `outliers` only one page uses, with their page and crop), `discovered` (pages added from the navigation), `nearest` (the three bundled design systems closest in style, each with `distance`, the number of features `compared` and the axes where it `differs`; left out with a note when fewer than 8 features were measured), `distinctive` (the draft's three most unusual features, in plain words), `draft.sources['--accent'].candidates` (up to four colours that competed for the accent, best first: `hex`, `score`, OKLCH `chroma`, `controls` and `links` using it, a `declared` brand property, `logo`, and a `crop`) and `choiceConfidence` (0–1, from the gap between the top two; below 0.5 the skill asks the user to pick), `accentChoice` (that choice in one line), `draftCss` (with the site's own property name as a comment beside a matched value), `notes` (hidden overlays, gradients, an input radius that differs from the button's, fonts that may be licensed), `marks` (the logo and favicon), and `brandKit`: marks with roles and variants (`logo`, `logo-dark` from the dark theme, `logo-on-dark`, `icon`, `touch-icon`, `manifest-icon`, `social` from `og:image`) and `themeColor`; each font family's source (`google` with a stylesheet URL, `adobe`, `self-hosted` with a free near-match, `system`); component specs for buttons, the input, card, nav and badge, with crops; voice samples (at most 1,500 characters a page) with heading case, sentence length, person, exclamations and emoji counted; imagery (hero kind, image radius and ratios, icon set with style and stroke); and `motion` (hover, focus, entrance, load, library and reduced motion; see [brand.json](brand-json.md)). Image marks come from what the page loaded, or one fetch on the same site. With no browser it reads the page source and stylesheets instead (as `html` and `css` [sources](#sources)) and returns `partial`. A bot check, a login redirect or an empty page is `blocked`, with its screenshot.

Limits: public addresses only (private, loopback and link-local hosts are refused, for the page and everything it loads); at most 4 pages, 20 seconds each; no cookies, logins or form submissions. A Figma or Canva link is never fetched, even on the hosted server: only the agent's connector reads it. The one download the hosted server makes is a Canva export link given as `fileUrl`. See [Design systems](../guides/design-systems.md#take-one-from-a-website) and [Take one from Figma](../guides/design-systems.md#take-one-from-figma).

#### sources

Each source is read into the same draft. Roles come only from what the source names, never from guessing:

- **CSS, Tailwind, tokens JSON, page source**: custom properties whose names state a role (`--color-primary`, `--background`, `--font-heading`), the `body`, `h1`, `a` and primary button rules, `<style>` blocks, inline styles, Google Fonts links and `theme-color`. Other colours are `sourceCandidates`. Page source lists the stylesheets it links but doesn't fetch them.
- **Brand guide**: colour codes with the label beside them (Primary, Background and Text map to roles; Secondary and others are candidates), RGB, CMYK (converted, with a `note`), Pantone (noted, not converted) and the typefaces it names, read as with `read_feima_design_source`.
- **PowerPoint template**: the theme's colour scheme (light 1 → `--bg`, dark 1 → `--fg`, light 2 → `--surface`, dark 2 → `--fg-2`, accent 1 → `--accent`; a master's own background overrides `--bg`), heading and body fonts, the master's title and body sizes on the type scale (body as 16 px), the slide size, the images on the master as `marks`, and accents 1–6 as `chartPalette`. Other masters that differ are `conflicts`. A template still on the stock Office theme drafts nothing; a legacy `.ppt` is refused.
- **Screenshot**: colours clustered in CIELAB, skipping photo-like regions: the edge-dominant colour is `--bg`, a flat block close to it `--surface`, the highest-contrast neutral `--fg`, and the most saturated colour covering at least 0.5% `--accent`, each with a crop. Fonts can't be read from pixels.
- **Figma**: a file the agent read through Figma's connector, passed back as a `figma` source. See [Figma sources](#figma-sources).

`draft.sources[token]` then carries `confidence`: `measured` (a rendered page), `declared` (CSS, tokens, a template, a Figma file), `stated` (a brand guide) or `sampled` (a screenshot), and `source` (which one). Where sources disagree, the most trusted value is drafted and the others are listed in `draft.conflicts` with their `confidence`. The result adds `sourceCandidates` (unassigned colours, with the source and label) and `chartPalette`. With no browser installed, the page and its stylesheets are fetched and read as `html` and `css` sources, so the result is `partial` with roles from CSS names. On the [hosted server](remote-server.md), only `sources` work, plus a Figma link, which the agent reads.

#### Measured sources

The hosted server opens no websites, so it refuses `url` with the Feima Design measurement script instead (`browserMeasure` in the reply: `scriptVersion`, a `loader` that fetches the script from the server, the `script` itself, under 60 KB, and the call to make). An agent with a browser tool that runs JavaScript in a page (Claude in Chrome's `javascript_tool`) opens the page at desktop width and runs it. It hides consent banners, scrolls the page once in about 2 seconds, runs the same page functions as a local extraction (roles, text, radii, spacing, the brand kit, the navigation, what animates during the scroll) and resolves to a JSON text, at most 120 KB. The agent passes it back as `{ kind: "measured", url, data, screenshot? }`, with no top-level `url`: up to 4 pages of one site, each its own source. `screenshot` is an optional base64 PNG of the viewport at the top of the page; crops, the review's picture and the component crops are cut from it.

The draft goes through the same path as a local extraction, so accent candidates, coverage across pages, component specs, motion and `nearest` come back. Values are `measured`, except `--accent-hover`, `--accent-active` and `--focus-ring`: a page script can't force `:hover` or `:focus-visible`, so these come from the matching rules in the site's same-origin stylesheets and are `declared`. A `scriptVersion` the server doesn't serve is refused, and nothing is drafted. A local server accepts measured sources too, for a site its own browser can't reach.

#### Figma sources

Called with a Figma file or frame link in `url`, the tool contacts nothing: it returns `status: "needs-figma-read"` and `instructions` telling the agent to check its Figma connector, find the token, logo and primary-button frames, read their variables and the design-system index, export the logos and name the fonts. The agent then calls again with a `figma` source, whose object is:

| Field | Meaning |
|---|---|
| `file` | The file link or its key. Its name and key go into `brand.json`'s `sources.figma`. |
| `frames[]` | Per frame read: `nodeId`, `name`, `link`, and `variables` — Figma's flat, resolved name→value map from `get_variable_defs`. Aliases arrive resolved. |
| `designSystem[]` | From `search_design_system`: each variable's `name`, `collection`, `scopes` and `description`, and each collection's `modes`. Scopes decide roles names leave open. |
| `logos[]` | Up to 8, each `{ role, name, data \| path }` with `role` one of `logo`, `logo-dark`, `logo-on-dark`, `icon`, `touch-icon`, `manifest-icon`, `social`; 1 MB each. A role with only a `name` is listed as needed. |
| `fonts[]` | Each `{ family, weights?, source? }`. Figma holds no font files, so families are listed. |
| `styles` | `true` reads the file's published fill and text styles instead, with a local access token (`/v1/files/:key/styles`); the hosted server refuses it. |

Roles come from variable names and scopes (`color/bg/default` → `--bg`, a `STROKE_COLOR` scope → `--border`); the accent is a variable named for it, or else the primary button's fill. Numbers map to the type scale, spacing and radius. One mode per collection is read and the rest are named in `notes`, as are collections not read. Saving records `source: "figma"` with the file, frames and date. Logo files are copied into the design system's `assets/` for the user's own brand; on the hosted server the agent lists them, so the server stores none.

### audit_feima_design_site

Audits a live website with the kit's own checks and writes a short report for a business owner. Renders each page at desktop (1440×900) and phone (390×844) sizes. **It changes nothing on the site** and writes only `<outputDirectory>/.audits/<site>/`.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `url` | string | yes | The page to audit, usually the home page. `http` or `https` only. |
| `extraUrls` | string[] | no | Up to 3 more pages on the same site. |

What it checks: text contrast, overflowing and covered text, and the default-template looks (`slop-glow`, `card-row`, `uniform-surface`, `intent`) at both sizes; on the phone, sideways scrolling (`horizontal-scroll`), tap targets, a first screen with nothing to tap (`screen-economy`), layout with the reader's text at 20 px (`large-text-overflow`), images without `alt` (`missing-alt`), a missing viewport tag (`missing-viewport`), files that fail to load from the site (`broken-asset`) and the phone load's size and request count (`page-weight`, over 2 MB or 80 requests); then sideways scrolling at 320 px (`reflow`); and at desktop width the same structural pass as the design check: axe-core's WCAG A and AA rules (`a11y-<rule>`, each reported in plain words such as "Hard to use with a screen reader or keyboard"), zoom turned off (`zoom-disabled`), text that breaks under WCAG text spacing (`text-spacing`) and faint field outlines (`non-text-contrast`). Checks that need Feima Design markup (states, flows, sample data, tokens, type scale) don't run. Common cookie banners are hidden before measuring, and the result says so.

**Result:** `status` (`ok`, `partial` when some pages were blocked, or `blocked`), `report` (the `index.html` path), `top` (at most 5 finding groups, ranked by what they cost a visitor, each with a title, where, cost, fix, a developer detail and a crop with the element marked in red; the first crop is attached as an image), `otherGroups`, `pageWeight`, `blocked` and `screenshots`. `audit.json` beside the report keeps every finding. The report lists what was checked and what wasn't measured (SEO, real-user speed, conversion, pages behind a login) and gives no score.

Limits: the same as `extract_feima_design_design_system`. Hidden on the hosted server. See [Audit a website](../guides/site-audit.md).

## Beyond the prototype


### inspect_feima_design_reference_video

Measures a reference video the user attached, so a film can be built from [measured timing instead of guesses](../guides/export-animations.md#start-from-a-reference-video). Uses the installed ffmpeg. Hidden on the hosted server.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `video` | string | yes | Workspace path of the video: `.mp4`, `.mov`, `.m4v`, `.webm` or `.mkv`, up to 200 MB and 180 seconds. |

It writes `.open-design/.references/<referenceId>/`: `facts.json` (duration, size, fps, whether there is sound, and the shot cuts in seconds from ffmpeg's scene detection), `frames/` (up to 24 frames at least 0.4 s apart: one early in each shot, then an even grid), `contact.jpg`, `audio.wav` when the video has sound, and `MOTION.draft.md`: a first [motion document](../guides/export-animations.md#the-films-motionmd) with one shot per cut, each marked observed, for the agent to finish and save as the film's `MOTION.md`.

**Files only.** A YouTube, Vimeo, TikTok or other video-site link is refused with `link` and nothing is written: ask the user to download the video and attach the file. The soundtrack is someone else's work; the rules say to use it only when the user confirms they own it or may use it.

**Result:** the facts as text, the `referenceId`, and the contact sheet as an image. Errors: `link`, `invalid-args`, `not-found`, `unsupported` (another extension), `too-large`, `too-long`, `not-video`, `no-ffmpeg` or `probe-failed`. Pass `referenceId` to [`prepare_feima_design_brief`](#prepare_feima_design_brief) and [`check_feima_design_artifact`](#check_feima_design_artifact).

### compare_feima_design_before_after

Writes a before/after page for a [redesign](../guides/redesign-a-website.md#show-the-owner-before-and-after) with a base screen. **It changes nothing in the design.** Hidden on the hosted server. Hidden on the hosted server.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | one of | One redesigned page. Writes `<name>.before-after.html` beside it. |
| `collectionId` | string | one of | Every page of a redesign planned as a flow, one section each. Writes `before-after.html` in the collection's folder. |
| `summary` | `{ text, cites }[]` (≤ 3) | no | Lines for the top of the page, each at most 160 characters and citing the ids of the fixed findings it rests on. A line that cites nothing, an unknown id or a finding that isn't fixed is left out and returned in `rejectedSummary` with the reason. |

For each page with a base screen it shows the old page and a fresh capture of the design at desktop (1440×900) and phone (390×844) sizes, with a drag slider, a side-by-side view, both full pages and both capture times. The phone "before" is the audit's phone screenshot (or the extraction's) when there is one.

When the site was [audited](#audit_feima_design_site), each problem the audit found on that page is run again on the design with the same check at the same size: **fixed** only when it passes, otherwise **still open**. Contrast shows the old and new ratio of the same text when it is still on the page (`"Book a table" 1.43:1 → 6.84:1`). Page weight is **not re-checked**, since the design isn't served the way the site is. When the site wasn't audited, the page wasn't part of the audit or the audit found nothing there, the page says which, and lists the checks that find nothing on the new design. Every `data-od-copy-edit` element is listed with its original.

The base screen is traced to its old page through the origin recorded beside it in `.open-design/.bases/` (base screens stored before this was recorded can't be paired, and the page says so). A base screen older than 30 days gets a note.

**Result:** `status` (`ok`, `no-base` with how to store one, `no-browser` or `invalid-args`), `page`, per page the findings with `status`, `before` and `after`, the copy edit count and notes, `summary`, `rejectedSummary` and `next`. The page is one self-contained HTML file, registered as its own design (`metadata.beforeAfter`), so [`export_feima_design_artifact`](#export_feima_design_artifact) makes a PDF with one page per screen and [`publish_feima_design_artifact`](#publish_feima_design_artifact) publishes it. A flow's [site export](../guides/share-and-publish.md) includes `before-after.html` and links to it from the map. A redesign with the concept band carries it on this page too.

### showcase_feima_design

Builds a [showcase](../guides/showcase-your-designs.md): one page that presents 1 to 6 designs to people who look at them, each live in a frame with a desktop/phone switch, and its [interaction moments](../guides/interaction-moments.md) as numbered hotspots and play buttons. **It changes nothing in the designs.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPaths` | string[] (1–6) | one of | The designs to show, in order. Seven or more are refused with a message to pick six. |
| `explorationId` | string | one of | An [exploration](../guides/explore-directions.md)'s directions. |
| `collectionId` | string | one of | A flow's or a redesign's screens. Each frame can still follow links to the others. |
| `preset` | `team-review` · `demo` · `client-pitch` | no | Default `team-review`: each design's latest check (errors, warnings and the top three findings), its version and, when a showcase of the same `name` was built before, whether it is new, changed or unchanged since. `demo`: a full-screen button per design and "Play all moments"; no check details or file names. `client-pitch`: the site's top [audit](#audit_feima_design_site) findings and, under each concept, the ones its [before/after page](#compare_feima_design_before_after) shows fixed (when both exist), the `agency` header, "Concept N" labels and the closing `question`; no badge unless `badge` is true. |
| `title` | string | no | The page title. Default: from the designs. |
| `name` | string | no | The folder: `<outputDir>/showcase/<name>/`. Default: from the title. Building with the same name again replaces the copy and keeps a published link's address. |
| `notes` | `{ [entryPath]: string }` | no | A short note per design, shown under its title. |
| `agency` | `{ name?, logo?, contact? }` | no | `client-pitch`: the header. `logo` is a workspace image path, copied into `media/`. |
| `question` | string | no | One closing question. `client-pitch` default: "Which of these should we take further?" |
| `badge` | boolean | no | The "Made with Feima Design" badge. Default: the host's badge setting for `team-review` and `demo`, off for `client-pitch`. |

The tool copies each design's folder into `showcase/<name>/designs/<slug>/` the way the [hosted viewer](../guides/share-and-publish.md) does (no `exports/`, hidden files, manifests or files over 50 MB), fills in shared fragments, and copies files a page references outside its folder into `_shared/`. Designs sharing a folder (an exploration's directions, a flow's screens) share one copy. Moment clips already recorded are copied into `media/` and linked beside each play button. The page carries `noindex`, prints its build time and each design's version (a hash of its page), and plays moments only when it is served (a preview, a hosted link or the viewer); opened as a file, the play buttons say so and link the clip.

**Result:** the page path, per design its moments, change and fixed findings, the audit's top findings for `client-pitch`, and notes: designs without moments (offer to add them), a pitch with no audit (on the hosted server, where sites can't be audited, the concepts are shown without "before" findings), a folder over 100 MB. The page is registered as its own design (`metadata.showcase`, `supportingFiles` `designs` and `media`), so:

- [`export_feima_design_artifact`](#export_feima_design_artifact) with `format: "pdf"` writes `exports/<name>.pdf`: A4 landscape, a cover, one section per design with desktop and phone stills and each moment's key frame and clip name, and the closing question. `format: "email"` writes `exports/<name>-cover-note.txt` (subject, two or three lines, the live link if the showcase was published or a note that the PDF is attached, and the question); the kit never sends email. `format: "gif"`/`"mp4"` with `moments: "all"` records the clips of every design.
- [`publish_feima_design_artifact`](#publish_feima_design_artifact) picks the channel by host when no `provider` is given: on the hosted server, the viewer link (the page and its copied designs under one link); on Claude Code and Claude Desktop, a private Claude artifact with every design inlined when it fits the 16 MB limit (otherwise it refuses and offers the PDF, clips or a hosted link); elsewhere (VS Code, ChatGPT desktop), the PDF and clips first, with a temporary or own-hosted link offered. A showcase of concepts keeps the warning against posting it publicly.

### import_feima_design_canvas

Imports a [Claude Design canvas](../guides/showcase-your-designs.md#designs-from-claude-design) as kit designs, so checks, [moments](../guides/interaction-moments.md), showcases and exports work on them. MCP only (it needs the agent's Artifact tool to read the canvas). **It never changes the canvas.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `folder` | string | yes | The workspace folder where the agent saved the canvas: `canvas.json` (or `project/canvas.json`), each artboard's `.dc.html`, any component a `<dc-import>` names, and each `/_blob/<id>` upload as a file named by its id. |
| `url` | string | yes | The canvas's claude.ai link, recorded as each design's source. |
| `name` | string | no | The folder under `<outputDir>/imports/`. Default: from the canvas title. |

Each artboard becomes `imports/<canvas>/<artboard>.html`: `{{holes}}` filled from its `data-props` defaults and its `renderVals()` (run without network or host access, at most 1 s; **not run on the hosted server**, where the defaults are used), `<sc-if>`, `<sc-for>` and `<dc-import>` expanded, uploads copied to `uploads/`, and prototype links between artboards rewritten to relative links (`data-od-goto`), so a flow stays clickable. A fixed artboard keeps its width from `canvas.json`; `expand: "fill"` is a fluid page. Several artboards are one collection, in the canvas's order. Each is registered with `metadata.source` `{ kind: "claude-design", url, board, hash, importedAt }`, keeping any moments added since.

**Result:** per artboard its design, `new`, `changed` or `unchanged` (by a hash of its file, on a re-import) and its findings; designs whose artboard is gone (kept); suggested moments along the prototype links, ready to pass to `register_feima_design_artifact`; and findings: `import-partial` (an unknown canvas element, a component not in the folder, a hole with no value, a `renderVals()` that failed: the artboard is still imported), `import-upload-missing` (shown as a labelled placeholder; read it and import again) and `import-format-unknown` (the canvas format's release hasn't been checked with the importer).

### import_feima_design_canva_design

Rebuilds a Canva design (or a public template the person customized into their own design) as kit designs, so it can be steered, resized, explored, filled per spreadsheet row, exported or put in Claude Design. See [Remix a Canva design](../guides/integrations.md#remix-a-canva-design). Two stages, through the agent's own Canva connector; **the kit never signs in to Canva and never changes the design.** MCP only.

1. Called with `link` (or `designId`), it returns `Status: needs-canva-read` and the steps: read the design's metadata and pages, read each page's structure with `read-design` and `open_transaction: true` and cancel that transaction at once (`edit-design` with `finalize: "cancel"`, never a commit), read the image assets' owners with `get-assets`, export PPTX (font names and full-size pictures) and PNG (the reference). A public template link returns the template as a link to click and asks the person to use "Customize this template" and send the new design's link; where the agent can click the person's browser tab (a side panel), it offers to click the button itself, once, and goes on only after a yes; a brand template id makes a design from it only once the person agrees.
2. Called again with what those returned, it rebuilds each page.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `link` | string | no | The Canva design link (`canva.com/design/…`, a share link, `canva.link/…`) or a public template link. |
| `designId` | string | no | The design id, when there is no link. |
| `brandTemplateId` | string | no | A brand template's id: a design is made from it only once the person agrees. |
| `designMetadata` | object | no | Second call: the design's metadata as the connector returned it (title, owner, page count, design types). |
| `pages` | array | no | Second call: up to 10 `{ number, content }`, `content` being the page object from the transaction read, unchanged. |
| `assets` | array | no | Second call: `{ id, ownerTeamId?, name? }` per image asset, from `get-assets`. An asset owned by another team than the design's owner is Canva stock media. |
| `pptx` | object | no | Second call: the PPTX export as `{ fileUrl }` (Canva's export host only), `{ path }` (workspace, not on the hosted server) or `{ data }` (base64). |
| `pngs` | array | no | Second call: `{ page, fileUrl? , path?, data? }` per page, the PNG export. |
| `name` | string | no | The folder under `<outputDir>/imports/canva-<name>/`. Default: from the title. |
| `asDeck` | boolean | no | One deck with a slide per page. Default: a presentation with more than one page. |
| `check` | boolean | no | Compare the rebuild with the PNG export in a browser. Default `true`. |

Each page becomes a fixed-size HTML design at Canva's sizes, positions, rotation, colours and text (font size, weight, line height, letter spacing, alignment, lists), with pictures from the PPTX export placed at Canva's crop. Fonts Canva doesn't hand over get Google Fonts stand-ins (Extenda → Big Shoulders Display, Canva Sans and Aileron → Inter…), listed in the reply and in `metadata.fonts`. Several pages share one collection; a presentation becomes one deck. The manifest records `metadata.size` and `metadata.origin` `{ kind: "canva", designId, link, pages, readAt, hash, pageHashes?, stockMedia? }`, so importing again reports each page `new`, `changed` or `unchanged`.

**Result:** the designs, the font stand-ins, a licence line when there is stock media, findings (`import-pptx-missing`, `import-pptx-pages`, `import-png-missing`, `import-font-unknown`, `import-flattened` for parts taken from the PNG, `import-fidelity` with the share of the page that matches the PNG and the elements that differ most), then the structure pass to do before remixing (named regions with `data-od-id`, slots with `data-od-field`, nothing visible changed).

Licence guards: a design holding Canva stock media can't be saved as a template ([`save_feima_design_template`](#save_feima_design_template) refuses it), and a public link ([`publish_feima_design_artifact`](#publish_feima_design_artifact) with a hosting provider) or a shop listing ([`publish_feima_design_artifact_to_shop`](#publish_feima_design_artifact_to_shop)) gets a licence note.

### import_feima_design_file

Rebuilds a design file as kit designs that keep their layout, so check, [steering edits](../guides/steer-a-design.md), other sizes and exports work on it. The file can be a PowerPoint (`.pptx`, `.potx`), a PDF, an SVG, or a picture (PNG, JPEG, WebP), including a Canva download made without the Canva connector. See [Rebuild a design from a file](../guides/import-a-design-file.md). The format is read from the file's bytes, not its name. An HTML file goes to [`import_feima_design_claude_artifact`](#import_feima_design_claude_artifact), and a Canva design link to [`import_feima_design_canva_design`](#import_feima_design_canva_design). MCP and VS Code (path only).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `path` | string | no | Workspace-relative path of the file. In a chat without a folder, save the attachment first with [`write_feima_design_file`](#write_feima_design_file); for a picture the model can only see (pasted or made in the chat), use [`request_feima_design_upload`](#request_feima_design_upload). |
| `data` | string | no | The file as base64, with `fileName`. |
| `fileName` | string | no | With `data`: the file's name (folder and title). |
| `fileUrl` | string | no | A Canva export link (Canva's export host only). |
| `pages` | array | no | Pages or slides to import (1-based). Default: all; a PDF: the first 20. |
| `name` | string | no | The folder under `<outputDir>/imports/file-<name>/`. Default: from the file name. |
| `asDeck` | boolean | no | One deck with a slide per page. Default: `true` for a PowerPoint with several slides. |
| `reference` | array | no | `{ page?, path?, data? }` per slide: a PNG to check a PowerPoint rebuild against. |
| `rebuilds` | array | no | The picture route's second call: `{ page?, html, crops? }` per picture or scanned page; `crops` are `{ name, x, y, w, h, type? }` in page px, saved as `assets/<name>.png` (or `.jpg`). |
| `usesCanvaPhotos` | boolean | no | A Canva download: the person's answer to whether it uses Canva library photos or graphics. |
| `check` | boolean | no | Compare the rebuild with the original in a browser. Default `true`. |
| `entryPath` | string | no | With `ownership`: a design imported from a file, to record the answer on. |
| `ownership` | string | no | With `entryPath`: `own`, `licensed` or `not-mine`. |
| `file` | object | no | ChatGPT only: the attached or generated file, `{ download_url, file_id, mime_type?, file_name? }`, filled in by ChatGPT (`openai/fileParams`). The kit downloads it (HTTPS, at most 20 MiB) to `<outputDir>/imports/uploads/`. |
| `plateFile` | object | no | ChatGPT only: the clean plate as an attached or generated file, same shape as `file`. |
| `cleanPlate` | object | no | Picture route: `{ page?, path?, data?, source? }`, the same picture with its text removed, as a workspace path or base64; `source` is `editor` (ChatGPT, Gemini or another image editor) or `canva`. |
| `plateFill` | array | no | Picture route, with no editor or Canva at hand: `{ page?, x, y, w, h }` text boxes in page px; the kit fills each from its surroundings where the art is plain. |
| `generator` | string | no | Picture route: `chatgpt`, `gemini`, `other` (another image model), `not-ai` (a photo, scan, screenshot or export) or `unknown`, the person's answer when the file doesn't name its maker. |

How each format is read:

- **PowerPoint:** every shape at its own position and size, with group transforms, rotation and flips. Text keeps its runs, fonts, sizes, colours, alignment, spacing and bullets. Placeholder positions and styles come from the slide layout and master, theme colours and fonts are resolved, and the master's own shapes are drawn. Pictures keep their crop. Tables, speaker notes (`<aside class="notes">`) and common preset shapes are kept. Charts, SmartArt, video and shapes it can't draw are cut from the reference (`import-flattened`), or shown as labelled placeholders when there is no reference.
- **PDF:** read with pdf.js (Apache-2.0) in the kit's browser, never in Node. Text items are regrouped into lines and paragraphs, with the colour read from the pixels the text adds. Pictures become files at their boxes, and the rest of the drawing is one picture beneath them. Embedded font files are never extracted. A page with no text layer (a scan) goes the picture route.
- **SVG:** scripts, event handlers, `foreignObject`, embedded pages and outside references are removed (`import-svg-cleaned`), and embedded pictures move to `assets/`. `<text>` stays text, and top-level groups get `data-od-id` and `data-od-name`. An SVG with no text and many paths gets `import-outlined-text`.
- **Picture or scanned page:** the reply is `Status: needs-visual-rebuild` with each page's size, the picture's colours and the steps. The agent writes the page (root `data-od-import-page`), names crops of the original for photos and art, and calls again with `rebuilds`. Scripts and outside pictures in that HTML are removed. The design is marked `origin.approximate`.
- **Picture with a clean plate:** in any picture (a poster from Gemini's Nano Banana, ChatGPT or another image model, a screenshot, a photo of a printed flyer) the words are painted onto the art. With `cleanPlate`, `plateFile` or `plateFill`, the kit lines the plate up with the picture, measures each line of text it removed (box, ink colour, stroke weight) and lists them in the steps, and saves the plate as `assets/plate-<page>.png` for the agent to use as the page's background (`<img class="od-plate">`), so painted-in words never show under the live text. A plate that changed more than the words is `plate-drift` (2 to 8% of the rest of the picture moved) or refused as `plate-redrawn` (over 8%, or a changed area too large to be text). `plateFill` leaves boxes on detailed art alone (`plate-fill-busy`). Without a plate, the steps say where to get one. The reply then names the picture's maker (read from its C2PA content credentials, or asked once and recorded from `generator`), says to keep any visible watermark from an image model, gives the print size at 150 and 300 ppi (`plate-print-size`), and offers a refine round in the design system after the structure pass. See [Refine a poster you already have](../guides/import-a-design-file.md#refine-a-picture-of-a-design).

Each page becomes a fixed-size design (several pages: one collection; a PowerPoint: one deck). The manifest records `metadata.size`, `metadata.fonts` and `metadata.origin` `{ kind: "file" | "canva-file", format, file, sha256, pages, importedAt, hash, pageHashes?, approximate?, canvaPhotos?, ownership? }`, so importing the same file again reports each page `new`, `changed` or `unchanged`. A PowerPoint or PDF made by Canva is `canva-file`: the reply asks once whether it uses Canva photos, and `usesCanvaPhotos: true` turns on the Canva licence guards.

**Result:** the designs, the font stand-ins (Calibri → Carlito, Times New Roman → Tinos…), and findings. The findings are `import-name-mismatch`, `import-reference`, `import-flattened`, `import-svg-cleaned`, `import-outlined-text`, `import-crop`, `import-rebuild`, and `import-fidelity`, which gives the share of each page that matches the original's render and the parts that differ most. Then come the picture route's steps when any page needs them, and the structure pass to do before remixing.

The origin also records `plate { source, drift, blocks }` and `generator { name, from }` for a rebuilt picture.

Ownership guard: before a design from a file is published on a public link ([`publish_feima_design_artifact`](#publish_feima_design_artifact) with a hosting provider) or a shop ([`publish_feima_design_artifact_to_shop`](#publish_feima_design_artifact_to_shop)), the reply asks whether the person owns it. [`save_feima_design_template`](#save_feima_design_template) refuses until the answer is recorded, and refuses `not-mine`.

### request_feima_design_upload

Gives the person a way to hand the kit a picture or design file it can't read from the chat: a pasted image, or one made in ChatGPT or Gemini that the model can only see. On the hosted server the reply is an upload page link (signed, valid 30 minutes, pictures only) where they drop the picture and, for an AI-made poster, its text-free version; the files land in `.photo-uploads/design-<name>/`. Locally it creates `<outputDir>/imports/uploads/` and returns that folder to save into. Not needed in ChatGPT (pass `file` to [`import_feima_design_file`](#import_feima_design_file)) or when the file is already in the workspace. MCP only.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `name` | string | no | A short name for what is coming, e.g. `summer-poster`. |

### list_feima_design_uploads

Lists files waiting to be imported, newest first, with their workspace paths: the upload page's design sets on the hosted server, the local upload folder, and ChatGPT files saved by [`import_feima_design_file`](#import_feima_design_file). **It takes no arguments and writes nothing.** MCP only.

### get_feima_design_design_system_files

Returns a built-in design system's files as text: `DESIGN.md`, `tokens.css` and, where it has one, `tokens.override.css`. For an agent that builds in its own sandbox (the serverless Claude plugin) and needs the files beside the design. Read-only; also served by the hosted catalogue at `/catalogue/mcp`.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `id` | string | yes | The design system id from [`list_feima_design_design_systems`](#list_feima_design_design_systems). |
| `include` | string[] | no | `["components"]` adds `components.html`, the brand's reference component sheet (about 17 KB), where the system has one. |

A community design system (`community-ds:<name>`, listed in the `Community` category while the gallery is live) returns its `DESIGN.md` and `tokens.css`, downloaded from the gallery and checked against its index, with `community` naming its creator and licence.

**Result:** `{ id, name, summary, format, problems?, componentSheet?, files: [{ path, text }] }`. `format` is `design-md-spec` when `DESIGN.md` has Google DESIGN.md front matter, otherwise `design-md-prose`; `problems` lists what its tokens got wrong; `componentSheet` is `available` or `included` when the system has a sheet.

### get_feima_design_example_files

Returns a remixable example's page and its text assets (HTML, CSS, JS, SVG, data) with its starting brief, so an agent working in its own sandbox can copy and adapt it. Files that aren't text, or past 400 KB in one answer, are listed in `notIncluded`. The example's recipe (`SKILL.md`) is not included. Read-only; also served by the hosted catalogue.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `skillId` | string | yes | An entry with `remixable: true` from [`list_feima_design_skills`](#list_feima_design_skills). |

**Result:** `{ skillId, name, entry, examplePrompt?, files: [{ path, text }], notIncluded? }`. A [community design](../guides/community-designs.md) has `community: { creator, licence, page, notice, credit }` and `creatorBrief` instead of `examplePrompt`; `credit` is the line to keep with a copy.

### sync_feima_design_folder

ChatGPT on the hosted server only: keeps a design folder in ChatGPT's Python sandbox (`/mnt/data/feima/<design>/`) in step with the hosted project, which checks, renders and exports it. Listed to no other client. The agent lists its folder by hash; the server answers with the files it needs, and the agent sends those as one zip (through `openai/fileParams`, fetched in the same call and only from ChatGPT's file host, `*.oaiusercontent.com`) or as inline text. The sandbox wins a conflict, and the server's version comes back marked `conflict` so comments can be merged. `exports/` and `.checks/` are never taken up; new exports come down as download links. [`check_feima_design_artifact`](#check_feima_design_artifact), [`show_feima_design_artifact`](#show_feima_design_artifact) and [`export_feima_design_artifact`](#export_feima_design_artifact) say how long ago the folder was synced. A bundle is at most 40 MB, zipped or unpacked, and must keep the project within its file and size limits.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `design` | string | yes | The design folder name, as [`use_feima_design_managed_workspace`](#use_feima_design_managed_workspace) opened it. |
| `files` | array | yes | Every file in the sandbox folder: `{ path, sha256, size? }`, paths relative to the design folder. |
| `bundle` | file | no | A zip of the files the last answer asked for (ChatGPT fills in `download_url` and `file_id`). Entries may sit under a top folder named like the design. Any entry that is absolute or leaves the folder refuses the whole bundle. |
| `inline` | array | no | Small text files as `{ path, text }` instead of a bundle. |
| `deleted` | array | no | Paths removed from the sandbox on purpose; the server removes them too. |

**Result:** `need` (paths to send next), `changedHere` (what the server changed since the last sync: text inline up to 200 KB per answer, other files as download links, `conflict: true` for a file changed on both sides), `missingHere` (files the server has and the sandbox doesn't, for example after a sandbox reset), and `written` and `deleted`. The agreed hashes are kept in the design folder's `.feima-sync.json`.

### import_feima_design_claude_artifact

Imports a page made in Claude as one design, so check, preview, [steering edits](../guides/steer-a-design.md) and exports work on it, and records where it came from. See [Pages from Claude](../guides/showcase-your-designs.md#pages-from-claude). **It never fetches or changes anything on claude.ai.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `kind` | string | yes | `artifact`: a Claude artifact (a page or a React component) the agent read with its Artifact tool and saved in the workspace (MCP only). `export-zip`: the HTML ZIP from Claude Design's Export menu, in any host. `html`: an HTML file (or React component) from Claude with no link. VS Code offers `export-zip` and `html`. |
| `path` | string | yes | Workspace path of the saved file (`.html`, `.jsx`, `.tsx`) or the ZIP. On the hosted server, write it first with [`write_feima_design_file`](#write_feima_design_file) (a ZIP as base64, at most 5 MiB). |
| `url` | string | for `artifact` | The artifact's `https://claude.ai/...` link, recorded only. |
| `name` | string | no | The folder under `<outputDir>/imports/`. Default: from the page title, the component's name, the link or the file name. |
| `flatten` | boolean | no | Render the page once in the kit's browser and save it without scripts (no `<script>`, no inline handlers). For print, email and offline use; buttons and animation stop working. Default `false`. |
| `inspect` | boolean | no | `export-zip` only: list every page in the ZIP (title, main / other design / print, phone or wide, responsive or not) and import nothing. The skills call it first for every ZIP. |
| `main` | string | no | `export-zip` only: the page to make the main design. Default: `index.html`, a page named for desktop, else the largest page not named for a phone. |

What it does with each input:

- **HTML** is kept as it is: inline `data:` images and fonts move into `assets/` files (one file per distinct image), the `<title>` and `lang` stay, and a charset and viewport are added when missing.
- **A React component** (`.jsx`, `.tsx`, or a file that exports a default component) is wrapped in a runnable page: an import map to pinned jsDelivr builds (React and ReactDOM 18.3.1, `lucide-react` 0.383.0, `recharts` 2.12.7, `lodash` 4.17.21, `d3` 7.9.0, `three` 0.128.0, `mathjs` 12.4.2, `papaparse` 5.4.1, `chart.js` 4.4.1), Babel standalone 7.26.4 compiling the component in the page, and the Tailwind CDN 3.4.1 for its class names. The original file is kept beside it. Rendering needs network access, like three.js designs; `flatten` gives a page that doesn't. An import the kit doesn't map (shadcn's `@/components/ui/*`, `@/lib/utils`, the artifact's own files, other libraries) renders as a plain stand-in marked `data-od-missing`, so the page still shows, and is named in an `import-partial` finding.
- **An export ZIP** is unpacked into the import folder: entries whose path would leave it and symbolic links are skipped and reported, at most 100 MB and 2,000 files, only page, style, script, image, font and media files are kept, and a single top folder is dropped. The main page (`main`, else `index.html`, a page named for desktop, else the largest top-level page not named for a phone, reported) becomes the design. Every other top-level page (a phone version, more screens) becomes its own design, and all of them share one collection (`claude-export-<name>`), so the preview and showcases keep them together; a page named for a phone, or with its body fixed at a phone width, is marked `viewport: "phone"`. A page with "print" in its name is kept beside the main design as the print version.

The design is registered as kind `html` with `metadata.source` `{ kind: "claude-artifact" | "claude-design-export", url?, importedAt, sha256, file, react?, flattened?, printPage? }`. Importing the same link again, or a file with the same content, updates the same design (comments and checks kept) and reports `unchanged` or `changed`; a ZIP or file without a link is also matched by its folder name.

**Result:** the design's entry path, `new`, `changed` or `unchanged`, the original component or print page when there is one, and findings: `import-partial` (an unmapped import, or a Claude-only call: `window.claude.complete`, `window.fs.readFile`, `window.storage`), `import-remote` (files the page loads from other sites), `import-blocked-host` (hosts Claude's artifact viewer blocks, so the page may have looked different there), `import-unsafe-path` (skipped ZIP entries), `import-format-unknown` (the export's page names weren't recognised), `import-not-responsive` (a desktop page with a separate phone version and no responsive CSS, so its phone-size check shows it squeezed) and `import-flattened`. With no design system active, the reply suggests taking one from the imported page with [`extract_feima_design_design_system`](#extract_feima_design_design_system) (`sources: [{ kind: "html", path }]`).

### get_feima_design_portfolio

Reads the [portfolio](../guides/portfolio.md#the-portfolio): the owner, the portfolio style and every project in order with its privacy level, number of assets and what it still lacks for a case study. **It changes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `project` | string | no | A project slug: returns that project's facts and every asset (id, file, size, privacy, alt text and whether it is still a draft, redaction boxes). |

### save_feima_design_project

Saves to the portfolio in `<designs folder>/portfolio/`. It is the only way the library's facts change; [`write_feima_design_file`](#write_feima_design_file) refuses that folder, and no design can be registered inside it. Fields you pass replace the stored ones; fields you leave out stay. The reply lists what the project still lacks, for the agent to ask the designer about.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `owner` | object | no | The designer: `name`, `role`, `location`, `bio`, `email`, `links` (`[{ label, url }]`). |
| `style` | string | no | A design system id to use as the portfolio's look, or `""` to clear it. Refused when no such design system exists. |
| `order` | string[] | no | Project slugs in the order the designer wants them. Projects left out keep their place after these. |
| `project` | object | no | One project. `slug` picks an existing one; a new one is named from its `title` and needs `title`, `role` and `privacy` (`public`, `unlisted` or `internal`). Other fields: `company`, `client`, `team`, `dates` (`{ start, end }`, YYYY, YYYY-MM or YYYY-MM-DD, `end` may be `now`), `platforms`, `problem`, `constraints`, `decisions` (`[{ choice, rejected, why, tradeOff }]`), `outcomes` (`[{ text, value, source }]`), `links` (`[{ kind, url, label }]`, kind `live`, `prototype`, `write-up` or `other`), `tags`, `designs` (entry paths of kit designs made for it). |
| `assets` | object[] | no | Edits to the project's imported assets (with `project: { slug }`): `{ id, alt, confirmAlt, caption, privacy, redactions, device, assetKind, remove }`. |

Rules it enforces:

- **Every outcome has a source.** `measured` (shown as written), `estimated` (shown with "about") or `qualitative` (no number allowed). An outcome without one is refused, so the agent asks instead of guessing.
- **An asset can't be looser than its project.** `privacy: null` gives an asset back the project's level. Making a project stricter drops its assets' looser levels.
- **Alt text is a draft until confirmed.** Alt text the agent writes is stored with `altDraft: true`; `confirmAlt: true` (with or without new `alt`) records the designer's confirmation.
- **Redaction boxes** (`[{ x, y, width, height, note }]`, from 0 to 1 in the image's own coordinates; `[]` clears) are baked into a redacted PNG and every WebP width in a browser, so no output can show what a box covers. Without a browser the asset is marked and no output will use it until its copies are made. GIFs and videos can't be redacted.

### import_feima_design_work

Brings the designer's own work into a library project. Save the project first. Every image loses its camera, location and editing metadata (JPEG EXIF, XMP and IPTC, PNG text and time chunks, WebP EXIF and XMP), keeps one original, and gets WebP copies 800, 1400 and 2800 px wide (no wider than the original) when a browser is available. GIFs are kept as they are so their animation survives. Videos keep their own metadata, and the reply says so.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `project` | string | yes | The project slug. |
| `sources` | object[] (≤ 20) | yes | What to import, each with a `kind` and the fields below. |

Each source also takes `name` (for the asset id), `alt` (the agent's draft), `caption`, `assetKind` (`screen`, `photo`, `video`, `design`, `other`), `device` (`iphone`, `android`, `ipad`, `browser`, `macbook`) and `privacy` (stricter than the project's).

| `kind` | Fields | What it imports |
|---|---|---|
| `file` | `path` | A PNG, JPEG, WebP, GIF or MP4 in the workspace (25 MB per image, 100 MB per video). |
| `data` | `data`, `name` | An image as base64, for files the person attached in a chat. |
| `url` | `url`, `fullPage` | A live page captured at desktop (1440 wide, 2x) and phone (390 wide, 3x), first screen unless `fullPage`. Public addresses only. Hidden on the hosted server. |
| `design` | `entryPath`, `fullPage` | A kit design captured the same way; its entry path is added to the project's `designs`. |
| `figma` | `url`, `data` | A Figma frame (a link with `node-id`) as a picture: downloaded with the Figma token when one is set, or pass the Figma connector's `get_screenshot` image as `data`. Without either, the reply gives those steps. |

Images under 1600 px wide are flagged (Dribbble's minimum). The reply includes a small copy of each image so the agent can draft alt text, then save it with `save_feima_design_project`.

### save_feima_design_portfolio_target

Saves a [tailored version](../guides/portfolio.md#tailored-versions) of the portfolio, a **target**, as `portfolio/targets/<slug>.json` in the designs folder: one job, client, school or promotion. Targets only pick, order, limit and restrict; the site, PDF, deck and image set are the same recipes, built with `portfolio: { target }` in [`prepare_feima_design_brief`](#prepare_feima_design_brief).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `target` | object | yes | `slug` picks an existing target; a new one needs `name` and `kind` (`job`, `client`, `school`, `promotion`, `general`, `review`). `notes` (the pasted ad, brief, school rules or criteria, up to 20,000 characters), `projects` (library slugs in order), `ceiling` (`public`, `unlisted`, `internal`; default `public`, promotion `internal`), `outputs` (`site`, `pdf`, `deck`, `images`), `coverNote`, `limits` `{ pdfMB, imageMB, pieces, pdfPageSize: a4 · letter · 16:9 }` (defaults: job, client and general PDF 10 MB; school image 5 MB and PDF 10 MB; promotion none; `null` clears one), `criteria` (promotion: a list, or lines; taken from `notes` when left out) and `client` `{ site, concept, beforeAfter }` (entry paths of the redesign concept and before/after page for a "For you" section) and `review` `{ community, questions (at most 3), notWanted, labels }` (a [review round](../guides/portfolio.md#a-community-review-round): where it is posted, what the designer wants answered and doesn't, and a neutral label per project slug such as "Grocery company, 2025"; default ceiling `unlisted`, output `site`). Fields you pass replace the stored ones. |

**Result:** text: the saved target with its limits; the projects in order, each one stricter than the ceiling marked; a **suggested order** of the library's projects from the notes, with the words and two-word phrases each matched (phrases count double; library order breaks ties), to show the designer, not to apply silently; the projects the ceiling leaves out; for a promotion, each criterion with the projects that show it, or "no evidence yet"; and what the ceiling allows (internal: files only; unlisted: a Claude artifact, or a host where the designer adds a password).

**Errors:** no library, a new target without `name` or `kind`, an unknown project slug, more than 12 projects, a limit out of range, `client` on a non-client target or naming a missing file, an `internal` target with a `site` output, `review` on a non-review target, and more than three review questions (the message lists them, so the agent asks which three to keep).

**Review versions.** A `review` target's brief adds an **Anonymise this version** part (each name, email, profile link, employer, client and live link from the library, with its neutral label: the designer's from `review.labels`, else "Company A, 2025") and a **review-post.md** part (context, the questions, the feedback not wanted, the link). The check reports `review-anonymity` errors for any of those left in the page's text, alt text, file names, `<title>`, meta and Open Graph tags or link targets, and publish refuses the version until they are gone. Faces and logos inside pictures aren't detected: redaction boxes are the fix.

**Privacy ceiling.** A design built for a target records it in `metadata.portfolio.target`. [Export](#export_feima_design_artifact) (every file format) and [publish](#publish_feima_design_artifact) (every provider) read the library ids on the design, and on every page of its collection (`data-od-project`, `data-od-case-study`, `data-od-asset`), and refuse an output holding a project or picture stricter than the ceiling, naming each one and its page (`privacy-ceiling`). An internal target is never published. A portfolio design with no target uses the ceiling `unlisted`, so internal work never leaves. A copied picture without its id isn't seen, so the check reports `portfolio-untagged-image` for it.

**PDF size.** A deck exported as PDF with `maxBytes` is first assembled at full quality; if it is over, its slides are saved as JPEG at qualities 90 down to 40 until it fits, keeping every page. If it is still over at 40, nothing is written and the export fails (`over-budget`) naming the three heaviest slides. Slides with `data-od-piece` exported as images are named from the piece's title.

### import_feima_design_comments

Records comments from outside the kit as open comments in a design's comment file (`<entry>.comments.json`), so [`get_feima_design_artifact`](#get_feima_design_artifact) lists them in `openComments` and `resolvedCommentIds` on registration resolves them like any other. Nothing is fetched: the agent passes what the designer pasted or what it read.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The design; for community feedback on a site, its home page. |
| `source` | `"community"` \| `"claude-artifact"` | yes | `community`: feedback pasted from a portfolio review (Reddit, a Discord, Dribbble). `claude-artifact`: threads on the design's Claude artifact. |
| `artifactUrl` | string | for `claude-artifact` | The artifact the threads are on; stored as each comment's `threadUrl`. |
| `comments` | object[] (≤ 100) | yes | `{ text, externalId?, author?, page?, anchor? { selector, text, odId }, createdAt?, threadUrl? }`. `externalId` is required for artifact threads; community points get one from their page and text. `page` (community) is the entry path of the page the point is about, in the design's collection. |

**Result:** text: per page, the comments added (open) and those already imported (their status kept); the points whose `page` isn't in the collection, attached to the home page (the collection's `index` screen); and, for community feedback, the follow-up step (a before/after page and a "what changed" post).

**Errors:** an unknown `source`, no artifact at `entryPath`, `claude-artifact` without `artifactUrl` or an `externalId`, an empty point, a point over 4,000 characters, and more than 100 comments.

### port_feima_design_artifact_to_app

Composes instructions to rebuild a finished artifact as real, idiomatic code in the workspace's own app. **It writes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The artifact to promote. |
| `targetComponentPath` | string | no | Where the new component should go. A suggestion is returned when omitted. |
| `referenceComponentPath` | string | no | An existing component to follow as the pattern. The agent finds one when omitted. |

**Result:** `{ instructions, suggestedTargetComponentPath }`. Routing and navigation wiring are left to you. See [Promote to app code](../guides/promote-to-app-code.md).

### prepare_feima_design_component_library

Composes staged instructions to turn one or more reviewed artifacts into a reusable component set in the workspace's React app, on **Material UI themed to Material 3** (`mui`) or **shadcn/ui** (`shadcn`), or in an Expo / React Native app as **React Native components styled with NativeWind** (`nativewind`). **It writes no app code.** The only file it changes is the artifacts' manifests, on the `record` call. See [Build a component set](../guides/component-library.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPaths` | string[] (1–10) | one of these two | Registered artifacts to build the set from. |
| `collectionId` | string | one of these two | Instead of `entryPaths`: every screen of this [collection](../guides/generate-a-design.md#collections). |
| `library` | `auto` · `mui` · `shadcn` · `nativewind` | no | Default `auto`: `nativewind` for any app that depends on `expo` or `react-native` (MUI and shadcn are refused there), else `mui` when the app depends on `@mui/material`, `shadcn` when it has a `components.json` (or Radix and Tailwind). When it can't tell, the result is `needs-choice` and the agent asks once. A library the app doesn't have yet gets an install step the agent asks about first. |
| `outputDir` | string | no | Workspace-relative folder for the components, inside the app. Default: `<app>/src/components/<DesignName>` (`components/` when the app has no `src/`), or the folder an earlier record names. The app is the nearest `package.json` from this folder up. |
| `record` | object | no | Stage 5 only: `{ library, outputDir, themePath, components: [{ name, path, sourceSelectors? }] }`. Writes it as [`metadata.componentLibrary`](artifact-manifest.md#metadatacomponentlibrary) on each artifact and returns a confirmation instead of instructions. At most 60 components and 4 KB. |

**Result:** the instructions, in five stages:

1. **Inventory.** Up to 40 candidates from a scan of the designs: element groups with the same tag and classes seen two or more times, plus every button, input, `nav`, `header`, `footer` and top-level `section`; what several designs share comes first. The agent writes `components.md` beside the first artifact (name, source selectors, variants, props, states) and **stops for the user's approval**.
2. **Theme.** Generated from the artifact's design system (or its own `:root` tokens) by a fixed mapping: a `createTheme` options object for MUI, the `:root` variables (hex and HSL forms) for shadcn. Tokens without a slot are listed with where they could go.
3. **Components** that wrap the library's own ones, take content through props and read every colour, size and radius from the theme.
4. **Gallery:** Storybook stories when the app has Storybook, otherwise one unrouted `ComponentGallery` component.
5. **Check and record:** the app's type check or build, then the `record` call.

When an artifact already records a set for the same library, the instructions switch to **update mode**: they name the existing files, and list recorded components no longer found in the design for the user instead of deleting them.

**Errors**, each prefixed `Component set not prepared (<code>)`: `invalid-args`, `not-registered` (an entry path without a manifest), `unsupported-library` (anything but `auto`, `mui`, `shadcn`), `no-app` (no `package.json`), `unsupported-framework` (the app doesn't depend on `react`; it names what it found), `needs-choice`, `invalid-record`.

**Example (MCP arguments):**

```json
{ "entryPaths": [".open-design/pricing/pricing.html"], "library": "mui" }
```

### preview_feima_design_for_gallery

Shows a design the way the public gallery would, before anything is shared. It packs the page as the gallery would get it, runs the design check and the gallery's checks, and writes a preview page at `<output dir>/gallery-preview/<slug>/index.html`: the card with its type label and Community badge, the design's page, the creator's page and what **Share** gives, beside a **readiness list**. Each line is a rule of [Create for the gallery](../guides/create-for-the-gallery.md): passed, failed with its fix, or not checked yet. **It shares nothing.** The `feima-design-gallery-preview` skill calls it and opens the page in the preview.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The design to preview. |
| `title`, `description`, `kind`, `brief`, `answers`, `critique`, `tags`, `images`, `github`, `slug` | | no | As for [`share_feima_design_artifact_to_community`](#share_feima_design_artifact_to_community). Missing details show as a failed line instead of stopping the preview. |
| `critic` | object | no | `{ verdict, fixes? }` from the design critic. Without it, the second-opinion line is not checked yet. |
| `confirmed` | boolean | no | `true` only after you said the design is yours to share under CC BY 4.0. |
| `skipCheck` | boolean | no | Leave out the design check. |

**Result:** text: ready or not, the preview page's path, and the readiness list.

### share_feima_design_artifact_to_community

Prepares a finished design for the gallery's community section and says how to publish it. It packs the page and only the files it loads in `<output dir>/community-share/<slug>/`, runs the gallery's checks for files, size, picture sources and safety, and returns what would become public plus the steps for a pull request with your own GitHub sign-in. **It publishes nothing itself**, and the steps tell the agent to continue only after your clear yes. Not on the hosted server, which has no access to your GitHub sign-in. See [Share a design](../guides/community-designs.md#share-a-design).

Called with `entryPath` alone, it lists the details it needs.

**A design system** shares the same way (openspec add-community-design-systems): pass the path of its `DESIGN.md`, with `tokens.css` beside it, and `title`, `description` and `github`. It is packed in `<output dir>/community-share/ds-<slug>/` for `community/design-systems/<slug>/`, checked (the two files agree, the colour pairs read, no font files or outside addresses), and used in every app as `community-ds:<slug>` once it is in the gallery.

**A portfolio project** goes on your gallery page the same way (openspec add-creator-story): pass the path of its `project.json` (`<output dir>/portfolio/projects/<project>/project.json`) with `github`. Only a project whose privacy is `public` is packed, with its public pictures whose alt text is confirmed (redacted copies where it has boxes), in `<output dir>/community-share/project-<project>/` for `community/portfolios/<your GitHub number>/<project>/`. It shows as work, all rights reserved, with no remix prompt.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The design to share, or a design system's `DESIGN.md`. |
| `title`, `description`, `brief` | string | to pack | At most 80, 300 and 500 characters. `brief` is what you asked for when it was made. |
| `critique` | boolean | no | True when you ask other creators for critique. The design's page says so, and its discussion opens with the design critic's last verdict on it, which goes with the submission. |
| `makingOf`, `makingOfNote` | boolean, string | no | Show **How it was made** on the design's page: only the kit's records (directions explored and the one chosen, checked edits, review comments addressed, a before/after page, saved versions, the critic's last verdict) and the exploration's contact sheet, with your own note of at most 600 characters. When records exist and `makingOf` isn't set, the result lists them and asks first. |
| `answers` | integer | no | The number of the gallery brief it was made for: a "Design wanted" issue, listed on the gallery's [Wanted page](https://gallery.feimacode.com/wanted/). The community check refuses an issue without the `gallery designs wanted` label. |
| `kind` | `slides` · `poster` · `social` · `web` · `app` · `card` · `document` · `dashboard` · `menu` · `motion` · `brand` · `effect` | to pack | What it is. |
| `github` | object | to pack | `{ id, login, name?, hide? }` of your account, from `gh api user`. `hide` keeps your GitHub `photo`, `bio` or `website` off [your page](../guides/create-for-the-gallery.md#your-page). |
| `images` | array | when it has pictures | `{ path, source, licence }` for each picture, or `{ path, model, prompt, date }` for one made with AI. |
| `tags` | array | no | A few short words. |
| `slug` | string | no | The folder name. Default: from the title. |

**Result:** text: the missing details, what to fix, or what becomes public and the steps.

### publish_feima_design_artifact_to_canva

Composes instructions to get a finished artifact into Canva. **It writes nothing, and talks to Canva only to send a private upload you chose.** The agent exports the artifact (`pdf`, or an editable `pptx` for a registered deck, falling back to the picture `pptx` if that fails), then checks whether your Canva MCP server is connected ([`list_feima_design_integrations`](#list_feima_design_integrations)):

- **Canva connected:** it explains two routes, recommends the first and waits for your choice.
  - **Editable design.** The export is hosted briefly on a public link through [`publish_feima_design_artifact`](#publish_feima_design_artifact) with `includeFiles`, after that tool's own confirmation (`cloudflare-temporary` or your own host, never `netlify-temporary`, whose links are password-protected). Canva's `import-design-from-url` then converts it into a design, and the agent checks it with `read-design` and gives you the edit link. It publishes a Brand Template with `publish-brand-template` only if you say yes.
  - **Private upload.** The file goes straight into your Canva **Uploads**, and you open it there to edit. Nothing goes public. The agent gets a single-use URL from Canva's `create-upload-url` and calls this tool again with `filePath` and `uploadUrl`. The Feima Design server then sends the file from the machine it's on, so the agent doesn't need a terminal (Claude Desktop Chat may not have one ready). The server only uploads a file from the artifact's `exports/` folder, and only to an https `canva.com` URL.
- **Canva not connected:** the agent offers to connect it once. If you decline, it hands you the file with Canva's own **Import a file** steps.

The share formats (`dribbble-shot`, `behance-module`, `behance-cover`, `linkedin-document`, `marketplace-cover`) take their sizes and limits from `packages/core/src/poster/share-platforms.json`, where each platform's rule records the help page it came from and the date it was checked. Export uses the limit as the byte budget (a Dribbble MP4's is 20 MB) and reports any file still over it as `platform-limit`: an error over a confirmed limit, a warning over one marked unverified or over a size the platform only recommends. `check_feima_design_artifact` reports the same for a share design's recorded exports. A `linkedin-document` exports as **one PDF**, a page per card at the card's size. `marketplace-cover` is 4:3 for Upwork and Contra; Fiverr crops it to 1280×769, so keep text in the middle band.

The import passes a Canva design type when one fits the artifact: a deck becomes `presentation`, an `ig-square`/`ig-portrait` card `instagram_post`, `story` `your_story`, `x-image` `twitter_post`, `yt-thumbnail` `youtube_thumbnail`, `a4` `a4`, `letter` `us_letter`, and larger print sizes `poster`. Public Creator templates on Canva's marketplace stay a manual step in Canva.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The artifact to get into Canva. |
| `filePath` | string | no | The exported file for a private upload, as [`export_feima_design_artifact`](#export_feima_design_artifact) returned it. Give it with `uploadUrl`. |
| `uploadUrl` | string | no | The single-use URL from Canva's `create-upload-url`. With `filePath`, the tool uploads the file and returns its `fileId` instead of instructions. |

**Result:** the instructions text, or with `filePath` and `uploadUrl`, the upload's outcome.

### publish_feima_design_artifact_to_shop

Gets finished shop designs into the user's online shop, product by product, from the same product list they were exported with. **It never contacts the shop.** See [Put your designs in your shop](../guides/sell-what-you-make.md#put-your-designs-in-your-shop).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPaths` | string[] | yes | The registered designs to put in the shop, each filled per product with `data-od-field` (the product image, then a second angle…). Their images become `<product>-1`, `<product>-2`… in that order. |
| `shop` | `shopify` · `bigcartel` · `etsy` · `other` | yes | Where the user sells. |
| `data` | string | for the folder | The product list (CSV, XLSX or JSON array), one row per product. |
| `nameField` | string | no | The column with each product's title. Default: a `title`, `name` or `product` column. |
| `folder` | boolean | no | Shopify only: write the hand-off folder now instead of the connector instructions. Other shops always get the folder. |

- **Shopify, without `folder`:** instructions only. The agent checks for Shopify's connector ([`list_feima_design_integrations`](#list_feima_design_integrations)). When it's connected, the agent shows the product matches before writing anything, makes the first three updates one at a time with the user's go-ahead, creates new products only as drafts, leaves price, stock and visibility alone unless asked, attaches images only if a connector tool can, and reports what changed per product. Its tool names aren't verified yet, so the agent finds them by description.
- **The hand-off folder** (`folder: true`, and always for other shops): each design is exported once per product and gathered into `<design folder>/for-<shop>/` with images named `<product>-<n>.png`, `copy.md` (each product's title, price and description), and for Shopify a `products.csv` in Shopify's import format: products unpublished, image links empty. The result lists the files, the columns used and left out, and the shop's own upload steps.

Columns for cost, margin, supplier, stock, SKU or notes are never used, whatever the arguments say.

**Result (text):** the instructions, or the written files and the upload steps.

### pull_feima_design_figma_frame

Composes instructions to rebuild a Figma frame as code with 1:1 fidelity. **It writes nothing and never needs a token when Figma is connected.** The agent checks for your Figma MCP server ([`list_feima_design_integrations`](#list_feima_design_integrations)). When it's connected, the agent loads Figma's design-to-code guidance, then uses Figma's `get_design_context` (reference code, a screenshot and asset links), `get_variable_defs` and `get_screenshot`, and translates the result into a registered artifact.

A Figma token is optional: the "Feima Design: Set Figma Access Token" command in VS Code, or [`OPEN_DESIGN_FIGMA_TOKEN`](settings-and-env.md#open_design_figma_token) for MCP. With one, the tool also fetches the frame's structure and a rendered image through Figma's REST API and includes them as ground truth. It's the fallback when Figma isn't connected. With neither, the agent offers to connect Figma or explains the token.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `figmaUrl` | string | yes | A frame link from Figma's "Copy link to selection" (it must contain `node-id`). Branch, FigJam (`/board/`), Slides and Make links work too. |
| `designSystemId` | string | no | A design system to align the code with. |

**Result:** `{ instructions, suggestedEntryPath }`, or a request for a frame link when the link has no `node-id`. See [Figma](../guides/figma.md).

### push_feima_design_artifact_to_figma

Pushes a finished artifact into Figma as editable layers through your Figma MCP server. **It never contacts Figma itself.** It renders the artifact in a headless browser and captures its layers, or reuses a capture newer than the file. Then it writes ready-to-run code parts (at most 30,000 characters each) and the artifact's images under `exports/figma/`, and returns instructions:

1. Check that Figma is connected.
2. Ask you whether to add the design to an existing Figma file (paste its link) or a new one.
3. Load Figma's `figma-use` guidance.
4. Run each part with Figma's `use_figma` exactly as written.
5. Upload the images with `upload_assets`.
6. Verify with `get_screenshot` and give you the link.

A push always adds a new frame and never changes existing layers. Without a Figma connection, the instructions offer setup, then fall back to the OD Figma Import plugin.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The artifact's entry file. |
| `refresh` | boolean | no | Capture again even when a capture newer than the file exists. |

**Result:** the instructions text, after writing `exports/figma/` (`part-NN.js`, `images/`, `manifest.json`) and `<entry>.od-figma.json`. See [Figma](../guides/figma.md).

## Libraries

A library is a designs folder with a `feima-library.json` marker: `.open-design/`, `Open Design/` or `~/Documents/Open Design` become libraries where they are, and nothing moves. A library keeps an index (`.feima/index.json`) and every design's versions (`.feima/versions/`). See the [Libraries guide](../guides/libraries.md) and the [library format](library-format.md). The kit never asks about libraries before the first design; [`register_feima_design_artifact`](#register_feima_design_artifact) may end with one library offer, and [`prepare_feima_design_brief`](#prepare_feima_design_brief) and [`get_feima_design_artifact`](#get_feima_design_artifact) return `library: { status: "linked" | "available" | "none", library?, candidates?, route? }`.

### list_feima_design_libraries

Lists the person's libraries from the per-user list (`~/.config/open-design/libraries.json`): name, path, default, the "always add here" library, whether the folder is still there, and for a GitHub library its storage, unpushed commits and conflict branches. Says which library this workspace is in. **It changes nothing** (it records that the import offer was made when `orphans` is set).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `orphans` | boolean | no | Also list designs in no library, from the folders the kit has used and the usual design folders, grouped by folder, newest first. |

### review_feima_design_workspace

Reviews every design in this workspace at once, whether or not it is a library. It counts them, groups them by product or kind, and says which have check errors or warnings, which were never checked and which have open comments, most in need of attention first. It reads the manifests, the saved check runs and the comments only. Nothing is rendered or written, so it answers in seconds even for dozens of designs. The reply's `next` tells the agent to give an overview first and offer the preview's list or checks for the ones that need it. **It changes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `limit` | number | no | Designs listed in full (default 60). The summary always counts all of them. |

### find_feima_design_designs

Searches the current library's index first, then the other listed libraries, by words in the title, product, group or path, by kind and by time. Each result names its library; one from another library comes with the workspace to open. **It changes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | no | Words to look for. |
| `product` | string | no | Only designs for this product. |
| `kind` | string | no | A design kind (`html`, `deck`…) or a record kind (`design-system`, `portfolio-project`, `photo-set`, `source`). |
| `since` | string | no | ISO date: only designs changed since then. |
| `limit` | number | no | Default 20. |
| `templates` | boolean | no | List this library's [brand templates](../guides/brand-templates.md) instead, each with the designs made from it: `current`, `outdated` (made from an older version; refill them) and `detached`. |

### set_up_feima_design_library

Sets up a library when the person asks or accepts the closing offer. `kind: "folder"` writes the marker in a folder (by default this workspace's designs folder, in place) and adds it to the per-user list. `kind: "github"` keeps the library in a GitHub repository with the host's git and sign-in: `mode` `connect` clones, `create` makes a private repository with `gh`, `convert` pushes the current library. `gitMode` `managed` (default) fast-forwards on open, commits each version and pushes at the end of a task; `follow` is for an app's own repository: it commits only design files on the current branch, never on the default branch, and never pulls or pushes. Without git, `github` is unavailable and the reply says why. Hidden on the hosted server, where each project is its own library.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `kind` | string | no | `folder` (default) or `github`. |
| `path` | string | no | folder: where the library goes. github: where the local copy lives. |
| `name` | string | no | The library's name. |
| `makeDefault` | boolean | no | Make it the default library. |
| `repo` | string | no | github: `owner/name`. |
| `mode` | string | no | github: `connect` (default), `create` or `convert`. |
| `branch` | string | no | github: the branch, default the repository's current one. |
| `gitMode` | string | no | github: `managed` (default) or `follow`. |
| `remove` | string | no | A library name or id to take off the list; its folder is not touched. |

### add_to_feima_design_library

Answers the closing offer or the person's ask. `action`: `copy` (default) copies designs into a library with comments, supporting files, sources, assets they refer to and a custom design system, rewrites paths, records `metadata.origin` and saves a first version with step `import`; the original stays, and a design already in the library becomes a new version of it, while a different design with the same name gets a suffix. `link` makes this workspace's designs folder a library in place. `gather` copies every design in no library into the library; identical copies are skipped and nothing is kept in sync. `always` stores the library as `autoLink`, so later designs are copied in and only mentioned. `not-now` stops offers in this folder for 30 days, or until the person mentions another device, app, earlier version or teammate. Hidden on the hosted server.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `action` | string | no | `copy`, `link`, `gather`, `always` or `not-now`. |
| `entryPath` | string | no | copy: the design to copy. |
| `entryPaths` | string[] | no | copy: several designs. |
| `library` | string | no | The target library by name or id; default the default library. |
| `product` | string | no | copy: the product folder to put it under. |
| `group` | string | no | copy: a group folder inside the product. |
| `name` | string | no | link: the library's name. |

### get_feima_design_history

Lists a design's versions newest first, each with its time, step (`register`, `check`, `export`, `publish`, `restore`, `import`), note, where it was made (host, folder, repository and branch, session link), the files added, changed or removed, its check result and later steps that changed nothing. **It changes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The design. |
| `limit` | number | no | Default 20. |

### restore_feima_design_version

Writes a version back as the current design and saves that as a new version with step `restore`, so a restore can be undone; the comments file is never rolled back. In a GitHub library a version whose files aren't on this computer is read from its commit. With `nameOnly` and `note` it names the version instead; named versions survive pruning (the first, every named one and the latest 50 are kept, `keepVersions` in settings).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The design. |
| `version` | string | yes | The version's number or id from `get_feima_design_history`. |
| `note` | string | no | A note for the new version, or the name with `nameOnly`. |
| `nameOnly` | boolean | no | Name the version instead of restoring it. |

### sync_feima_design_library

For a `managed` GitHub library: fast-forwards from GitHub and pushes this computer's commits. It never force-pushes: when another computer changed different designs it rebases; when it changed the same design, this computer's version goes to `conflict/<design>-<host>-<time>` and the branch keeps GitHub's. Before a push to a public repository it warns when the portfolio has unlisted pictures (internal ones are kept out of git). A `follow` library is never synced. Hidden on the hosted server.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `library` | string | no | Library name or id; default the one this workspace is in. |
| `confirmPublic` | boolean | no | Push to a public repository despite unlisted pictures, after the person agreed. |

## Photo albums

A printed photo book from the user's own photos ([Photo albums](../guides/photo-albums.md)). The host brings the photos in, the agent plans the book, and the kit lays out, checks and exports it. Full-size photos never pass through the model: the agent chooses from contact sheets.

### import_feima_design_photos

Brings photos into a numbered **photo set** at `<designs folder>/photos/<set>/` (`set.json`, `originals/`, `thumbs/`, `sheets/`). The kit never signs in to a photo account: the agent asks where the photos are and brings them with what it has (its file tools, a storage connector, a photo picker, the upload page).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `set` | string | yes | A short name for the set, e.g. `japan-2026`. Importing again into the same name adds to it. |
| `title` | string | no | The set's title, e.g. "Japan, April 2026". |
| `allowPlace` | boolean | no | Keep each photo's GPS position in `set.json` for grouping by place. Never written into any output. Default `false`. |
| `sources` | object[] (≤ 200) | yes | What to import, each with a `kind` and the fields below. |

| `kind` | Fields | What it imports |
|---|---|---|
| `file` | `path` | One image in the workspace. Not on the hosted server. |
| `folder` | `path` | Every image in a workspace folder, and in its subfolders two levels down. Not on the hosted server. |
| `url` | `url`, `name` | A direct image link: a Google Photos picker `baseUrl` with `=d`, a Drive, Dropbox or OneDrive download link, or a link a connector returned. Public addresses only, checked again on every redirect; a link that answers 401 or 403, or with a web page, is refused as needing sign-in. The address is recorded without its query. |
| `data` | `data`, `name` | A photo as base64, for a few attached photos: at most 4 MB each and 10 per call. |
| `upload` | (none) | The photos the user put in the set's upload page. On the hosted server the reply includes the page's link (valid 30 minutes); locally there is no upload page. |

JPEG, PNG, WebP and GIF are read; HEIC is refused with a message to export it as JPEG. At most 500 photos a set and 40 MB a photo. For each photo the kit reads the capture date, camera and orientation from EXIF before removing all camera and location metadata from the stored copy, turns it upright, and with a browser makes a thumbnail, a difference hash (photos within 6 bits share a duplicate group), a sharpness score and an exposure reading. Flags: `small` (under 1500 px on the long side), `blurry`, `dark`, `blown`. Photos are numbered by capture date; a later import numbers its new photos after the existing ones and skips exact repeats.

**Result:** a summary (added, skipped, failed with reasons), the set's contact sheets (24 numbered thumbnails each, 6 across, a divider at each new day) with the first two attached as images, and the upload page link when there is one.

### get_feima_design_photo_set

Reads a photo set. **It writes nothing.**

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `set` | string | no | The set. Without it, lists the sets. |
| `sheets` | integer[] (≤ 4) | no | Contact sheet numbers to attach as images. Default the first two. |

**Result:** one line per photo (number, date, orientation and size, camera, duplicate group, flags), then the chosen contact sheets as images.

### render_feima_design_photo_book

Lays out a photo book from an **album plan** and registers it. The agent chooses the photos, the layouts and the words; the kit places every photo (cover fit around its focus point, into the bleed on the trim edges), keeps text inside the safe area and away from the fold, and writes the book's HTML, `album.json` beside it, and a cover sheet when the spine width is known.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `plan` | object | one of these two | The album plan, below. Saved as `album.json` beside the book. |
| `planPath` | string | one of these two | A workspace-relative `album.json` to render, for example after editing it. |
| `entryPath` | string | no | Where the book goes. Default `<designs folder>/<title>/<title>.html`, or beside `planPath`. |

The plan: `{ format, photoSet, title, designSystem?, printHouse?, paper?, spineMm?, opening, chapters, closing, cover? }`.

- `format`: a photo book format: `photobook-square-20`, `photobook-square-30`, `photobook-square-8in`, `photobook-square-8.5in`, `photobook-square-12in`, `photobook-landscape-11x8.5`, `photobook-landscape-a4`, `photobook-portrait-a4`, `photobook-portrait-8x10`, `photobook-portrait-8.5x11`.
- `opening` and `closing`: single pages, `{ layout, slots }`. Page 1 is a right-hand page and the last page a left-hand one.
- `chapters`: `[{ title?, spreads: [{ layout, slots }] }]`. Pages = 2 × spreads + 2.
- A slot takes a photo number (`12`), `{ photo: 12, focus: [x, y] }` (the point to keep in view, as fractions of the photo's width and height), or `{ text }`.
- `cover`: `{ front: { photo, focus? }, title, subtitle?, back?: { photo?, text? }, spine? }`. Spine text is left off, with a warning, when the spine is narrower than the printer allows.
- `printHouse` (a book printer from [`list_feima_design_print_houses`](#list_feima_design_print_houses)) brings its page counts, safe margin and spine; `paper` picks its paper. Without one, `spineMm` gives the spine width for the cover.

The tool's description lists the 26 layouts (4 single-page, 22 spread) with their slots, roles and how many characters each text slot holds. Errors name the place, like "chapter 2, spread 3, slot left: there is no photo #61 in the set".

**Result:** the page count, which spreads changed since the last render, the cover sheet, and the plan's warnings. Then [check](#check_feima_design_artifact) the book (findings `resolution`, `fold`, `crop`, `pages`, `safe-area`, `type-size`, `repeat-photo`, `repeat-twin`, `repeat-layout`, `pacing`, `weak-hero`, `text-overflow`, `broken-image`, `cover-spine`, and up to 6 spread screenshots; `slides` picks spreads) and [export](#export_feima_design_artifact) it as `pdf` or `photo-order`.

### edit_feima_design_photo_book

Changes a rendered photo book by editing its plan (`album.json`) and rendering it again. A book's HTML is never edited: the next render replaces it. Edits apply together and all-or-nothing: if one fails, or the plan would no longer be valid, nothing changes and the error names the edit, spread and slot.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The photo book's HTML file, as `render_feima_design_photo_book` returned it. |
| `edits` | object[] | one of these two | Plan edits, below. |
| `undo` | integer ≥ 1 | one of these two | Restore the plan from before the last n edits. The last 20 plans are kept in `.album-history/` beside the book. |
| `resolvedCommentIds` | string[] | no | Preview comments these edits address: marked resolved once the book is rendered. |

Spreads are numbered from 1 across chapters, as the preview shows them ("Spread 3 of 11").

- `{ op: "swap", spread, slot, photo, focus? }`: another photo from the set in a slot.
- `{ op: "layout", spread, layout }`: another layout taking the same number of photos; photos carry over in reading order, text by slot or role.
- `{ op: "move", spread, slot, toSpread, toSlot }`: two photos trade places, so both spreads stay full.
- `{ op: "focus", spread, slot, focus: [x, y] }`: the point to keep in view, as fractions of the photo's width and height.
- `{ op: "caption", spread, slot, text }`: a text slot.
- `{ op: "spreads", chapter, spreads: [{ layout, slots }] }`: rewrites a chapter (a number from 1 or its title), for "make this chapter quieter or busier".

**Result:** the spreads that changed, the book checks on those spreads plus the whole-book rules (page count, repeats, pacing) with their screenshots, saved as a check run for the preview, how many edits can be undone, and the comments it resolved.

In the [browser preview](../guides/photo-albums.md), a comment on a book keeps its spread, slot and photo, so its pin finds the photo again after a re-render. The comment panel offers the book verbs instead of the steering verbs: Swap photo (the set's photos, unused first), Change layout (layouts with the same photo count), Move to… (the chapters), Re-crop here (the clicked point becomes the focus), Quieter chapter and Busier chapter. The request the preview copies names this tool and gives the exact edit when the person picked everything. [`prepare_feima_design_edit`](#prepare_feima_design_edit) refuses photo books and points here.

## Restaurant menus

A restaurant, café or bar menu from one menu file ([Restaurant menus](../guides/restaurant-menus.md)): a printed menu, a phone web menu and a menu board, kept in step. The agent writes `menu.json` (or imports a spreadsheet); the kit fits, checks and exports it.

### render_feima_design_menu

Makes a menu from `menu.json` (or a data file) and registers each output: the printed menu, its variants, the web menu (`web/index.html`) and the board (`board/<name>-board.html`). The fitting engine runs in a browser and its result is saved in the page.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `menu` | object | one of `menu`, `menuPath`, `data` | The menu, below. Written to `menu.json` beside the printed menu. |
| `menuPath` | string | | A workspace-relative `menu.json` to render, e.g. after editing it. |
| `data` | string | | A workspace-relative CSV, XLSX or JSON of items to make the sections from (merged into `menu` or `menuPath` when given). A Square item library export works: variations become several prices. The column map is kept in `menu.json` as `source`. |
| `columns` | object | no | The data file's columns by field when the guess is wrong: `section`, `name`, `description`, `price`, `variation`, `marks`, `id`, `soldOut`, `kcal`. |
| `sheet` | string | no | XLSX only: the sheet to read. |
| `entryPath` | string | no | Where the printed menu goes (default `<design folder>/<restaurant>-menu/<restaurant>.html`, or beside `menuPath`). |
| `outputs` | string[] | no | `print`, `web`, `board`; default the ones the menu already has, or `print`. |
| `variants` | string[] or `"all"` | no | Variants to render as their own printed menus. |

The menu: `{ format, restaurant, tagline?, currency, priceStyle?, layout?, pricePlacement?, designSystem?, languages?, pages?, bodyPt?, qr?, photoSet?, info?, footer?, sections, variants?, board? }`.

- `format`: `menu-a4`, `menu-letter`, `menu-a3`, `menu-tabloid`, `menu-dl`, `menu-4x9`, `menu-a4-trifold`, `menu-letter-trifold`, `menu-a3-bifold`, `menu-tabloid-bifold`, `menu-a6-tent`, `menu-4x6-tent`. Boards: `board: { format }` with `menu-board-1080p`, `menu-board-1080p-portrait`, `menu-board-4k` or `menu-board-4k-portrait` (default the first), `rotateSeconds`, `viewingDistanceM` (default 3).
- `currency`: a three-letter code. `priceStyle`: `plain` (default; `24`, `16.50`), `decimal` (`24.00`) or `symbol` (`$24`).
- `layout`: `single-column`, `two-column` (default), `three-column`, `photo-grid`, `featured`, `drinks`; a section may set its own. `pricePlacement`: `leaders`, `right` or `inline`.
- `pages`: 1 to 4, single-page formats. `bodyPt`: the size to start fitting from, 9 to 16 (default 10.5).
- `info`: `{ hours, address, phone, website }`. `footer`: `{ allergens, kcal, note }`; `allergens` defaults to a note asking guests to tell staff, `false` for none.
- `sections`: `[{ id?, title, note?, layout?, priceHeads?, hidden?, items, translations? }]`; a `hidden` section shows only in variants that name it.
- items: `{ id?, name, description?, price | prices | marketPrice, marks?, signature?, new?, soldOut?, kcal?, image?, photo?, translations? }`. Marks: `v`, `vg`, `gf`, `df`, `halal`, `kosher`, `spicy`, and the 14 allergens `celery`, `gluten`, `crustaceans`, `eggs`, `fish`, `lupin`, `milk`, `molluscs`, `mustard`, `nuts`, `peanuts`, `sesame`, `soya`, `sulphites`. Ids are filled in from names and kept.
- `variants`: `[{ id?, name, sections?, prices?, items?, language?, format? }]`: the sections to include, price overrides by item id, extra items (`{ section, item }`), the language first, and a format.

**Result:** each output with its fit (the size it fits at, and on boards how many screens), the sections changed since the last render, the column map of a data import, and the menu findings. Then [check](#check_feima_design_artifact) an output (findings `menu-fit`, `menu-type-size`, `menu-fold`, `menu-contrast`, `menu-leaders`, `menu-qr`, `menu-price`, `menu-repeats`, `menu-marks`, `menu-consistency`, `broken-image`, and a screenshot per side; the web menu is checked at phone width) and [export](#export_feima_design_artifact) the printed menu as `pdf` (crop and fold marks by default on folded formats; `cropMarks: false` turns them off) or a board as `png`.

### edit_feima_design_menu

Changes a menu by editing its `menu.json` and rendering every output again. A menu's HTML is never edited. Edits apply together and all-or-nothing.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | Any output of the menu (printed, web or board). |
| `edits` | object[] | one of these two | Menu edits, below. |
| `undo` | integer ≥ 1 | one of these two | Restore the menu from before the last n edits. The last 20 are kept in `.menu-history/` beside `menu.json`. |
| `resolvedCommentIds` | string[] | no | Preview comments these edits address: marked resolved once the menu is rendered. |

- `{ op: "price", item, price | prices }`
- `{ op: "item", item, set }` changes a dish; `{ op: "item", section, set, after? }` adds one (`set` takes the item fields; `null` removes a field).
- `{ op: "move", item, section?, after? }` (`after`: an item id, or `"start"`)
- `{ op: "remove", item }`
- `{ op: "soldOut", item, soldOut? }` (`false` puts it back)
- `{ op: "section", section, set, moveAfter? }` changes a section; without `section` it adds one (`set.title`, `after?`); `remove: true` removes it.
- `{ op: "layout", layout, section?, pricePlacement? }`
- `{ op: "format", format, pages? }`
- `{ op: "special", items, title?, format? }`: today's specials, a hidden `specials` section shown by a `specials` variant (a table tent by default).

**Result:** every output, the sections changed, their checks and screenshots, how many edits can be undone, the comments resolved, and whether a published web menu needs [`sync_feima_design_menu`](#sync_feima_design_menu). A preview comment on a menu keeps its section and item ids, so its pin finds the dish after a re-render, and Send to agent asks for this tool. [`prepare_feima_design_edit`](#prepare_feima_design_edit) refuses menus and points here.

### sync_feima_design_menu

Renders every output of a menu again from `menu.json`, checks they agree item by item (a hand-edited or stale output is a `menu-consistency` error) and reports per output what changed. The web menu's link is what the printed QR codes open, so it never changes.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | Any output of the menu, or its `menu.json`. |
| `url` | string | no | The web menu's published link, to record; the printed menu then carries its QR code. A different link than the one recorded stops the sync. |
| `fromSource` | boolean | no | Import the menu's data file again through the kept column map first, and report new, removed and re-priced items. Stops before changing anything when a price moved by more than half or more than a quarter of the items are gone. |
| `force` | boolean | no | Go ahead past those stops or a changed link, after the restaurant said yes. Never in a recurring job. |

**Result:** the data file's changes, each output with its changed items, the checks, and how to republish the web menu to the same place (the tool doesn't publish). It stops, and says why, when the web menu was last published somewhere other than the recorded link.

## Boards

A board is an open canvas you and your agent both edit: notes, shapes, text, sections, arrows, tables, images, rough screens (sketches), drawings, link cards and votes. It lives in its own folder as `board.json` (the source) with `index.html` rendered from it after every change, registered with `metadata.surface: "board"`, so preview, comments, check, export and the library work on it like any design. See [Boards](../guides/boards.md).

| Tool | VS Code ref | MCP | What it does |
|---|---|---|---|
| [`create_feima_design_board`](#create_feima_design_board) | `#od-board-new` | yes | Start a board, optionally filled in the same call |
| [`get_feima_design_board`](#get_feima_design_board) | `#od-board` | yes | Read a board as an outline or in full, with what changed |
| [`update_feima_design_board`](#update_feima_design_board) | `#od-board-edit` | yes | One batch of ops, all or nothing |
| [`import_feima_design_board`](#import_feima_design_board) | `#od-board-import` | yes | Bring a board in from Excalidraw, tldraw, Mermaid, Miro, a Claude Whiteboard or FigJam |
| [`export_feima_design_board`](#export_feima_design_board) | `#od-board-export` | yes | Take a board to one of those |
| [`share_feima_design_board`](#share_feima_design_board) | `#od-board-share` | yes | Share a board live with an edit and a view link |
| [`stop_sharing_feima_design_board`](#stop_sharing_feima_design_board) | `#od-board-unshare` | yes | Stop sharing and bring the room's state back |
| [`apply_feima_design_board_edits`](#apply_feima_design_board_edits) | none | MCP App page only | The canvas's reads and edits in the inline preview |
| [`report_feima_design_board_view`](#report_feima_design_board_view) | none | MCP App page only | What the person is looking at in the inline preview |


### proof_feima_design_print

Proofs a print design (a poster, flyer, card set, menu or any design with a print `metadata.format`) before it goes to the printer: the print preflight on every card and side, plus `hairline`, `rich-black-text`, `printed-transparency` and `side-order`, and proofreading flags (`proofread`). See [Proof before printing](../guides/posters.md#proof-before-printing).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The print design's entry HTML file. |
| `ignore` | string[] | no | Finding ids the person chose to leave as they are; remembered in `metadata.proof`. |
| `unignore` | string[] | no | Ignored finding ids to show again. |
| `accept` | boolean | no | Record the person's approval of this version (revision and date in `metadata.proof`). Only when they said so. |
| `pdf` | boolean | no | Also write `<name>-proof.pdf`: pages at 100% on A4 or Letter with crop marks, a PROOF stamp, labels and a findings page. |
| `sheet` | `"a4"` \| `"letter"` | no | The proof PDF's paper; default A4, Letter for US sizes. |

**Result:** the findings by page, each `[id] page · severity · check: message Fix: …`, how many are ignored, the approval state, and the proof PDF's path. Refuses photo books (their print check is the book's PDF export) and designs with no print format. A print PDF export of an approved design adds a line saying whether it changed since the approval.
### review_feima_design_import

Reviews an imported design (from `import_feima_design_file` or `import_feima_design_canva_design`) against the original: renders it, measures each part in the browser and compares it with the source values in `import-source.json` and the original's picture. See [Review an import against the original](../guides/import-a-design-file.md#review-an-import-against-the-original).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The imported design's entry HTML file. |
| `profile` | `"loose"` \| `"strict"` | no | How close the rebuild must be. Default strict for print formats and brand work (`metadata.brand`), loose otherwise. A profile passed here is kept for later reviews. |
| `decisions` | object[] | no | `{ fingerprint, action, note?, fontFile? }` per difference, from the last review. `action`: `snap` (back to the source value: position, size, font-size, letter-spacing, line-height, alignment, colour), `fix` (the agent changes it; `note` says how), `use-font` (`fontFile`: the person's `.ttf`, `.otf`, `.woff` or `.woff2` in the design's folder), `accept`, `reopen`. |

| Profile | Offset | Size | Font size | Letter-spacing | Line height | Colour (RGB distance) | Font stand-in |
|---|---|---|---|---|---|---|---|
| loose | 4 px | 4 px | 1 px | 0.5 px | 0.1 | 24 | not listed |
| strict | 1 px | 1 px | 0.5 px | 0.1 px | 0.02 | 6 | listed |

**Result:** every difference above the thresholds as `#n [fingerprint] page · part · property: original …, rebuilt … (drift) · state · choices`, font stand-ins first, values from a picture marked as estimates, and the side-by-side picture per page (`.checks/<name>-import-review-p<page>.png`; a download link on the hosted connector). Decisions and the differences are kept in `metadata.importReview` by fingerprint; a fingerprint holds the rebuilt value, so a decision reopens when the part changes. Under strict, `export_feima_design_artifact` for print (a print preset, `printHouse`, `cropMarks`, or a PDF of a print-format design), `proof_feima_design_print` with `pdf` and `publish_feima_design_artifact_to_shop` wait until nothing is open and this version was reviewed. Refuses designs that weren't imported, and imports made before source values were kept (import again first).

### save_feima_design_template

Turns a registered design into a [brand template](../guides/brand-templates.md). Slots are the elements marked `data-od-field` (text, `img`, `a`) or `data-od-qr-field`; everything else is locked. Without `confirm` it only proposes the slots.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The design to turn into a template. |
| `name` | string | no | The template's name; default the design's title. Its id is the name in lowercase with dashes. |
| `slots` | object | no | Per slot name: `{ label?, minLength?, maxLength?, aspect?, focus?, required? }`. Type comes from the element. |
| `confirm` | boolean | no | Save the slots into `metadata.template`. Only after the person agreed. |

**Result:** the slots with their type, label and limits; saved or proposed.

### fill_feima_design_template

Makes designs from a template, refills one from the template's current version, or detaches one.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `templatePath` | string | for a fill | The template's entry HTML file. |
| `values` | object | no | Slot values for one design. A photo can be a URL or a workspace file (copied in beside the design). |
| `dataPath` | string | no | Or a CSV, XLSX or JSON array: one design per row, columns named like the slots. |
| `sheet` | string | no | XLSX only: the sheet to read. |
| `nameField` | string | no | The column that names each design's folder. |
| `entryPath` | string | no | One fill only: where the design goes. Default `<template id>-<first text value>/` beside the template's folder. |
| `refill` | string | no | A design made from a template: fill it again from the template's current version, keeping its values. |
| `detach` | string | no | A design made from a template: stop applying the template's locks. Only when the person asked. |

**Result:** the designs made, each with any slot value findings, and warnings (columns missing for slots, rows without required values). Each design records `metadata.fromTemplate` (template id, path, version, values) and keeps a copy of the template it was filled from (`.<name>.template.html`) that `check_feima_design_artifact` compares with (`template-lock`, `slot-empty`, `slot-too-long`, `slot-too-short`, `template-outdated`).

### create_feima_design_board

Makes `<outputDir>/boards/<name>/` with `board.json` and `index.html`, and registers it.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `title` | string | yes | What the board is about. |
| `summary` | string | no | One line on what it is for. |
| `name` | string | no | The folder name. Default: from the title. |
| `ops` | object[] | no | Ops to apply straight away, as for [`update_feima_design_board`](#update_feima_design_board) (no `rev` for elements this call adds). |

**Result:** the entry path, and each new element's id and revision.

### get_feima_design_board

Reads a board. The outline lists pages, sections and what is in them in reading order (with ids, revisions and votes), open questions, claims, the person's current view and selection, and open comments, in a bounded size; large boards are summarised by section. On a shared board it first brings the room's state back into the library and says who has joined.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board's folder, its `board.json` or its `index.html`. |
| `detail` | string | no | `outline` (default) or `full` (elements as JSON). |
| `ids` | string[] | no | Only these elements, in full. |
| `sinceVersion` | integer | no | The version you last saw: adds what was added, changed and removed since, and by whom. |
| `page` | string | no | Only this page. |

### update_feima_design_board

Applies one batch of ops in order, all or nothing. Ops: `add` (`element`, `key`, `near: { id, side }`, `in: sectionId`), `update` (`id`, `rev`, `set`, `unset`), `move` (`id`, `rev`, `x`/`y`, `dx`/`dy`, `near`, `page`), `remove` (`id`, `rev`, `withMembers`), `order` (`ids`, `to: front|back`), `group` (`ids`, `title`, `color`, `layout`), `layout` (`id` or `ids`, `layout: { kind: row|column|grid|flow|tree|timeline }`) and `page` (`name`). A later op can name an element added earlier in the batch as `"$key"`. The server sizes boxes from their words and places new elements clear of others, so leave out `x`, `y`, `w` and `h` unless they matter. Every op on an existing element carries the `rev` you read; when someone changed it since, nothing is applied and the reply gives the element as it is now. On a shared board the batch is applied in the room. Preview comments on a board carry the element they are on (`board.elementId`, with its type and words) or a point (`board.x`, `board.y`); turn each into ops and pass its id in `resolvedCommentIds`.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board. |
| `ops` | object[] | yes, unless only resolving | The batch. |
| `claim` | object | no | `{ label, region: { x, y, w, h, page } }` or `{ label, ids }`: shows the person what you are working on, for two minutes, renewed by each batch. |
| `release` | boolean | no | End your claim with this batch. |
| `resolvedCommentIds` | string[] | no | Ids of the preview comments this batch addresses, marked resolved once it applies. With no `ops`, only resolves them (a comment that needed no change). |

### import_feima_design_board

Brings a board from another tool into a kit board, keeping words, colours (mapped to the nearest board colours), positions, frames as sections and bound arrows. Mermaid has no positions, so the server lays it out. Elements keep their source id, so importing the same source into the same board again updates them in place and leaves other edits alone. The reply lists what changed shape or was left out (freehand strokes, embeds, comments, custom fonts), never dropping anything silently. **The kit never signs in to Miro, Figma or Claude:** the agent reads those with its own connector and passes the content.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `from` | string | yes | `excalidraw`, `tldraw`, `mermaid` (flowchart or mind map), `miro` (SVG from Miro's canvas tools, or an element list), `claude-whiteboard` (an element list) or `figjam` (Mermaid, SVG or an element list). |
| `path` | string | no | A workspace file: `.excalidraw`, `.tldr`, `.mmd`/`.md`, `.svg` or `.json` (up to 20 MB). |
| `content` | string | no | Or the content itself, as read with a connector. |
| `entryPath` | string | no | A board to bring it into. Default: a new board. |
| `title` | string | no | A new board's title. |
| `url` | string | no | The board's address in the service, kept in `origin`. |

### export_feima_design_board

Writes `<board>/exports/board.<ext>`. `excalidraw` and `tldraw` files open at excalidraw.com and tldraw.com (tldraw at its 5.x schema, every page); `mermaid` writes the flow as a flowchart. For `miro`, `claude-whiteboard` and `figjam` the reply also carries the content (an SVG for Miro's `canvas_create_from_svg`, an element list for a Claude Whiteboard, Mermaid for Figma's `generate_diagram`) and the steps for the agent's connector. For a board imported from that service, the reply lists the elements changed since, so only those go back. Sketches become images or frames and votes become counts; the reply says so.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board. |
| `to` | string | yes | `excalidraw`, `tldraw`, `mermaid`, `miro`, `claude-whiteboard` or `figjam`. |
| `page` | string | no | One page id. Default: the first page. |

### share_feima_design_board

Shares a board as a live room on the Feima Design server, with an **edit link** and a **view link** (look, vote and comment). People join in any browser with no account and a display name; they see each other's cursors, names and selections, and changes as they happen. Edits use the same revisions as everywhere else, so two people changing one note never overwrite each other. While shared, the room is the live copy: [`get_feima_design_board`](#get_feima_design_board) and [`update_feima_design_board`](#update_feima_design_board) work on it, and every read brings it back into the library with everyone's votes and comments. A local server reaches the server over HTTPS ([`OPEN_DESIGN_ROOMS_URL`](settings-and-env.md#open_design_rooms_url)); the hosted server keeps rooms itself. Limits: 20 people at once, 800 elements, 25 MB of images. A room is deleted 7 days after its last activity. Calling it again on a shared board returns the links.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board. |
| `viewOnly` | boolean | no | `true`: the edit link opens view-only (votes and comments still work); `false` lifts it. |
| `rotate` | string | no | `edit`, `view` or `both`: new links; anyone on the old ones is disconnected. |
| `people` | boolean | no | List who has joined. |

### stop_sharing_feima_design_board

Ends the room: its last state comes back into the library (saved as a version in a library), the links stop working at once, and the room is deleted from the server.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board. |

### apply_feima_design_board_edits

Called only by the board canvas in the inline preview (MCP Apps), like `save_feima_design_comment`: loads the board, polls for changes, applies the person's ops (as the person) and saves an Ask as a comment. Agents use [`update_feima_design_board`](#update_feima_design_board).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board. |
| `request` | object | yes | `{ kind: "load" }`, `{ kind: "since", version }`, `{ kind: "ops", ops }` or `{ kind: "ask", text, selected }`. |

### report_feima_design_board_view

Called only by the board canvas in the inline preview: saves what the person is looking at (page, viewport, selection, the element being edited), which [`get_feima_design_board`](#get_feima_design_board) reports.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The board. |
| `view` | object | yes | `{ page, viewport: { x, y, w, h }, selected, editing }`. |

## Export

### check_feima_design_artifact

Renders a registered artifact in a headless browser (an installed Chrome, Edge or Chromium, never downloaded) and returns what it looks like: **screenshots attached as images** plus [preflight](../guides/posters.md#preflight-checks) findings. It doesn't change the artifact or its manifest; it saves each run's screenshots and findings under `.open-design/.checks/` (see [Saved check runs](#saved-check-runs)). The agent calls it after creating or substantially editing a design, before saying it's done: it fixes every error, looks at the screenshots for what checks can't measure (balance, hierarchy, crowded or empty areas), and re-checks, for at most two rounds.

What it renders depends on the artifact:

- **A page** (no `[data-od-card]`): at each viewport, by default desktop 1440×900 and mobile 390×844. Findings are tagged with the viewport they appear at. It adds a `horizontal-scroll` check: a page wider than its viewport is an error at phone widths (up to 480 px) and a warning above, naming the element that sticks out. Content in an `overflow-x: auto` container (a carousel) and fixed off-canvas elements don't count.
- **A card design** (posters, social posts): each card at the format it was registered with, like export. Several cards come back as one contact sheet.
- **A diagram** (an `[data-od-diagram]` page): at desktop width only, plus the diagram checks `node-overlap`, `edge-through-node`, `group-overlap` and `diagram-error`; see [Diagrams of your code](../guides/diagrams.md).
- **A deck**: preflight on every slide (findings tagged with the slide number) and one contact sheet of up to 12 slides, each marked when it has errors.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | one of these two | The registered artifact's entry file. |
| `collectionId` | string | one of these two | Check a whole [collection](../guides/app-screens.md#check-a-flow) instead: every registered screen (findings tagged with the screen; `maxImages` shared across them, default 6), the [flow findings](#app-screens-flows-and-app-tokens) and store-rules notes, and the flow map `<collection>/flow.html`, rewritten each time. |
| `viewports` | `{ name, width, height }`[] (1–4) | no | Pages only: the viewports to check instead of desktop and mobile. Ignored (with a warning) for card designs. |
| `slides` | integer[] | no | Decks only: 1-based slide numbers to check. Default: every slide; the contact sheet shows the first 12 of them. |
| `maxImages` | integer 0–6 | no | How many screenshots to attach. Default 3. `0` returns findings only. |
| `at` | number[] (up to 6) | no | Animations: also capture the artifact at these times in seconds, on a virtual clock, labelled `t=<seconds>s`. They come first and share `maxImages`. |
| `filmstrip` | boolean | no | Animated designs: one image of up to 12 frames, each labelled with its time, at the beats: the starts of the `data-duration` frames, or where the animations start and end. It comes first and counts as one image within `maxImages`; it is saved with the run, so the critic sees it. |
| `motion` | boolean | no | `false` skips the motion pass (the motion findings above). Default: on when the source has transitions, animations or script motion. |
| `referenceId` | string | no | Animated designs: a reference video measured by [`inspect_feima_design_reference_video`](#inspect_feima_design_reference_video). The check captures the design at the start of each reference shot and attaches one image pairing each reference frame (left) with the design at the same time (right), first; and reports `reference-timing-drift` (warning) for each beat of the design (a `data-duration` frame, else where an animation starts) more than 0.25 s from the nearest reference cut. An unknown id gives `invalid-args`. A film's own `MOTION.md` is checked whether or not a reference is given: `motion-doc-drift` (warning) for a shot more than 0.25 s off the matching `data-duration` frame, `motion-doc-unreadable` (warning, with the line) for a shot table it can't read, and `motion-doc-missing` (info) for a film of three or more beats without one. Clips (`<video data-od-clip>`) are checked too: a missing file, a link, a file outside the design's folder or over the limits (12 clips, 60 s of a source) is an error, and `clip-timing-mismatch` warns when a frame's length and its clip's `(out − in) / rate` differ by more than 0.1 s. |
| `views` | (`overview` · `closeup` · `low` · `wireframe`)[] or `false` | no | 3D scenes that expose their handles (below): which review views go on the review sheet. Default all four; `false` for no sheet. |
| `states` | boolean | no | Pages: run the [state accessibility checks](#taste-and-accessibility-checks) (hover and focus, tap targets, 320 px reflow, reduced motion). Default `true`; `false` for a faster check. |
| `editId` | string | no | After a [steering edit](#prepare_feima_design_edit): also compare the design with the snapshot taken before it (below). |

Screenshots are JPEG, at most 1568 px on the long edge. A page's first screen at each viewport comes first; further screens down a tall page fill the remaining images, and the result lists what was left out.

**Result:** text with the findings (errors first), the attached screenshots' labels and sizes, what wasn't attached, and any warnings; then the screenshots. In VS Code they're image parts of the tool result; over MCP they're `image` content items after the text. A client that ignores images still gets every finding in the text.

When the artifact was registered with `sources` and any of them changed since, the findings include `stale-sources` (info).

**With `editId`**, the check also proves the steering edit, against the snapshot `prepare_feima_design_edit` took (checked once, from a temporary copy beside the design):

| Finding | Severity | When |
|---|---|---|
| `edit-out-of-scope` | error | Something outside the edited part changed: in the markup (the part replaced by a placeholder in both versions; a CSS rule may change only when every selector it has matches inside the part, by its `data-od-id` or a class used only there), or on screen at desktop 1440 and phone 390 px (the part masked; what comes after it compared after shifting by its change in height, with the changed area outlined in a crop under `.open-design/.edits/`). |
| `edit-no-effect` | warning | None of the verb's measured signals moved inside the part (for example `bolder`: the largest text size or weight, or the brand-colour area; `denser`: mean spacing, or height with every item kept). |
| `edit-regression` | error | A finding the snapshot didn't have, matched by check, viewport and element. |

The edited part before and after, at desktop and phone width, is attached first and written as `compare.png` beside the snapshot; a line at the top of the result says what moved. Without `editId`, a design with a prepared edit nobody checked gets `edit-unchecked` (info), naming the edit.

#### Taste and accessibility checks

Besides the [preflight checks](../guides/posters.md#preflight-checks), the check reports two more groups.

**Taste** (always warnings, never failing an export or a registration). They point at the looks that make a design read as default AI output. The agent fixes them unless the brief or the design system asks for that look.

| Check | Finds |
|---|---|
| `slop-glow` | A gradient or blurred glow (`filter: blur` ≥ 40 px) in the purple-blue band (hue 235–300°, saturation ≥ 0.45, other stops blue, cyan or pink) covering at least a quarter of the first screen (or of the card), reported once; or `--accent` or a button filled with a default Tailwind indigo (`#6366f1`, `#4f46e5`, `#4338ca`, `#3730a3`, `#8b5cf6`, `#7c3aed`, `#a855f7`) |
| `card-row` | Pages: a row of three or four cards of the same width (within 4 px, each ≥ 160 px) and structure, each an icon (≤ 64 px), then a heading, then text. Reported once per row |
| `uniform-surface` | Pages: six or more card-like boxes (a border or shadow, a background unlike their parent's) that all share one radius (≥ 4 px) and one shadow |
| `type-scale` | Pages that declare `--text-*` or `--font-display`/`--font-body`: an `h1`/`h2` whose size is more than 1 px from every `--text-*` step (the finding names the nearest), or whose font is neither display nor body |
| `intent` | A button or button-like link whose text says it destroys something (delete, remove, discard, erase, revoke, reset, cancel subscription, close account) or that has `data-intent="destructive"`, coloured neither red nor with `--danger`; or a primary action (`type="submit"` or `data-intent="primary"`) styled exactly like a button next to it |

| `gradient-text` | A heading painted with `background-clip: text` and a gradient |
| `nested-cards` | Pages: a card-like box (border or shadow, radius ≥ 4 px, a fill) inside a wider one. Not in diagrams |
| `icon-tile-stack` | Pages: three or more icons in tinted rounded tiles (28–88 px) directly above a heading, in one section |
| `hero-eyebrow-chip` | Pages: a pill (≤ 40 px tall, ≤ 48 characters, fully rounded, filled or bordered) directly above the first-screen `h1` |
| `kicker-above-heading` | Pages: a small (≤ 16 px) upper-case, letter-spaced (≥ 0.05em) line directly above a heading, three or more times |
| `gray-on-color` | Pages: neutral grey text (saturation < 0.08) on a saturated background (≥ 0.4) |
| `hard-offset-shadow` | Pages: three or more elements with a zero-blur offset shadow |
| `italic-serif-display` | Pages: the first-screen `h1` in an italic serif |
| `overused-font` | Pages: the body or hero font is Inter, Roboto, Arial, Open Sans, Helvetica or the system stack, unless a font token (`--font-body`, `--font-display` or the page's own `--font…`) names it |
| `cream-palette` | Pages: a warm cream page background (OKLCH lightness ≥ 0.93, chroma 0.008–0.05, hue 60–100°), unless a background token (`--bg`, `--surface`, `--paper`…) sets it |
| `em-dash-overuse` | English pages (or no `lang`): more than one em dash per 100 words of body copy, at least 3, in 150 words or more |
| `marketing-buzzword` | English pages: two or more stock phrases in headings, buttons and short links ("seamless", "unlock", "supercharge", "revolutionize", "next-level", "empower"…) |
| `monotonous-spacing` | Pages: five or more full-width sections with the same top and bottom padding |

For a deliberate exception (a brand that really is purple, three equal pricing tiers), put `data-od-allow` on the element or an ancestor, listing the codes: `<html data-od-allow="slop-glow">`. The agent doesn't add it just to pass. The destructive words are English; on other pages use `data-intent`.

The thirteen tells from `gradient-text` to `monotonous-spacing` come from the [Impeccable](https://github.com/pbakaus/impeccable) study (rules re-written for the kit's page checks, not copied) and are reported once per page.

**Rhythm** (pages; warnings, once per page). The measurable craft rules, with thresholds wider than the craft docs so a finding is a clear miss:

| Check | Finds |
|---|---|
| `line-length` | At desktop width (≥ 1000 px): paragraphs, list items and quotes of 120+ characters averaging more than 90 characters per line over at least two lines. One finding with the count |
| `leading` | Body text (≤ 22 px, 60+ characters, two lines or more) with a line height below 1.3 or above 1.9, or a heading over 32 px above 1.4. At most 3 |
| `spacing-scale` | When the page declares two or more `--space-*` tokens: padding, gaps and block margins (≥ 4 px) more than 2 px from every step. One finding naming the three commonest off-scale values and their nearest steps |
| `accent-count` | More than three separate elements filled or outlined with `--accent` within one screen-high band |

On live sites ([`audit_feima_design_site`](#audit_feima_design_site)) the rhythm checks and the thirteen tells are notes until a taste calibration includes them.

**Accessibility in states** (pages only; decks, posters and cards skip them; `states: false` turns them off):

| Check | Finds |
|---|---|
| `state-contrast` | At desktop width, with `:hover`, then `:focus` and `:focus-visible` forced on up to 60 buttons, links, inputs and `[tabindex]` elements: text below 4.5:1 (3:1 for large text) in a state that changes the element. Text over images or gradients is listed as not checked |
| `focus-visible` | An error: an element that shows no visible change when focused (no outline, and no change of shadow, border, background, text decoration or `::before`/`::after`). The browser's own outline counts, so only pages that remove it without a replacement fail |
| `tap-target` | On the phone viewport: an interactive element smaller than 24×24 px whose 24 px circle touches another target (WCAG 2.2 target size, with its spacing exception). An error below 16 px. Links inside running text and labelled checkboxes are exempt |
| `reflow` | An error: at 320 px wide (WCAG 1.4.10), the page scrolls sideways or clips text. Not repeated when the phone viewport already scrolls sideways |
| `reduced-motion` | When the page animates: with `prefers-reduced-motion: reduce`, a transition longer than 200 ms still running. Canvases (three.js) are exempt |
| `motion-no-reduced-path` | An error: with `prefers-reduced-motion: reduce`, an animation longer than 200 ms (an entrance or a loop) still running, or an element with `will-change: transform` or an inline transform still moving (a script loop such as GSAP) |

**Structure and accessibility** (pages, mini-apps and emails; posters, cards, slides and diagrams skip them). At the first viewport, before the state checks, the check injects [axe-core](https://github.com/dequelabs/axe-core) and runs its WCAG 2.0, 2.1 and 2.2 A and AA rules, plus three best-practice rules on headings and landmarks. Each failing rule is one finding, coded `a11y-<axe rule id>` and naming the success criterion and up to three elements; serious and critical rules are errors, the rest (and the best-practice ones) warnings. Emails run only the rules that apply to mail (language and data tables). axe's colour-contrast, target-size and meta-viewport rules are left to the kit's own `contrast`, `tap-target` and `zoom-disabled`, and its image-alt rule reports as `missing-alt`. If axe can't run, the check says so in `warnings` and carries on. Every finding carries its [quality rule](quality-rules.md) as `rule` (title, source, enforcement).

| Check | Finds |
|---|---|
| `a11y-<rule>` | An axe-core rule failing, for example `a11y-html-has-lang`, `a11y-label` (a form field with no label), `a11y-button-name`, `a11y-link-name`, `a11y-heading-order` (a warning), `a11y-landmark-one-main` (a warning) |
| `missing-alt` | An image with no `alt` attribute (decorative images use `alt=""`) |
| `zoom-disabled` | An error: a viewport meta tag with `user-scalable=no` or `maximum-scale` below 2 |
| `text-spacing` | An error: with WCAG 1.4.12 text spacing applied (line height 1.5, letter spacing 0.12em, word spacing 0.16em, paragraph spacing 2em), text that newly overflows its box or overlaps another element. At most 5 |
| `non-text-contrast` | A warning: a form field whose border or ring is below 3:1 against the page and whose fill doesn't reach 3:1 either, or a focus outline below 3:1 against what is behind it (WCAG 1.4.11) |

Suppress one with `data-od-allow` as for taste checks, e.g. `data-od-allow="a11y-heading-order"`; `zoom-disabled` and `text-spacing` read it from `<html>`.

**The other colour scheme** (pages and mini-apps; diagrams skip it). When a page declares a second scheme (a `prefers-color-scheme` media rule, or a `dark`/`light` selector such as `[data-theme="dark"]`, `.dark` or `[data-mode]` that sets colours or custom properties), the check switches to the scheme it didn't render first, at desktop and the narrowest phone width, and runs `contrast`, `state-contrast` and `non-text-contrast` there again. Those findings start with "In dark mode:" (or "In light mode:") and carry `scheme`. A desktop screenshot of that scheme is added to the run for the critic. Dark-first pages are checked in light. If the page looks the same after the switch, nothing more is reported; if the switch fails, the check says so in `warnings`. The site audit does the same at desktop and saves `desktop-dark.png` (or `desktop-light.png`).

| Check | Finds |
|---|---|
| `dark-hardcoded-surface` | A warning, in dark only: an opaque light background (luminance above 0.6) covering at least 10% of the viewport that didn't follow the switch |
| `dark-invisible-asset` | A warning, in dark only: a logo or icon (an image or inline SVG of at least 16 px) below 1.5:1 against what it sits on, such as a black logo on the dark page |
| `dark-mode-missing` | Info: the brief asks for dark mode, light mode or a theme switch, and the page declares no second scheme |

Charts get `chart-series-contrast` per scheme too: a series colour below 3:1 on the dark background is reported as info, "In dark mode: …".

**Motion** (pages, mini-apps and films whose source has transitions, animations or script motion; warnings). The check plays the design on the virtual clock: 3 seconds of load, then four scroll steps. It lists what moves from `document.getAnimations()` and every element's computed transitions (what hover and focus will run), plus inline style changes made by scripts, which it reports as inferred. Films (a video recipe or a `data-duration` storyboard) get only `motion-crowded` and `motion-off-vocabulary`. `motion: false` skips this pass.

| Check | Finds |
|---|---|
| `motion-slow-ui` | A transition over 500 ms: UI feedback that slow feels sluggish |
| `motion-linear-ui` | Linear easing on a UI transition, except on spinners, progress bars, marquees and tickers |
| `motion-layout-property` | A transition or animation of `width`, `height`, `top`, `left`, margins, padding or other layout properties instead of `transform` and `opacity` |
| `motion-crowded` | More than 6 elements starting to move within 100 ms (outside a stagger) |
| `motion-off-vocabulary` | When the page declares motion tokens on `:root`: a duration more than 10% away from every [motion vocabulary](../guides/design-systems.md#motion-vocabulary) value, or an easing that isn't one of its `--ease-*` curves |

**Portfolio** (only designs registered with [`portfolio`](#register_feima_design_artifact); all warnings except `portfolio-internal`):

| Check | What it reports |
|---|---|
| `portfolio-first-screen` | The home page (screen `index`) at phone 390×844 and desktop 1440×900: the designer's name, role, a contact link (`mailto:`, `data-od-contact`, LinkedIn or a contact page) or the top of the first `data-od-project-card` isn't on the first screen |
| `portfolio-summary` | A case study (`data-od-case-study="<slug>"` on `<body>`) without a `data-od-summary` block, or whose summary lacks the project's role or an outcome |
| `portfolio-case-study-length` | A case study's body, outside navigation, footer and the summary, under 500 or over 1,800 words |
| `portfolio-alt-missing`, `portfolio-alt-draft` | A picture without alt text, or whose library alt text the designer hasn't confirmed |
| `portfolio-page-weight` | The page and the files it loads over 3 MB |
| `portfolio-link-broken` | A live product link (`data-od-live`, or a library `live` link) that answers 400 or more or doesn't answer within 5 s; local server only, at most 12 links |
| `portfolio-internal` | An error: an internal project, or an internal picture (by `data-od-asset` or its copied file name) |
| `deck-timing` | Interview decks: the `data-od-minutes` of the slides that aren't `data-od-backup` add up to more than 10% away from the talk's length ("runs 13 minutes over") |
| `deck-minutes-missing`, `deck-notes-missing`, `deck-backup-missing` | Interview decks: a slide without a minute budget or presenter notes (`aside.notes`), or no backup slides |
| `portfolio-untagged-image` | A picture with no `data-od-asset` (and not `alt=""` or `data-od-decorative`), which the privacy ceiling can't see |
| `portfolio-ceiling` | An error, for designs made for a target: a project or picture stricter than the target's ceiling |
| `portfolio-noindex` | An unlisted target's site page without `<meta name="robots" content="noindex">` |
| `review-anonymity` | An error, for a review version: a name, email, profile link, employer, client or live link from the library still in the page (text, alt text, file names, title, meta and Open Graph tags, link targets) |
| `platform-limit` | A share design's export over its platform's upload limit (an error when the limit is confirmed, a warning when it is unverified or only recommended) |
| `portfolio-piece-count`, `portfolio-piece-title` | School targets: a number of `data-od-piece` slides other than the school's, or a piece without a title |
| `portfolio-criteria` | Promotion targets: a criterion missing from the criteria map (`data-od-criterion`) |

Hover and focus are forced through the Chrome DevTools Protocol, so effects run by scripts (`mouseenter`) aren't seen. Several elements failing the same check are reported as one finding listing five of them and the count. These checks add no screenshots unless they find an error; then a crop of the first element with no focus indicator (`focus: …`) and the 320 px render (`reflow 320px`) come after each viewport's first screen, within `maxImages`. They add about half a second to a typical page check.

#### App screens, flows and app tokens

Pages made from an [app-screens](../guides/app-screens.md) entry (or with `data-od-state` frames) get the **states pass**. Each `data-od-state` frame is shown on its own and checked at every viewport; findings in a frame other than `default` carry its name (`empty state: …`). With two or more frames, a **states board** (every frame side by side) is attached second.

| Check | Finds |
|---|---|
| `state-missing` | A table, list, fetched panel or form designed only populated: no `empty`, `loading` or `error` frame |
| `dead-control` | A toggle, tab, `aria-pressed`/`aria-expanded`/`aria-selected` control or sort header that changes nothing on the page when clicked (up to 40 are clicked) |
| `stress-overflow` | With names 60 characters long, numbers like 9,999,999 and text 2.5 times as long swapped in: text pushed out of its box. Only problems the page didn't already have are reported |
| `stress-truncation` | In the same pass: text cut with an ellipsis and no `title` or other way to read it in full |
| `large-text-overflow` | With the root text size at 20 px (a larger system text setting): text pushed out of its box or overlapping. Only problems the page didn't already have are reported |
| `sample-data-missing` | A `data-od-bind` or `data-od-repeat` path the data file doesn't have, or binds with no data file (an error) |
| `chart-data-missing` | An error: a [kit chart](../guides/data-and-charts.md#charts) (`data-od-chart`) whose collection or column isn't in the data |
| `chart-empty` | An error: a kit chart whose collection has no rows or no numbers |
| `chart-unsupported` | An error: a `data-od-chart` type the kit doesn't draw |
| `sample-data-thin` | A repeated table or list with fewer than 12 records or no value of 30+ characters, or a hand-written app table with fewer than 6 rows |
| `items-promised` | The brief or the screen's flow plan names a count ("6 products") and the matching list renders fewer |
| `screen-economy` | The first screen of an app screen has no visible button, link or field, or one image, video, canvas or empty box covers more than half of it. `data-od-screen="splash"` on `<body>` exempts a splash screen |
| `copy-edit-original-missing` | An element marked `data-od-copy-edit` (rewritten text in a [redesign](../guides/redesign-a-website.md)) with no `data-od-original` holding the site's original words |
| `concept-unmarked` | A redesign (`data-od-redesign` on `<body>`) with no concept ribbon (`data-od-concept`) and no `data-od-owned` |
| `device-double-frame` | A screen with `data-od-device` that also draws a status bar, notch, home indicator, device frame or title bar of its own, which the kit already draws |

A screen with `data-od-device` (see [Device frames](../guides/app-screens.md#device-frames)) is checked at its device's screen size instead of the usual viewports: `iphone` 390 × 763, `android` 412 × 867, `tablet` 1024 × 724 and 768 × 980, `desktop-app` 1280 × 800. An app screen without a device is also checked at `tablet-1024` and `tablet-768`, whose screenshots are attached only when they have findings.

`data-od-stress="off"` on an element leaves it out of the stress pass.

On a dashboard, data report or finance report, or any page with a kit chart, the check adds notes for the common chart mistakes (see [Data and charts](../guides/data-and-charts.md#what-the-check-reports)): `chart-series-contrast`, `chart-unlabelled`, `chart-axis-truncated`, `chart-too-many-series` and `kpi-no-period`.

With `collectionId`, the check also reads the links between screens:

| Check | Finds |
|---|---|
| `flow-broken-link` | An error: a link to a `.html` file or `data-od-goto` screen that isn't in the collection |
| `flow-dead-end` | A screen that links nowhere (the shared navigation counts), unless its `<body>` has `data-od-end` or the plan marks it `end` |
| `flow-unfilled` | A planned screen that isn't registered, or is empty |
| `flow-unlinked` | A planned link (`from`, `trigger`, `to`) that its screen doesn't have |
| `flow-nav-drift` | A screen that writes its own navigation (with different labels) instead of including `_shared/nav.html`, a missing shared navigation, or one without the plan's items |
| `task-unreachable` | An error: a task in the plan's `tasks` with no chain of real links (the shared navigation counts) from its start screen to its end screen |
| `task-too-long` | A task whose shortest path takes more steps (links followed) than its `maxSteps`, with the path |
| `store-rules` | In a collection with sign-up or paywall screens: no reachable account deletion, a paywall without restore, terms, privacy or the price and period, and a permission request with no reason. Info notes, or warnings when the brief says the app ships to the App Store or Play |

On a design system [saved from an app](../guides/design-from-your-app.md), two more:

| Check | Finds |
|---|---|
| `token-undefined` | `var(--x)` with no fallback, defined neither in the page nor in the design system |
| `token-hardcoded` | A raw colour equal to one of the app's tokens (warning), or a length equal to its radius or spacing token (info), naming the token and the file and line it comes from |
| `app-design-system-stale` | Info: a file the app design system's tokens or components were read from changed or went away after it was saved; names the files and suggests a re-scan |

When the brief had a [`baseScreen`](#prepare_feima_design_brief), a **base vs new** sheet (the base on the left, the new design at the first viewport on the right) is attached second.

#### Saved check runs

Each check that renders saves its screenshots and a findings summary to `.open-design/.checks/<entry>/<time>/`, keeping the last 5 runs per artifact. The result lists the saved image paths and, when there's an earlier run, its folder and how the error and warning counts changed (for example `errors 2 → 0`). Terminal agents such as Claude Code and Codex CLI don't show tool images to you, so this is how you see them: in the [browser preview's](../guides/browser-preview.md#checks) Checks panel, before and after side by side, or by opening the files. Add `.open-design/.checks/` to `.gitignore` if you don't want them committed.

For a 3D scene (a canvas marked `data-od-webgl`, or a three.js import), the check renders with software WebGL, waits for the scene's `window.odScene.ready`, and reports `webgl`: an error when the canvas has no WebGL context, a warning when it's one flat color. Export reports the same finding. See [3D objects](../guides/3d-objects.md).

When the scene also exposes `window.odScene.scene`, `camera` and `renderer` (the [3D object](../guides/3d-objects.md) ready contract), the check adds:

- **A review sheet**, attached second: one image with four views of the object. **overview** is a three-quarter view at 25°, **closeup** is nearer, **low** is level with the object's base (it shows floating parts), and **wireframe** shows the geometry on grey. The check pauses the page's animation loop, frames each view on the object's bounds from that view's direction, renders it directly and then restores the page. Meshes marked `userData.odStage = true` (a ground or an environment) and `ShadowMaterial` grounds are left out of the framing. `odScene.subject`, `odScene.focus` and `odScene.views` can override the framing.
- **3D evidence** in the text: the overview's color entropy, edge density, contrast and dominant-color share, plus the renderer's draw calls, triangles, geometries and textures. These are hints for the reviewer, not findings.
- **`webgl-budget`** (warning): the scene renders more than 300,000 triangles, 400 draw calls or 64 textures, which is slow in the software rendering that checks and exports use.

A three.js page without the handles gets a note saying how to enable the views.

**Errors**, each prefixed `Check failed (<code>)`: `invalid-args`, `not-found`, `not-registered`, `unsupported-kind`, `no-browser` and `capture-failed`, with the same meanings as [export's](#export_feima_design_artifact). On `no-browser`, the agent skips checking and tells you once.

For checks of spreadsheet rows (`data`) or of every shape of a fluid poster (`shapeSheet`), use `export_feima_design_artifact` with `checkOnly: true`.

**Example (MCP arguments):**

```json
{ "entryPath": ".open-design/coffee-landing/coffee-landing.html", "viewports": [{ "name": "tablet", "width": 768, "height": 1024 }] }
```

### export_feima_design_artifact

Renders a registered artifact in a headless browser (an installed Chrome, Edge or Chromium, never downloaded) and writes the result under the artifact's own `exports/` folder. The packaging formats `standalone` and `site` need no browser. The artifact's source files are never modified.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | one of these two | The registered artifact's entry file. |
| `collectionId` | string | one of these two | Export a whole collection as one [clickable prototype](../guides/app-screens.md#share-a-clickable-prototype): `<collection>/exports/<collectionId>-prototype.html`, one self-contained file (assets inlined, shared navigation included) in which links switch screens, with a corner menu to jump to any screen. Other arguments are ignored. |
| `format` | `png` · `jpeg` · `pdf` · `pptx` · `standalone` · `site` · `email` · `paste` · `mp4` · `webm` · `gif` · `mov` · `video-package` · `hyperframes` · `photo-order` · `svg` · `claude-design` · `claude-slides` | no | Default `png` (`pdf` for a photo book or a printed menu). `pdf` works for decks (one page per slide) and pages (printed, vector). `pptx` is for decks only. `standalone` writes one self-contained `exports/<name>.html`. `site` writes a deploy-ready `exports/site/` folder. See [Share and publish](../guides/share-and-publish.md). `email` writes an inbox-ready `exports/<name>.email.html` and `.email.txt` ([HTML email](../guides/html-email.md)). `paste` writes `exports/<name>.<target>.html` for pasting into another editor. `mp4`, `webm`, `gif` and `mov` (ProRes) [render an animation frame by frame](../guides/export-animations.md) and need an installed ffmpeg. `video-package` writes `exports/<name>-package.zip` for a video editor: the MP4, `.vtt` and `.srt` captions, a WAV stem per sound track, a clear MOV per `data-od-layer` element, `MOTION.md` and a `README.txt` with a timecoded cue list ([Hand off to a video editor](../guides/export-animations.md#hand-off-to-a-video-editor)). `hyperframes` writes `exports/<name>-hyperframes.zip`, a [HyperFrames project](../guides/export-animations.md#hyperframes) (takes `width`, `height` and `duration`). A [photo book](#render_feima_design_photo_book) takes `pdf` (`<name>-interior.pdf`, one PDF page per printed page with trim and bleed boxes, photos at 300 dpi, and `<name>-cover.pdf` when the spine is known; it stops on page-count, resolution and safe-area errors, and uses the book's own printer) or `photo-order` (`<name>-photos.zip`: its photos renamed in book order, with `captions.txt`, for sites that only take photos through their own editor). A [printed menu](#render_feima_design_menu) takes `pdf`: `<name>-<format>.pdf` (`-marks` with crop and fold marks, the default on folded formats), one PDF page per side of the sheet with trim and bleed boxes. `claude-design` writes a Claude Design canvas folder, `exports/claude-design/`: `project/canvas.json` (boards in one row, 80 px apart, fixed at the design's size or `expand: "fill"` for a fluid page), one `<name>.dc.html` artboard per page or collection screen (links between screens point at each other's artboards), and `uploads.json` with `uploads/` (pictures and local fonts, standing in the artboards as `__od_upload_N__` until publish). Google Fonts stay linked; other fonts get a Google stand-in after them. A page with scripts is taken as the browser shows it, and its canvas, iframe, object, embed and video elements become pictures (`export-flattened`). `claude-slides` (decks only) writes a Claude Slides deck folder, `exports/claude-slides/`: `project/deck.json`, `project/deck.css` and `project/slides/s<N>.html`, each one `<section>` at 1920×1080 (1440×1080 for 4:3) with the slide's text as real text, shapes and pictures pinned in groups of at most 20, the rest in a background picture, and its notes in a last `<aside>`; a slide the format can't hold faithfully becomes one picture. Put either in Claude with [`publish_feima_design_artifact`](#publish_feima_design_artifact), `provider: "claude-design"`. |
| `quality` | integer 1–100 | no | JPEG quality. Default 90. |
| `part` | string | no | `svg` only: the `data-od-id` of the drawing to export (a logo, an icon, a chart). The file is `exports/<name>-<part>.svg`. See [SVG files](../guides/svg-logos-icons.md#svg-export). |
| `svgProfile` | `web` · `office` · `figma` · `canva` · `print` | no | `svg` only: the app the file is for. `web` (default) keeps `currentColor` and live text; `office` writes colours as attributes for PowerPoint and Word; `figma` names layers from `data-od-id`; `canva` outlines text, writes SVG 1.1 and stays under 3 MB; `print` outlines text. Other profiles add `.<profile>` to the file name. |
| `width`, `height` | integer 16–8192 | no | CSS pixels, given together. They override the skill's size for images, the measured slide size for decks, or the page size for page PDFs. |
| `scale` | number 1–3 | no | Device scale factor. Default 2 for deck `pptx`/`pdf`, 1 otherwise. |
| `selector` | string | no | Images only: export each matching element as its own image, e.g. `[data-od-card]`. Can't be combined with `pdf`, `pptx` or `slides`. |
| `maxBytes` | integer | no | Per-file byte budget. Oversized images are re-encoded as JPEG at quality 90 down to 40. For `pdf`/`pptx` it only warns. |
| `deck` | boolean | no | Force deck (`true`) or page (`false`) handling. Detected automatically when omitted. |
| `slides` | integer[] | no | Decks only: 1-based slide numbers, e.g. `[1, 3]`. With `png`/`jpeg` you get one image per slide; with `pdf`/`pptx`, only those slides in that order. |
| `editable` | boolean | no | Decks with `format: "pptx"` only: write `exports/<name>-editable.pptx` with text boxes, shapes and pictures you can edit, over a background picture for what PowerPoint can't draw. The result lists what stayed a picture on each slide and the fonts used. See [Editable PowerPoint](../guides/export-decks.md#editable-powerpoint). |
| `badge` | boolean | no | `standalone`/`site` only: add the closeable "Made with Feima Design" footer badge. Default: on for `site`, off for `standalone`. See [the badge](../guides/share-and-publish.md#the-made-with-feima-design-badge). |
| `baseUrl` | string | no | `site`: the https address the bundle will be served from, so the preview image (`og:image`) gets a full URL. `email` and `paste`: where the artifact's files are hosted; relative image and link URLs are rewritten against it. |
| `embedAssets` | boolean | no | `standalone` only: download the remote assets the page declares (a [3D scene](../guides/3d-scenes.md)'s scene spec `assets`, or a [3D object](../guides/3d-objects.md)'s `application/od-assets+json` block: HDRIs, textures, glTF models with their files) and embed them in the page, so it works offline and as a [Claude artifact](../guides/share-and-publish.md#a-claude-artifact). The result lists each embedded asset and the page's size; it warns from 12 MB and fails above 16 MB (`too-large`), naming the largest assets. An asset that can't be downloaded is reported and left as its URL. The source file doesn't change. |
| `maxResolution` | `1k` · `2k` · `4k` | no | With `embedAssets`: the highest Poly Haven resolution fetched for textures and HDRIs. Default `1k`; 2k and 4k rarely fit in 16 MB. Models keep the resolution the page uses. |
| `target` | `wechat` · `notion` · `newsletter` · `generic` | with `paste` | Where the HTML will be pasted. See [Paste into WeChat, Notion and newsletters](../guides/paste-html.md). |
| `preset` | [format id](#canvas-formats) | no | Use a canvas format's settings instead of `width`/`height`/`selector`/`maxBytes`. A screen format captures each `[data-od-card]` at its size within its byte budget. A fluid design is reflowed to the preset's shape first, and for print the bleed is added to it. A print format writes a [print-ready PDF](../guides/posters.md#print-ready-pdfs) (the default format becomes `pdf`). Explicit arguments still win. Without `preset`, the format the artifact was registered with is used. |
| `bleed` | number 0–20 | no | Print PDFs only: bleed in mm on every side. Default: the format's. |
| `cropMarks` | boolean | no | Print PDFs only: add crop marks at the trim corners, in a 10 mm slug around the page. |
| `dpi` | integer 150–600 | no | PNG or JPEG of a print format only: the resolution. Default 300. The image is the bleed box at this dpi (a `trading-card` is 825×1125 px), and the dpi is written into the file. Not with `scale`. Over 8192 px a side is refused, naming the largest dpi that fits. |
| `printHouse` | string | no | A [print-house profile](#list_feima_design_print_houses) id, such as `boardgamesmaker`. Each card face is written at that printer's exact upload size and file type, removing only bleed, and the result names the page the size came from. Fails if the design's format isn't one the printer takes. Not with `dpi`, `scale`, `width`/`height`, `presets` or `selector`. See [Send cards to a print house](../guides/posters.md#send-cards-to-a-print-house). |
| `checkOnly` | boolean | no | Load the page and run [preflight](../guides/posters.md#preflight-checks) only. No files are written and the manifest isn't changed. |
| `data` | string | no | A workspace-relative CSV, XLSX or JSON-array file for [one output per row](../guides/posters.md#one-per-row-from-a-spreadsheet). At most 200 rows. Every `data-od-field` and `data-od-qr-field` in the page must have a column. Not for decks. |
| `sheet` | string | no | With an XLSX `data` file: the sheet to read. Default: the first. |
| `nameField` | string | no | With `data`: the column that names each row's file (slugified and made unique), e.g. `poster-ada-lovelace.png`. Default: row numbers. |
| `split` | boolean | no | With `data` and a PDF: one PDF per row instead of one multi-page PDF. |
| `presets` | [format id](#canvas-formats)[] (1–15) | no | Fluid designs only: several shapes in one export, each reflowed and checked at its own shape, written as `<name>-<format>.<ext>` (PDF for print shapes, PNG for screen shapes unless `format` is given). Not with `preset`, `width` or `height`. With `data`: one file per row per shape, at most 400. |
| `shapeSheet` | boolean | no | Fluid designs only: also write `exports/<name>-shapes.png`, the design at every shape in `presets` (default: the poster and social formats, not headers, banners or ads), each marked when preflight found errors. With `checkOnly`, it's the only file written. |
| `fps` | integer 1–60 | no | `mp4`/`webm`/`gif`/`mov` only: frames per second. Default 30 (15 for GIF). See [Export animations](../guides/export-animations.md). |
| `duration` | number 0.5–300 | no | `mp4`/`webm`/`gif`/`mov` only: length in seconds, up to the [film length cap](../guides/export-animations.md#film-length) (300 s locally, 60 s on the hosted gateway unless set). Default: the sum of the frames' `data-duration`, else the longest CSS or Web animation, else 6. Films over 60 s render in 30 s segments. |
| `scene` | integer or string | no | `mp4`/`webm`/`gif`/`mov` only: export one scene, a `data-duration` frame by number from 1 or by its `data-od-id`, as `exports/<name>-scene-<n>.<ext>`. Sound and captions are trimmed to it and start at 0. Not with `range`. |
| `range` | `[start, end]` seconds | no | `mp4`/`webm`/`gif`/`mov` only: export only that part of the film, as `exports/<name>-<start>s-<end>s.<ext>`, with sound and captions trimmed to it. |
| `loop` | boolean | no | `gif` only: loop forever. Default true. |
| `audio` | string | no | `mp4`/`webm` only: a workspace sound file laid under the whole film, trimmed to it with a 0.5 s fade out. `<audio>` tracks in the page (`data-start`, `data-duration`, `data-volume`, `data-fade-in`, `data-fade-out`) are mixed too; the mix is normalised to about −14 LUFS. Sound made in code (`<audio-cue>` elements or a `data-od-sound` script) is rendered and mixed in too, and the result reports `sound` as `made`, `supplied`, `both` or `none`. Nothing is downloaded. See [Sound](../guides/export-animations.md#sound). |
| `audioVolume` | number 0–1 | no | Volume of `audio`. Default 1. |
| `captions` | string | no | `mp4`/`webm`/`gif`/`mov` only: a workspace SRT, WebVTT or JSON transcript file (Whisper-style `segments` with `start`, `end`, `text` and optional `words`, in seconds). Captions are drawn into the frames inside the safe area and `exports/<name>.vtt` is written. Page cues marked `data-od-caption` are used too. See [Captions](../guides/export-animations.md#captions). |
| `burnCaptions` | boolean | no | `false` writes only the `.vtt` sidecar. Default true. |
| `captionStyle` | `plain` · `boxed` · `lower-third` · `karaoke` · `pop` · `outline` | no | Films: how captions look, every colour from the design system's readable pairs. `karaoke` colours each word in the accent as it is spoken and `pop` shows one or two words at a time; both need word times (WebVTT inline timestamps or a JSON transcript with words) and fall back to `plain` with `caption-no-word-times` without them. The export warns `caption-low-contrast` (under 4.5:1 against the frame under it) and `caption-covers-focus` (over an element marked `data-od-focus`). See [Captions](../guides/export-animations.md#captions). |
| `captionPosition` | `bottom` · `middle` · `top` | no | Films: where captions sit inside the safe area. Default `bottom`. |
| `captionSize` | `s` · `m` · `l` | no | Films: caption size. Default `m`. |
| `captionsByLanguage` | object | no | Films: a language tag to a caption file, e.g. `{"en": "en.vtt", "es": "es.vtt"}`. Writes `exports/<name>-<lang>.<ext>` and `<name>-<lang>.vtt` for each, with the same picture, sound and timing. Not with `captions`. |
| `shell` | boolean | no | Device screens (`data-od-device` on `<body>`): PNG and JPEG exports show the screen in the kit's device frame by default; `false` exports the bare screen at the device's screen size. Not for PDF or other formats. |
| `transparent` | boolean | no | `png`, `mov` and `webm`: capture without the page background, so whatever the design doesn't paint is transparent (cut-outs such as a [3D product shot](../guides/3d-objects.md)). The page, and a 3D scene's renderer, must have a transparent background; a warning says when every pixel came out opaque. Not re-encoded to fit `maxBytes`. For films, `mov` is written as ProRes 4444 with alpha and `webm` as VP9 with alpha, for a logo sting or lower third laid over footage; `mp4` and `gif` refuse it. |
| `view` | string | no | A presentation image of the design in a view instead of the design itself: `frame` (the design's own frame), `paper`, `slide`, `feed-card`, `inbox`, or `mockup:<id>` (a kit scene, or `mockup:own:<id>` for the person's photo in `views/mockups/`). `png` or `jpeg` only; refused with print, preset, data, selector, slide, size and budget options. Saved as `<name>-frame-<view>.png` or `<name>-mockup-<id>.png`. See [presentation images](../guides/export-images.md#presentation-images). |
| `guides` | boolean | no | With `view: "paper"` on a print format: draw trim, bleed, safe area and folds. |
| `campaignSheet` | boolean | no | Fluid designs only: also write `exports/campaign-sheet.png`: the design at every shape in `presets`, plus the first screen of every other piece registered in the same collection (landing page, email…), each marked when it has errors. Next to it, `exports/campaign-sheet.json` lists each tile in order (label, shape preset or member entry path, exported file, image, error findings) and `exports/campaign-sheet-tiles/` holds each tile's image. See [Run a campaign](../guides/campaigns.md). |
| `moment` | string | no | `mp4`/`webm`/`gif` only: record one [interaction moment](../guides/interaction-moments.md) by id as a clip. |
| `moments` | `all` | no | `mp4`/`webm`/`gif` only: record every moment as its own clip, `exports/moments/<name>-<id>.<ext>`, with a PNG key frame beside it. A moment that fails its replay is skipped and reported. Can't be combined with `moment`, `fps`, `duration`, `audio`, `captions`, sizes or `preset`. On a [showcase](#showcase_feima_design), records the moments of every design in it. |

**Card backs:** a design with a `[data-od-card][data-od-side="back"]` element exports its faces as `<name>-front` and `<name>-back` (numbered when there are several fronts, and per row with `data`). A back with no bound fields is written once for the whole export, unless the printer wants one back per card. A print PDF puts the back on the page after its front, for double-sided printing.

**Result (text):** each written file with its pixel size, file size and format; for print images, the dpi (and, with `printHouse`, the printer and its source page); for decks, the slide count and the stage size and scale used; where the size came from; for print PDFs, the trim size, bleed and a note that the PDF is RGB; for page exports, the **preflight** findings, errors first ([the checks](../guides/posters.md#preflight-checks)); and any warnings (failed requests, blank slides, budget re-encoding). Details in [Export images](../guides/export-images.md), [Export decks and PDFs](../guides/export-decks.md) and [Posters and print](../guides/posters.md).

**Errors**, each prefixed `Export failed (<code>)`:

| Code | Meaning |
|---|---|
| `invalid-args` | An argument is out of range or a bad combination (the message says which). |
| `not-found` | No file at `entryPath`. |
| `not-registered` | [The file exists but has no manifest](../troubleshooting.md#export-failed-not-registered). |
| `unsupported-kind` | The artifact's renderer can't be rendered (e.g. React or Markdown). |
| `unsupported-format` | The kind doesn't support that format (see [exports by kind](artifact-manifest.md#exports-by-kind)). |
| `no-browser` | [No Chromium-family browser was found](../troubleshooting.md#no-chrome-edge-or-chromium-browser-was-found). |
| `selector-no-match` | The selector matched nothing visible. |
| `no-slides` | [Deck export found no slides](../troubleshooting.md#export-failed-no-slides). |
| `not-a-deck` | [PPTX or `slides` requested for something that isn't a deck](../troubleshooting.md#export-failed-not-a-deck). |
| `capture-failed` | The browser failed or timed out (each browser call is capped at 60 s). |
| `svg-not-a-drawing` | `svg`: the part or selector is text, a picture or a mixed block, not a drawing (export it as PNG, or the page as PDF). |
| `missing-references` | `standalone`/`site`: the page references a file that doesn't exist (the message names it and what referenced it). |
| `path-outside-workspace` | `standalone`/`site`: a reference (or a symlink) points outside the workspace. |
| `package-failed` | `standalone`/`site`: packaging failed for another reason, such as a size limit. |

**Example (MCP arguments):**

```json
{ "entryPath": ".open-design/pitch/pitch.html", "format": "pptx" }
```

```json
{ "entryPath": ".open-design/hack-night/hack-night.html", "preset": "a3", "cropMarks": true }
```

### adapt_feima_design_artifact

Instructions to re-compose a finished design for other canvas formats: the same message, copy hierarchy and design system, laid out again for each size instead of scaled. **It writes no design file.** If the master isn't in a [collection](../guides/generate-a-design.md#collections), it is added to a new one (`<name>-formats`, role `master`); that manifest change is the only write.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The registered master design. HTML only. |
| `formats` | [format id](#canvas-formats)[] (1–6) | yes | The target formats, each listed once. |
| `notes` | string | no | What the user said about the versions, passed into each one's instructions. |

For a **fluid** master (`data-od-fluid`), which already reflows to every shape, it returns `mode: "tune"` instead: per shape, instructions to check the master at that shape and fix it in place with that shape's `@container` rule, then re-check every shape with a shape sheet. No new file, no collection, no write.

**Result:** a short header, then `{ mode, collectionId?, adaptations: [{ mode, formatId, formatLabel, instructions, suggestedEntryPath?, registerArgs? }] }`. For a fixed master (`mode: "new-file"`), each entry's instructions include the master's HTML, that format's Canvas section and the re-composition rules. Write the file at `suggestedEntryPath` (`<master>-<formatId>.html`, next to the master) and register it with exactly `registerArgs`.

**Errors:** a missing or unregistered master, a renderer other than HTML, and unknown, repeated or too many formats.

### prepare_feima_design_edit

A **steering edit**: one verb on one part of a registered HTML design, and nothing else changes. It returns instructions for the agent and an `editId`; [`check_feima_design_artifact`](#check_feima_design_artifact) with that `editId` proves the edit. See [Steer one part of a design](../guides/steer-a-design.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The registered design. |
| `verb` | `bolder` · `quieter` · `denser` · `roomier` · `distill` · `polish` · `harden` · `calmer` · `snappier` · `smoother` | yes, unless `undo` | The direction. Each verb's meaning is in the [steering verbs craft doc](../../packages/content/local/craft/steering-verbs.md). |
| `scope` | object or string | yes, unless `undo` | Exactly one of `heading` (the section whose heading has that text), `region` (`header`, `hero`, `main`, `footer`, or `page` for `polish`, `harden`, `calmer`, `snappier` and `smoother` only), `selector` (matching one element), `id` (a `data-od-id`) or `commentId` (a preview comment's element). A string is read as a region name or a heading. |
| `notes` | string | no | The user's own words, passed into the instructions. |
| `undo` | string | no | An `editId` to undo: restores the design to the snapshot taken before that edit. Edits made after it must be undone first. |

What it writes: a `data-od-id` on the part when it has none (only that attribute, so the check can find the part after the edit), the snapshot and `edit.json` under `.open-design/.edits/<design>/<editId>/`, and the edit in the manifest's `metadata.edits` (the last 20; older snapshots are removed). It never writes the edit itself.

**Result:** `{ editId, verb, scope, snapshot }`, then the instructions: what the verb means (change, keep, avoid), the part's current HTML, the design's `:root` tokens, the scope rules (change only that part; keep its `data-od-id` and the copy; put CSS in rules that match only inside it, such as `[data-od-id="edit-pricing"] h2`), and the steps (edit, check with the `editId`, show the before and after, offer undo).

**Errors:** an unregistered or non-HTML design, an unknown verb, a scope that matches nothing or several parts (with candidates listed), a part of the shared navigation (`data-od-include`), a page-wide `bolder`, `quieter`, `denser`, `roomier` or `distill`, and an undo blocked by a later edit.

### create_feima_design_qr_code

Generates a QR code offline as SVG, writes it to `<artifact-dir>/assets/<name>.svg`, lists it in the manifest's `supportingFiles`, and returns inline markup to paste into the design. The markup carries `data-od-qr="<text>"`, so [preflight](../guides/posters.md#preflight-checks) decodes the rendered code and checks it. A QR code is generated data, not design, which is why this tool writes a file.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The registered artifact the code belongs to. |
| `text` | string | yes | What to encode, usually a full https URL. Up to 2000 characters. |
| `name` | string | no | File name under `assets/`. Default `qr`. Reusing a name replaces the file. |
| `errorCorrection` | `L` · `M` · `Q` · `H` | no | Default `M`. Use `H` when a logo will cover part of the code. |
| `margin` | integer 0–16 | no | Quiet zone in modules. Default 4, the standard. |

**Errors:** a missing or unregistered artifact, empty or overlong text, and an out-of-range `margin`.

## Sharing

### publish_feima_design_artifact

Packages a registered artifact into a deploy-ready folder (`exports/site/`) and composes step-by-step instructions to publish it as a link, with the host's own CLI and the user's own login, or as a temporary no-account link. **It deploys nothing and handles no tokens.** The instructions stop for the user's explicit yes before any deploy command. A second mode records the link afterwards. See [Share and publish](../guides/share-and-publish.md).

With `provider: "claude-design"`, it exports the design as a Claude Design canvas (a deck as a Claude Slides deck; see the `claude-design` and `claude-slides` formats of [`export_feima_design_artifact`](#export_feima_design_artifact)) and returns the steps for the agent's Artifact tool: create the artifact from the Design (or Slides) type, or reuse the one in `metadata.shares`; upload the files in `uploads.json` with `upload_asset`; call again with `uploads`; publish the folder with `publish_files`; record the link with `published`. Republishing first has the agent read the artifact and compare each artboard with the last export (each artboard root carries `data-od-export="<entry>#<hash>"`), naming the ones the person edited and asking before replacing them. Not offered in a managed folder or on the hosted server, where the Artifact tool can't read the files.

With `provider: "claude-artifact"`, it writes the `standalone` file (`exports/<name>.html`) instead, checks it against the Claude artifact viewer's limits (16 MB, and which hosts may serve scripts and stylesheets), and returns instructions for the agent to publish that file by its path with its own Artifact tool. The artifact is private until the user shares it, so there is no confirmation stage, and the badge is off unless asked. A page over 16 MB returns `artifact-too-large` and no instructions. Only agents with an Artifact tool (Claude Code, Claude Desktop) can use it.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `entryPath` | string | yes | The registered artifact's entry file. |
| `provider` | `netlify-temporary` · `cloudflare-temporary` · `netlify` · `vercel` · `cloudflare-pages` · `github-pages` · `claude-artifact` · `claude-design` | no | Where to publish. Omitted: the instructions list the choices for the user to pick. |
| `includeFiles` | string[] | no | Up to 10 files from this artifact's own `exports/` folder (e.g. an exported PDF) to host alongside the page, at `files/<name>` in the bundle and publicly downloadable at `<site URL>/files/<name>`. They're listed among the files going out at the confirmation stage. A path outside the artifact's `exports/`, a missing file or a duplicate name is an error, and nothing is built. The Canva flow uses this to give Canva a URL to import. |
| `badge` | boolean | no | Add the closeable "Made with Feima Design" footer badge. Default `true`, unless [`openDesign.share.badge`](settings-and-env.md#opendesignsharebadge) is off or [`OPEN_DESIGN_SHARE_BADGE`](settings-and-env.md#open_design_share_badge) is `0`. |
| `sync` | boolean | no | `claude-artifact` only (any other provider is an `invalid-args` error): carry the design's working files in the page, so [`restore_feima_design_artifact`](#restore_feima_design_artifact) can pick it up elsewhere. Stored as [`metadata.sync`](artifact-manifest.md#metadatasync); omitted, the stored setting is used, and `false` turns it off. See [Continue on another device](../guides/share-and-publish.md#continue-on-another-device). MCP only. |
| `uploads` | object | no | `claude-design` only, the second call: each placeholder (`__od_upload_N__`) mapped to the `/_blob/<id>` URL `upload_asset` returned for that file. The kit swaps them into the export and returns the `publish_files` step. |
| `published` | object | no | Record mode, after a successful deploy or publish: `{ provider, url, claimUrl?, expiresAt?, siteRef? }`. `url` and `claimUrl` must be `https:`; for `claude-artifact`, `url` is the `https://claude.ai/…` link and is also used as `siteRef`. Nothing is rebuilt. |

**Result (text):**
- Without `published`: the bundle's file list and preflight findings, then either the provider choices or the instructions for the chosen provider (check, confirm, deploy, report and record). For `claude-artifact`: the file's path and size, what won't load in the artifact, and the publish-and-record steps.
- With `published`: a confirmation. The link is stored in the manifest's [`metadata.shares`](artifact-manifest.md#metadatashares), replacing an earlier record for the same provider and site.

With sync on, the page to publish is `exports/<name>.sync.html`: the standalone page plus one `<script type="application/od-sync+json" id="od-sync">` block. The plain `exports/<name>.html` never carries it. The block counts toward the 16 MB budget: when page plus block would go over, the page is prepared without the block and the instructions say so (`artifact-sync-dropped`), so sync never stops the preview. The first time sync is on, the instructions tell the agent to say that anyone the artifact is shared with can read the files, and that earlier versions keep their copy.

**Example (MCP arguments):**

```json
{ "entryPath": ".open-design/launch/launch.html", "provider": "netlify-temporary" }
```

### restore_feima_design_artifact

Writes a synced Claude artifact's working files back into the workspace, so the design can be edited and republished here: on another device, in a new Claude Code cloud session, or after editing it in a chat without the kit. The agent first reads the artifact with its own Artifact tool, which saves the page to a file, and passes that file's path. **It makes no network request.** MCP only.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `pagePath` | string | yes | The page the Artifact tool saved: absolute, or relative to the workspace. In Claude Desktop with a folder, a path in the connected folder. |
| `artifactUrl` | string | yes | The artifact's `https://claude.ai/…` link. Recorded as the design's `claude-artifact` share, so the next preview publish updates the same artifact. |
| `overwrite` | boolean | no | Replace local files whose content differs from the artifact's. Default `false`. |

What it checks, all before writing anything:
- **The bundle.** One `application/od-sync+json` block, a known version, and every file's SHA-256. A file with `sha256: null` was edited outside the kit: it's written and reported. A mismatched hash fails the restore.
- **Paths.** Every file goes under the [output directory](settings-and-env.md#open_design_output_dir) at its recorded path. A path that is absolute, has a `..` segment or resolves outside it refuses the whole restore.
- **Local work.** A file that exists with different content stops the restore, and the result lists it, unless `overwrite` is `true`. Identical files are left untouched. The manifest counts as identical when only its share records and `updatedAt` differ.

**Result (text):** the files written, those already identical, those edited outside the kit, and the [`sources`](artifact-manifest.md#manifest-fields) the design was built from that aren't present here (the bundle lists them but doesn't carry them).

**Errors:** a page without a sync block ("published without sync"), a damaged bundle, an unsafe path, differing files without `overwrite`, and an `artifactUrl` that isn't a claude.ai link. Nothing is written in any of these cases.

**Example (MCP arguments):**

```json
{ "pagePath": "/tmp/artifact-abc.html", "artifactUrl": "https://claude.ai/artifact/abc" }
```

## Recurring jobs

MCP only: VS Code has no scheduler. See [Recurring design jobs](../guides/recurring-jobs.md) for the job file and the per-surface setup.

### start_feima_design_job_run

Starts one run of the job at `jobPath`. It validates the job file, listing every problem by field; works out the period key in the job's `timezone` (`2026-10-21` for `day`, the ISO week `2026-W43` for `week`, `2026-10` for `month`); and reads the run log `.open-design/jobs/<id>.runs.json`. When this period already has a `completed` run, it returns `skip` with a reason, unless `runNow` is set or (with `rebuildOnSourceChange`, the default) a workspace source's hash changed since that run. Connector snapshots aren't compared, since they're only refreshed during a run.

Otherwise it records a `started` run and returns:

- the `runId` and period key;
- the target: its entry path (`{period}` replaced in `series` mode), whether it exists, its `staleSources` and the preview link;
- the capabilities: `browser` (a browser found the way [export](#export_feima_design_artifact) finds one) and `cloud` (`CLAUDE_CODE_REMOTE` is `true`);
- the outputs to make and the captures skipped for lack of a browser;
- the brief and the ordered steps. Without a browser, the steps leave out [`check_feima_design_artifact`](#check_feima_design_artifact) and the captures. With a recorded `preview.url`, they republish that artifact through [`publish_feima_design_artifact`](#publish_feima_design_artifact) with `provider: "claude-artifact"`.

In a cloud session that isn't on the job's state branch, it returns steps to check that branch out (or create it) and to call the tool again, and records nothing.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `jobPath` | string | yes | The job file, e.g. `.open-design/jobs/weekly-kpis.job.md`. |
| `runNow` | boolean | no | Rebuild even though this period already has a completed run. Not for scheduled prompts. |

For a job with `refresh: data` whose target exists, start first sets the data file's `asOf` to the end of the period (or the newest date in the data, when that is later), then checks that the data still has every collection and column the page binds and charts. When it doesn't, the steps say to stop and finish the run `needs-review` with the `data-shape-changed` finding; otherwise they say to update the data files only and leave the page alone. Start also records a hash of the entry and its `_shared/*.html` fragments.

**Errors:** an invalid job file, by field: a missing `timezone`, a `series` `target` without `{period}`, a connector source without `snapshot`, or a `deliver` entry that names a public provider or social posting.

### finish_feima_design_job_run

Finishes a started run. It checks the target without a browser: missing local files the entry or its CSS references, empty `data-od-field` elements, leftover `{{`, `TODO` or Lorem ipsum, numbers on the page found in no recorded source, and (for a `preview` delivery) the standalone file against the artifact viewer's limits. Then it settles the status: `completed` only when no check reports an error, and `needs-review` when the job has `checks: required` and the run had no browser. Capture formats the job asks for are recorded as `skipped: no-browser` when the run had none. For a `refresh: data` job it also reports `refresh-edited-page` (an error) when the entry or a shared fragment changed since start, checks the data shape again, and records the values of the page's `kpi` charts; the summary then lists each KPI with its change from the last completed run ("Revenue $93,900.00, up 1.6% from the last run"). It writes the run record (status, period, source hashes, outputs, findings, times) and returns a one-paragraph summary plus the remaining steps: push the state branch in the cloud, and the commit, PR and connector deliveries only for a `completed` run.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `jobPath` | string | yes | The same job path. |
| `runId` | string | yes | The id `start_feima_design_job_run` returned. |
| `status` | `completed` · `needs-review` · `failed` | yes | How the run went. |
| `outputs` | object | no | `{ written?: string[], notMade?: [{ output, reason }] }`: the workspace paths written, and outputs not made with why (`no-browser`, `no-artifact-tool`, …). |
| `notes` | string | no | A sentence or two for the record and summary. |

**Errors:** a `runId` that isn't a started run of this job, or one already finished. Nothing is written.

## Assets

### find_feima_design_3d_assets

Searches [Poly Haven](https://polyhaven.com) for free CC0 3D assets and returns the direct file URLs a three.js page needs. **It writes nothing.** The [3D scene](../guides/3d-scenes.md) and [3D object](../guides/3d-objects.md) recipes use it for real sky light, PBR surfaces and models that shapes alone can't make convincingly.

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | yes | A few words: a material (`cobblestone`, `oak floor`), an object (`lantern`, `armchair`) or a sky (`sunset field`, `overcast`). |
| `type` | `hdri` · `texture` · `model` | yes | `hdri` for environment light and sky, `texture` for a PBR surface, `model` for an object. |
| `limit` | integer 1–10 | no | How many results. Default 5. |
| `resolution` | `1k` · `2k` | no | File resolution. Default `1k`; `2k` only for the hero object. |

**Result (text):** for each match, ranked by how many words match and then by popularity:
- the id, name and categories, plus size in meters and polycount for models (triangles can be up to twice the polygon count);
- the Poly Haven page and a thumbnail;
- the file URLs: the `.hdr` for an HDRI; diffuse, normal, roughness and ARM (AO, roughness, metalness) JPGs for a texture; the `.gltf` for a model;
- for a model, an `includes` map from each relative path inside the `.gltf` to its CDN URL. The `.gltf`'s textures live in other folders on the CDN, so a page loads models through a `LoadingManager` URL modifier built from this map. Offline copies that keep the relative layout don't need it.

Every result says the license (CC0: no attribution needed, free for any use) and carries the credit "Powered by Poly Haven (polyhaven.com)", which Poly Haven's API terms ask for. Requests identify the kit by User-Agent, and each type's asset list is fetched once per session. When Poly Haven can't be reached, the result says so and tells the agent to fall back to procedural materials.

**Example (MCP arguments):**

```json
{ "query": "lantern", "type": "model", "limit": 3 }
```

### list_feima_design_print_houses

Lists the card, sticker and photo book printers whose upload sizes the kit knows, from the content's `print-houses.json`. Each profile has the formats it takes with the exact pixel size, file type and dpi, how it wants card backs (`per-card`, `shared` or `none`), and the printer's own page the sizes came from, with the date they were checked. **It takes no arguments and writes nothing.** Pass a card printer's id as `printHouse` to [`export_feima_design_artifact`](#export_feima_design_artifact), and a book printer's (`lulu-hardcover`, `lulu-paperback`, or `bookbaby-paperback`) in a [photo book's plan](#render_feima_design_photo_book). For BookBaby, use US Letter and enter `spineMm` from the cover template in BookBaby’s Project Center. When the user's printer isn't listed, the agent exports at 300 dpi and asks them to check the size against the printer's upload page.

**Result (text):** one line per profile, then that advice.

## Integrations

### list_feima_design_integrations

Looks up the trusted third-party MCP servers a workflow step can use instead of a manual handoff: Canva, Figma, Notion, Google Drive, Slack, the posting services Buffer and Metricool, and X's official server. **It installs nothing, contacts no service and writes no files.** The agent calls it when a step would hand work to another service, checks its own tools against the returned patterns, uses an installed integration, and otherwise offers setup once and waits for the user's yes. See [Connect other services](../guides/integrations.md).

| Argument | Type | Required | Meaning |
|---|---|---|---|
| `capability` | string | no | What the step needs: `design.import`, `design.upload`, `design.export`, `design.read`, `design.write`, `brand.kits`, `docs.read`, `docs.write`, `storage.read`, `storage.search`, `storage.upload`, `team.share`, `social.post`, `social.schedule`. |
| `integration` | string | no | One integration by id: `canva`, `figma`, `notion`, `google-drive`, `slack`, `buffer`, `metricool`, `x`. |
| `platform` | string | no | A social network, for `social.*`: `x`, `linkedin`, `instagram`, `facebook`, `threads`, `tiktok`, `youtube`, `pinterest`, `bluesky`, `mastodon`. |
| `agent` | `claude-code` · `claude-desktop` · `codex` · `vscode` · `cursor` · `generic` | no | Which agent the setup steps are for. VS Code defaults to `vscode`; the MCP server infers it from the connecting client (any Claude client other than Claude Code is `claude-desktop`), falling back to `generic`. `claude-desktop` covers Claude Desktop Chat, Cowork and claude.ai, where servers are added as claude.ai connectors. |

**Result (text):**
- With no arguments: the capability vocabulary and the list of integrations.
- With filters: the matching providers in priority order. Official platform servers come first, then vendors' official servers, then posting services; when several posting services match, it says to ask the user which one they use. Each provider lists its tools, the tool-name patterns that show it's installed, caveats, and setup steps for the agent. Then come the consent rules: install only after the user's yes, at user level, never write or ask for API keys, still ask before publishing or posting, and fall back to the manual path if declined.

**Example (MCP arguments):**

```json
{ "capability": "social.post", "platform": "linkedin" }
```

