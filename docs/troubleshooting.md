# Troubleshooting

One section per symptom, phrased the way you'll see it. Error messages from the tools use the same words, so search this page for the message you got.

## Setup and generation

### The agent doesn't use Feima Design

The agent answers with generic code instead of calling Feima Design's tools.

- **VS Code:**
  - use Copilot Chat in **agent** mode (tools aren't available in ask mode);
  - check the tools are enabled in the chat's tool picker;
  - to force it, run `/feima-design-generate` or reference a tool, e.g. `#od-skills`.
- **Claude Code / Codex:**
  - check the MCP server is connected (see [below](#the-mcp-server-doesnt-connect));
  - check the skills are installed: the plugin, or `.claude/skills/feima-design/` or `.agents/skills/feima-design/`;
  - to force it, say "use Feima Design", or run a [curated command](reference/prompts-and-commands.md#curated-entries).

### Claude on the web says the tools aren't connected

You installed the `feima-design` plugin, and it works in Claude Code or Desktop's Code tab, but in a Chat on claude.ai (or on your phone) Claude says the Feima Design tools aren't connected.

That's how Claude handles plugins: they sync to your whole account, but Chat [ignores a plugin's local server](https://claude.com/docs/plugins/platform-support) and loads only its skills and remote connectors. The local server runs only in Claude Code and in Claude Desktop (Code tab, or a Chat with a folder).

For Chat on the web, install `feima-design-hosted` instead (one, not both), or add the [hosted connector](getting-started/claude-and-chatgpt-web.md). See [Which plugin](getting-started/claude-code.md#which-plugin).

### Switching from the open-design plugin

Feima Design used to be called Open Design, and its plugin, server and skills were named `open-design`. After the rename:

- **Claude Code and Claude Desktop plugin:** the old `open-design` and `open-design-hosted` entries now install a placeholder that tells you to switch. Run `/plugin uninstall open-design@open-design-agent-kit`, then `/plugin install feima-design@open-design-agent-kit` (or `feima-design-hosted@open-design-agent-kit`). Keeping both shows the skills twice.
- **Commands:** `/open-design:open-design-poster` is now `/feima-design:feima-design-poster`; after `init`, `/open-design-poster` is now `/feima-design-poster`. In VS Code, `/open-design-*` prompts are now `/feima-design-*`.
- **Tool names:** every tool is now `*_feima_design_*` (`prepare_open_design_brief` is now `prepare_feima_design_brief`). The old names still work for one release, so a prompt or script that names one keeps running; update it before the next release.
- **Tool permissions:** rules you saved for `mcp__open-design__…` or `mcp__plugin_open-design_open-design__…` don't match the new names, so Claude asks again once.
- **Projects set up with `init`:** run `init` again. It replaces the old skills and its own `open-design` entry in `.mcp.json` and `.claude/launch.json`. It never rewrites `.codex/config.toml`: replace the `[mcp_servers.open-design]` table with the snippet it prints.
- **ChatGPT desktop plugin:** run `install chatgpt` again. It removes the old `open-design` plugin folder and marketplace entry.

Your designs stay where they are: `.open-design/` in a project and the `Documents/Open Design` folder keep their names.

### The MCP server doesn't connect

- Run `npx -y @feimacode/open-design-agent-kit-mcp` in a terminal. It should start and wait silently for input (stop it with Ctrl+C). An error here, such as an old Node version, is the problem. It needs Node.js 18 or later.
- **Claude Code:** `claude mcp list`. **Codex:** `codex mcp list`.
- Behind a proxy or offline, the first `npx` download fails. Install once with network access, or install the package globally and point the MCP config at it.

### I don't see the inline preview

Inline galleries and previews need a running Feima Design server and a host that renders MCP Apps.

- Use [Claude on the web with the hosted connector](getting-started/claude-and-chatgpt-web.md), or [Claude Desktop Chat](getting-started/claude-desktop.md). With the local plugin, connect a folder; Chat without a folder needs the desktop extension or the hosted connector.
- In the Code tab, Claude Code, Codex or a `remote-devices` bridge, expect text instead. Ask the agent for the [browser preview](guides/browser-preview.md) locally, or a viewer link with the hosted connector.

See [Inline preview](guides/inline-preview.md) for the full host table.

### Unknown skillId

The tool returns `Unknown skillId "…"` with a few valid ids. Skill ids are full `od:<mode>:<name>` strings from [`list_feima_design_skills`](reference/tools.md#list_feima_design_skills). Bare names such as `guizang-ppt` also work when unambiguous. An example that shares a name with a skill has a `:example` suffix, e.g. `od:deck:deck-guizang-editorial:example`.

### Figma: no access token

A token is only needed when Figma isn't connected to your agent. The easiest fix is to connect Figma: in Claude Code at [claude.ai/customize/connectors](https://claude.ai/customize/connectors), or by accepting the agent's offer to add Figma's server. See [Connect other services](guides/integrations.md).

To use a token instead:

- **VS Code:** run **Feima Design: Set Figma Access Token**.
- **Claude Desktop extension:** enter it under **Settings → Extensions → Feima Design → Figma access token**.
- **MCP:** save it in `~/.config/open-design/figma-token`, or set [`OPEN_DESIGN_FIGMA_TOKEN`](reference/settings-and-env.md#open_design_figma_token) in the server's `env` and restart the agent.

Also use a frame link from **Copy link to selection** (it contains `node-id`), not a file link.

## ChatGPT desktop

Start with `npx @feimacode/open-design-agent-kit install chatgpt --check`: it changes nothing and names the problem and its fix. See [If the tools don't appear](getting-started/chatgpt-desktop.md#if-the-tools-dont-appear).

### ChatGPT desktop: Node.js not found

ChatGPT starts the server with its own PATH, which often has no `node` (on Windows it has only ChatGPT's own runtime). `install chatgpt` pins the Node.js that ran it. If you moved, upgraded or removed that Node, run the install again from a terminal where `node --version` shows 18 or later, then restart ChatGPT.

### ChatGPT desktop: the skills load but the tools don't (uploaded plugin)

A plugin zip uploaded to your ChatGPT account brings the skills but never starts the server, and it can hide the one you installed. In ChatGPT's **Plugins** page, remove the uploaded Feima Design (or Open Design) and keep the one under **Personal**. The check names the folder it found (under `~/.codex/plugins/cache/`).

### ChatGPT desktop: installed in WSL, but ChatGPT runs on Windows

An install inside WSL writes to the Linux home, which only a ChatGPT running inside WSL reads. ChatGPT for Windows reads `C:\Users\<you>\.codex`. Run the install from PowerShell too.

### ChatGPT desktop: no tools after an update

Plugins from Feima Design 0.5.1 and earlier have only the root `plugin.json` and `mcp.json`, and the Codex in current ChatGPT desktop builds (0.146 on Windows) doesn't find a server there. Run the install again to get a plugin with the `.codex-plugin/` layout. If ChatGPT still uses its older copy, turn Feima Design off and on under **Plugins → Personal**, then quit and reopen the app. The check prints the Codex versions in ChatGPT's logs; include them in a bug report.

## Claude Desktop

See [Claude Desktop](getting-started/claude-desktop.md) for what works where.

### Claude Desktop: the server is not_started

Desktop lists the `feima-design` server as `not_started`, and Claude has Feima Design's skills but none of its tools.

- With reason `user_config_unsupported`, the plugin is an old version that still had a Figma token setting. Update the plugin.
- Otherwise check that Node.js 18 or later is installed and that `npx -y @feimacode/open-design-agent-kit-mcp` starts in a terminal. The first start downloads the server, so it needs the network once.

### Claude Desktop: designs go to the home folder

A tool refuses with "Feima Design would be working straight in the user's home folder", or designs appear under `~/.open-design/`. In a Chat, the server starts in your home folder until Claude calls `set_feima_design_workspace` with the folder you connected.

- Connect a folder to the Chat if there isn't one.
- Ask Claude to "set the Feima Design workspace to the connected folder", then repeat the request.
- If Claude has no `set_feima_design_workspace` tool, the plugin runs a server release from before it was added. Update the plugin once a newer one is out.
- With the desktop extension and a default design folder, the message names that folder instead: Claude passes it when the chat has no folder, or calls `use_feima_design_managed_workspace`.

### Claude Desktop: every Feima Design tool appears twice

Claude lists the tools twice (once with a `plugin_open-design` prefix), or two servers seem to track different folders. That happens when both the plugin and the [desktop extension](getting-started/claude-desktop.md#plugin-and-extension-together) run and the plugin's server is from a release before the two learned to share. Update the plugin once a newer one is out. Until then, turn off the extension in **Settings → Extensions**, or keep it and start a new chat after Desktop has started (the extension starts with the app, so the plugin's server sees it).

### Claude Desktop: the extension is out of date

A tool the guide mentions is missing, or Claude says a tool doesn't exist. The extension doesn't update itself: download the newest `open-design-<version>.mcpb` from the [releases](https://github.com/feimacode/open-design-agent-kit/releases/latest) and install it again. Ask Claude which version the Feima Design server reports to check which one runs.

### Claude Desktop: the plugin's server failed, but the extension runs

On Windows without Node.js, Desktop shows the plugin's `feima-design` server as failed (`spawn node ENOENT`). With the desktop extension installed you can ignore it: the extension provides the tools and the plugin still provides the skills.

### Claude Desktop: the token from the extension's settings isn't used

`pull_feima_design_figma_frame` says no token is configured although you entered one. Open **Settings → Extensions → Feima Design**, check the field, save, and start a new chat (Desktop restarts the extension with the new value). If the plugin's server answers instead (Code tab), it reads `~/.config/open-design/figma-token`, not the extension's settings.

### Claude Desktop: can't find designs from a chat with no folder

They're in `~/Open Design/<name>/.open-design/`, or under the extension's **Default design folder** when you set one. Claude gives the folder's path when it opens it; ask it again ("where did you save the coffee poster?"). Files Claude made in its own sandbox before calling `use_feima_design_managed_workspace` aren't on your disk: ask it to save them with `write_feima_design_file`.

### Claude Desktop: Node not found on macOS

The server fails with "could not start the MCP server with npx … Node.js 18 or later must be on PATH". Apps started from the Dock don't load your shell profile, so a Node installed with nvm may be invisible to Desktop. Install Node from [nodejs.org](https://nodejs.org/) or Homebrew so it is in `/usr/local/bin` or `/opt/homebrew/bin`, then restart Desktop. This hasn't been tested yet; tell us if you hit it.

## Export

### No Chrome, Edge, or Chromium browser was found

`Export failed (no-browser)`. Export renders in a real browser and never downloads one. Fix it in one of these ways:

- Install Google Chrome, Microsoft Edge or Chromium.
- Point to an existing one with [`openDesign.export.browserPath`](reference/settings-and-env.md#opendesignexportbrowserpath) (VS Code), [`OPEN_DESIGN_BROWSER_PATH`](reference/settings-and-env.md#open_design_browser_path) (any host), or `--browser` (CLI).
- Point at a shared browser instead with [`OPEN_DESIGN_BROWSER_URL`](reference/settings-and-env.md#open_design_browser_url) (e.g. `http://browser:9222`); nothing local is needed then.
- On a headless server or in CI, install a headless shell once:

  ```bash
  npx @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer
  ```

The error lists every location that was searched. Snap-packaged Chromium (Ubuntu's default) is tried last because it can't read hidden folders like `.open-design/`.

### Export failed (not-registered)

The file exists but has no `<entry>.artifact.json` manifest. Ask the agent to register it ([`register_feima_design_artifact`](reference/tools.md#register_feima_design_artifact)), or remix or generate through Feima Design so registration happens automatically.

### Emoji show as empty boxes

Emoji are drawn from the exporting machine's fonts, and many Linux and CI machines have no emoji font. Either:

- use inline SVG for icons and key visuals (the social-post recipes already ask for this), or
- install an emoji font, e.g. `sudo apt install fonts-noto-color-emoji`.

### Fonts look wrong in exports

Text came out in a fallback font.

- Web fonts must load from a reachable URL (Google Fonts works) or a file in the workspace. Check the export's warnings for `Failed to load:` lines.
- Export waits up to 5 s for fonts. On a slow network, run it again.
- For Chinese, Japanese or Korean text without a web font, install a CJK font on the exporting machine (e.g. `fonts-noto-cjk`).

### File is over the byte budget

The warning says a file `is still over the … budget at the lowest quality tried`. Even JPEG quality 40 didn't fit. Simplify the design (fewer photos, gradients or noise textures), lower `scale`, or raise `maxBytes` if the platform allows it. PDFs and PowerPoint files are never re-encoded; for large decks try `scale: 1`.

### Export failed (not-a-deck)

PowerPoint (or `slides`) was requested for an artifact that isn't recognized as a deck. If it really is one, pass `deck: true` (`--deck` on the CLI). See [how decks are detected](guides/export-decks.md#how-decks-are-detected).

### Export failed (no-slides)

Deck export found no slide elements. Slides must match `.slide`, `[data-screen-label]`, `.deck-slide` or `.ppt-slide`. Ask the agent to add one of those classes to each slide, or export it as a page (`format: "pdf"` with `deck: false`).

### A slide looks blank

The warning `Slide N looks blank` means the capture came out as one flat color. The deck probably reveals slides in a way the exporter doesn't recognize, such as a custom JavaScript router. Check that the deck works with an `active` class on the current slide, and that nothing hides slides with `display: none` from a script after load. Then [open an issue](https://github.com/feimacode/open-design-agent-kit/issues) with the deck.

### A 3D scene is blank (webgl)

The check or export reports `webgl`:

- **Error: three.js didn't load.** The page's script tags point at a three.js file that doesn't exist. `build/three.min.js` was removed in three.js r160 and `examples/js/…` in r148, so pages written from memory often use them, and then nothing renders. Ask the agent to load three.js the way the 3D object skill does: an import map for `three@0.160.0`'s `three.module.js`, imported from a module script.
- **Error: no WebGL context.** The canvas marked `data-od-webgl` couldn't get WebGL. Exports already turn on software WebGL for these pages, so this usually means the page's script failed before it created the renderer: look for `Page script error` in the warnings. A canvas made by a script without `data-od-webgl`, in a page that doesn't import three.js, doesn't get software WebGL; add the attribute.
- **Warning: the canvas is one flat color.** The scene drew nothing. Most often the model didn't load: a `broken-asset` finding names the file (check the path is relative to the design, for example `assets/bottle.glb`). Otherwise the camera may sit inside the object or face away from it, or the scene's `window.odScene.ready` resolved before the first frame was drawn.

A transparent export that warns *no pixel is transparent* means the page or the scene still paints a background: set the scene's `TRANSPARENT` switch (no `scene.background`, renderer `alpha: true`) and keep `html` and `body` transparent. See [3D objects](guides/3d-objects.md).

## Website tools

These entries cover [Design systems](guides/design-systems.md#take-one-from-a-website), [Site audit](guides/site-audit.md) and website redesigns when the kit can't read a live page.

### A site blocks automated reading or shows a bot check

The tool reports `the page shows a bot check or access wall` or `the page rendered an empty body` under `blocked` (often alongside `Nothing could be measured` or `Nothing could be audited`). The site served a challenge or stripped the page for automated browsers, and Feima Design reports bot checks rather than trying to solve them.

Ask the agent to try another public page on the site, or paste the page's CSS, HTML or a screenshot into the chat instead. Don't ask it to retry with different browser settings.

### `robots.txt` disallows the page

`blocked` lists `robots.txt disallows it`, or sub-pages from the navigation aren't visited. When copying page content for a redesign or picking navigation pages, the kit checks the site's `/robots.txt` (`User-agent: *`) and skips any disallowed path.

Point the agent at an allowed public path on the site, or paste that page's copy and HTML into the chat instead.

### The page needs a login or uses a local address

You see `the page redirected to a login (…)` (when a URL redirects to `/login`, `/signin`, `/auth` or `/sso`), or `local and private addresses can't be loaded.` / `resolves to a local or private address.`. Website tools never use cookies, logins or form posts, and refuse `localhost` and private network addresses.

Use a public `http` or `https` URL that doesn't require signing in. For a page behind a login or running locally, save or paste its rendered HTML and CSS in your workspace and ask the agent to read those files instead.

## Video

### FFmpeg is missing

HyperFrames renders need FFmpeg. Install it (`brew install ffmpeg`, `sudo apt install ffmpeg`, or [ffmpeg.org](https://ffmpeg.org/)) so that `ffmpeg -version` works in the same terminal, then render again.

### Export failed (no-ffmpeg)

Exporting an animation as MP4, WebM or GIF needs ffmpeg, which is never downloaded for you. Install it (`brew install ffmpeg`, `sudo apt install ffmpeg`, `winget install ffmpeg`, or [ffmpeg.org](https://ffmpeg.org/)), or point [`OPEN_DESIGN_FFMPEG_PATH`](reference/settings-and-env.md#open_design_ffmpeg_path) (VS Code: `openDesign.export.ffmpegPath`) at one. The error lists where it looked.

### Export failed (ffmpeg-missing-encoder)

An ffmpeg was found, but it can't make the format you asked for. The message says what it can make. The usual case is Playwright's bundled ffmpeg, which only encodes WebM (VP8): MP4 needs H.264 and GIF needs the palette filters. Install a full ffmpeg build, or export as `webm`.

### An animation looks wrong in the video

Exports run the page on a virtual clock, so CSS animations, `requestAnimationFrame` and timers all advance frame by frame. Two things don't: Web Workers (they keep real time) and `<video>` elements (they show their current frame). The export warns about both. To see a moment before exporting, check with `at`, for example `[0, 1.5, 3]`.

### The HyperFrames render hangs

A render stalls partway through capturing frames. Some agent sandboxes (for example, sandboxed shell tools on macOS) stop headless Chrome from finishing. Run the same `npx hyperframes render …` command outside the sandbox: allow it in your agent, or run it yourself, or use [`render-video`](reference/cli.md#render-video). Renders take minutes; run them as a background or long-running command.

## Photo books

The book's check reports these by name; [The check](guides/photo-albums.md#the-check) in the Photo albums guide lists every finding and its limits. Ask the agent for the fix in plain words: it changes the album plan and renders again.

### A photo is too small for its slot (resolution)

The check says `Photo #12 … prints at about 120 dpi here`. As an error, it also stops saving as PDF with "The book can't go to print yet". The photo doesn't have enough pixels for the size it's printed at, so it would look soft. Ask the agent to put it in a smaller slot ("put photo 12 in a grid"). If it came from a link, it may be a preview: import the original file instead.

### Text or a face falls in the fold (fold)

The check says `Text runs within … mm of the fold, where the binding hides it`, or `Photo #8's focus lands … mm from the fold, where the binding swallows it`. The middle of a spread disappears into the binding, so text there, or the face in a photo that runs across both pages, is lost in print. Ask the agent to keep that photo on one page ("keep photo 8 on one page"); text near the fold moves to another layout.

### The printer won't take this page count (pages)

The check says `The book has 18 pages; … takes 20 to 100 pages in steps of 2. Nearest valid: 20 pages`, and saving as PDF stops. Each book size and printer profile binds only certain page counts, and a book always has 2 × spreads + 2 pages. Ask the agent to add or remove spreads to reach one of the counts the message names. See [Sizes and printers](guides/photo-albums.md#sizes-and-printers).

### HEIC photos don't import

The import lists them under `Failed` with `it is a HEIC photo, which the kit can't read`. iPhones usually save photos as HEIC. Export them as JPEG from Photos and import that folder; see [Before you start](guides/photo-albums.md#before-you-start).
