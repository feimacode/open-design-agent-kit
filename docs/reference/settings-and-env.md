# Settings and environment variables

Nothing needs configuring for a first run. These change the defaults.

## VS Code settings

Set them in VS Code's Settings (search "Feima Design") or in `settings.json`.

### openDesign.outputDirectory

Default: `.open-design`. The workspace-relative folder new artifacts are suggested under, e.g. `.open-design/<slug>/<slug>.html`. Custom design systems go in its `design-systems/` subfolder.

### openDesign.activeDesignSystemId

Default: empty (none). The workspace's active design system, applied by `prepare_feima_design_brief` whenever no `designSystemId` is given. Usually set for you by **Feima Design: Browse Design Systems**, the status bar item, [`set_active_design_system`](tools.md#set_active_design_system), or by generating with an explicit design system. See [Design systems](../guides/design-systems.md).

### openDesign.communityContentEnabled

Default: `true`. Show designs from the gallery's community, and the older [awesome-open-design](https://github.com/feimacode/awesome-open-design) catalog until the gallery opens. Off, nothing is listed or downloaded. See [Community designs](../guides/community-designs.md).

### openDesign.communityContentRef

Default: `v0.1.0`. The tag of the older awesome-open-design catalog to fetch. Change it, then run **Feima Design: Sync Community Designs**. It goes away in a later release, with [that catalog](../guides/community-designs.md#the-older-vs-code-catalog).

### openDesign.export.browserPath

Default: empty (auto-detect). The Chrome, Edge or Chromium executable used by [`export_feima_design_artifact`](tools.md#export_feima_design_artifact). It takes precedence over [`OPEN_DESIGN_BROWSER_PATH`](#open_design_browser_path).

### openDesign.export.ffmpegPath

Default: empty (auto-detect). The `ffmpeg` executable used to [export animations](../guides/export-animations.md) as MP4, WebM or GIF. It takes precedence over [`OPEN_DESIGN_FFMPEG_PATH`](#open_design_ffmpeg_path).

### openDesign.export.maxFilmSeconds

Default: `300`. The longest film (MP4, WebM, GIF or MOV) an export may make, from 1 to 300 seconds. A longer film is capped at this length and the result says so. It takes precedence over [`OPEN_DESIGN_MAX_FILM_SECONDS`](#open_design_max_film_seconds).

### openDesign.experimental.servedPreview

Default: `false`. Experimental. In the preview's View mode, load the design from a local server (bound to `127.0.0.1`, behind a random path that changes with each preview) instead of embedding its text. The design then behaves exactly as it would in a browser: tab switches and other inline click handlers, relative stylesheets, images, scripts and `fetch()` all work. Comment, Edit and Tweaks still show the embedded copy. In a remote window (WSL, SSH, Codespaces) VS Code forwards the port.

### openDesign.share.badge

Default: `true`. Adds a small, closeable "Made with Feima Design · Remix this" badge to pages you publish ([`publish_feima_design_artifact`](tools.md#publish_feima_design_artifact), export format `site`). It loads nothing from the internet and doesn't track viewers. Turn it off to never add it; one publish can still leave it out with `badge: false`. Standalone HTML files never get it unless asked. See [the badge](../guides/share-and-publish.md#the-made-with-feima-design-badge).

## Environment variables

For the MCP server and the CLI, set these in the environment of the process that launches them, e.g. the `env` block of your agent's MCP config:

```json
{
  "mcpServers": {
    "feima-design": {
      "command": "npx",
      "args": ["-y", "@feimacode/open-design-agent-kit-mcp"],
      "env": { "OPEN_DESIGN_FIGMA_TOKEN": "figd_…" }
    }
  }
}
```

### OPEN_DESIGN_WORKSPACE_ROOT

MCP server. Default: the first workspace folder the client reports through MCP roots (VS Code does), otherwise the server process's working directory, which Claude Code and Codex set to your project. Setting it overrides both. The agent can still pick a folder for one session with [`set_feima_design_workspace`](tools.md#set_feima_design_workspace), which Claude Desktop needs because it starts the server in your home folder. It's the workspace artifacts are written to, and where `.open-design/config.json` (the active design system) is kept.

### OPEN_DESIGN_DEFAULT_WORKSPACE

MCP server. A folder to use when nothing else names one: below a folder the agent sets, `OPEN_DESIGN_WORKSPACE_ROOT` and MCP roots, and in place of the working directory. It must exist. Unlike `OPEN_DESIGN_WORKSPACE_ROOT`, it doesn't switch off the home-folder check: tools wait until the agent calls [`set_feima_design_workspace`](tools.md#set_feima_design_workspace), so a chat with a different connected folder never writes into it by accident. The [desktop extension](../getting-started/claude-desktop.md#install-the-desktop-extension) sets it from its **Default design folder** setting, and chats with no folder keep their designs under it (see [`OPEN_DESIGN_MANAGED_ROOT`](#open_design_managed_root)). A value that isn't an absolute path to an existing folder is ignored; the server says why in its startup line on stderr (in Claude Desktop, `mcp-server-Feima Design.log`) and in the tools' folder message.

### OPEN_DESIGN_MANAGED_ROOT

MCP server. Where [`use_feima_design_managed_workspace`](tools.md#use_feima_design_managed_workspace) keeps designs for chats with no folder: this folder is the workspace and each design gets a subfolder in it. Default: `OPEN_DESIGN_DEFAULT_WORKSPACE` when set, else `~/Documents/Open Design`, or `~/Open Design` when there is no Documents folder. Per-design folders an earlier release made under `~/Open Design` are still reopened by name.

### OPEN_DESIGN_OUTPUT_DIR

MCP server. Default: `.open-design`. The MCP equivalent of [`openDesign.outputDirectory`](#opendesignoutputdirectory).

In Claude Desktop, when this is unset, designs go in a visible folder instead: `Open Design/` inside a connected folder, or straight into the design's folder under [`OPEN_DESIGN_MANAGED_ROOT`](#open_design_managed_root). There, PNG, JPEG, PDF and PowerPoint exports are saved next to the design with plain names (`seed-swap-flyer-A4.pdf`, `seed-swap-flyer-instagram-portrait.png`, `-2` added instead of overwriting a file you made), and other exports go in `exports/`. A folder whose `.open-design/` already holds designs keeps the classic layout. Setting this variable always uses the classic layout, with the folder named here.

### OPEN_DESIGN_FIGMA_TOKEN

MCP server. A Figma personal access token (Figma → Settings → Personal access tokens), needed by [`pull_feima_design_figma_frame`](tools.md#pull_feima_design_figma_frame) when Figma isn't connected. When it's unset, the server reads the token from the file `~/.config/open-design/figma-token` (under `$XDG_CONFIG_HOME` when that's set), so a token saved there works in the Claude Code plugin and Claude Desktop without editing any config. The [desktop extension](../getting-started/claude-desktop.md#install-the-desktop-extension) sets it from its **Figma access token** setting; an empty setting falls back to the file. In VS Code, use **Feima Design: Set Figma Access Token** instead; it stores the token encrypted.

### OPEN_DESIGN_COMMUNITY

MCP server and CLI. `0`, `off`, `false` or `no` turns [community designs](../guides/community-designs.md) off: they aren't listed, and nothing is downloaded from the gallery. In VS Code, use [`openDesign.communityContentEnabled`](#opendesigncommunitycontentenabled).

### OPEN_DESIGN_SHARE_BADGE

All hosts. `1`/`true` or `0`/`false`. Overrides the default for the footer badge on `standalone` and `site` exports and on publish bundles; a call's own `badge` argument (or the CLI's `--badge`/`--no-badge`) still wins. In VS Code it also overrides [`openDesign.share.badge`](#opendesignsharebadge).

### OPEN_DESIGN_FFMPEG_PATH

All hosts. The `ffmpeg` executable used to [export animations](../guides/export-animations.md). When unset, the exporter tries `ffmpeg` on `PATH`, then the usual install locations (Homebrew, `/usr/bin`, `/usr/local/bin`, `~/.local/bin`, WinGet), then Playwright's cache. Playwright's bundled ffmpeg only makes WebM (VP8), so a full build is needed for MP4 and GIF. Each one found is checked for the encoder the format needs, and the first that has it is used. ffmpeg is never downloaded.

### OPEN_DESIGN_MAX_FILM_SECONDS

All hosts. The film length cap in seconds, 1 to 300. When unset, films may run up to 300 seconds, or 60 seconds under the remote profile (the hosted gateway), where render time is limited. A capped or refused duration names the cap and where it is set.

### OPEN_DESIGN_BROWSER_PATH

All hosts. The Chrome, Edge or Chromium executable used for export. When unset, the exporter searches in this order:

1. System installs: Google Chrome, Chromium and Microsoft Edge in their standard locations for Windows, macOS and Linux.
2. The Playwright browser cache (`~/.cache/ms-playwright`, or `PLAYWRIGHT_BROWSERS_PATH`).
3. The Puppeteer browser cache (`~/.cache/puppeteer`, or `PUPPETEER_CACHE_DIR`).
4. Snap-packaged Chromium, last, because it can't read hidden folders like `.open-design/`.

Nothing is ever downloaded. See [Troubleshooting](../troubleshooting.md#no-chrome-edge-or-chromium-browser-was-found). The [browser preview](../guides/browser-preview.md) uses the same browser for its window and comment screenshots.

### OPEN_DESIGN_BROWSER_URL

All hosts. A running browser's DevTools HTTP endpoint (e.g. `http://browser:9222`) to connect to over Chrome DevTools Protocol instead of launching a local browser. When set, it wins over [`OPEN_DESIGN_BROWSER_PATH`](#open_design_browser_path) and auto-detect, and no local executable is needed at all — the intended setup for containers and CI, where the browser runs as a sidecar. The shared browser is never closed, only disconnected from; launch-only options (such as software-WebGL flags for 3D artifacts) don't apply, so enable those on the browser itself.

### OPEN_DESIGN_ARTIFACT_HOST

All hosts, only with [`OPEN_DESIGN_BROWSER_URL`](#open_design_browser_url). The address a remote browser should use to reach this process, e.g. the Pod IP (`10.42.1.7`) or a headless Service name. Export, check, compare and import load the artifact from a short-lived local server; a remote browser can't reach `127.0.0.1`, so that server binds `0.0.0.0` and advertises this host. Every request still carries a fresh random path token, so binding is not publishing the workspace. When unset, the first routable IPv4 is used and virtual NICs (`tailscale0`, `docker0`, `veth*`, `cni*`, `flannel*`, …) are skipped. The long-lived [browser preview](../guides/browser-preview.md) stays loopback-only either way.

### OPEN_DESIGN_EVALS

Eval runner only. Set to `1` by `npm run evals` for the server it starts, so `audit_feima_design_site` can load the fixture sites the runner serves on `127.0.0.1` (see `OPEN_DESIGN_ALLOW_HOSTS`). Never set it for real use.

### OPEN_DESIGN_ALLOW_HOSTS

Eval runner only, and read only when `OPEN_DESIGN_EVALS=1`: a comma-separated list of hosts the site audit may load despite being local. Only `127.0.0.1` and `localhost` are accepted.

### OPEN_DESIGN_HOST

MCP server. Set to `claude-desktop-extension` by the desktop extension's manifest. The server then holds the lock file `~/.config/open-design/desktop-extension.lock` (under `$XDG_CONFIG_HOME` when set) while it runs, and treats its working directory as no folder of its own. You don't set it yourself.

### OPEN_DESIGN_LAUNCHER

MCP server. Set to `claude-plugin` by the Claude plugin's launcher. While a desktop extension holds its lock, a server started this way lists no tools to clients other than Claude Code, so Claude Desktop shows one set of Feima Design tools. Set to `chatgpt-plugin` by the [ChatGPT desktop plugin](../getting-started/chatgpt-desktop.md)'s `mcp.json`: the server then follows the folder rules of a chat with no folder. You don't set it yourself.

### OPEN_DESIGN_PREVIEW

MCP server. When the [browser preview](../guides/browser-preview.md) opens:

- `manual` (default): when the agent calls [`open_feima_design_preview`](tools.md#open_feima_design_preview), which the `feima-design` skill asks it to do once after the first design in a session.
- `auto`: also by itself the first time an artifact is registered in a session.
- `off`: never; the tool says the preview is off.

### OPEN_DESIGN_PREVIEW_BROWSER

MCP server and CLI. Set to `default` to open the [browser preview](../guides/browser-preview.md) in your default browser (with your own extensions and sign-ins) instead of an app window of Chrome, Edge or Chromium. Comment screenshots are then re-rendered headless rather than taken from the window, so they may not show a state you clicked into, such as an open tab.

### OPEN_DESIGN_PROFILE

MCP server. `remote` marks a process as the [hosted gateway](remote-server.md); the gateway sets it itself. You don't set it for a local server.

### OPEN_DESIGN_LINK_SECRET

Hosted gateway, required. Signs download links. At least 16 characters. Rotating it breaks links already handed out.

### OPEN_DESIGN_REMOTE_DATA_DIR

Hosted gateway. Where projects, viewer copies and link refs live. Defaults to a folder in the system temp directory; the container image sets `/data`.

### OPEN_DESIGN_PUBLIC_URL

Hosted gateway. Its public `https://` origin, e.g. `https://open-design.feimacode.com`, used in download links and as the sign-in resource (`<origin>/mcp`). Defaults to the origin of the request (honouring `X-Forwarded-Proto` and `X-Forwarded-Host`). Set it in production: tokens are checked against it.

### OPEN_DESIGN_USERCONTENT_URL

Hosted gateway. The origin of the read-only viewer, on a different registrable domain from `OPEN_DESIGN_PUBLIC_URL` (the gateway refuses to start otherwise). Requests for that host serve only `/v/<view id>/`. Unset, there are no viewer or share links.

### OPEN_DESIGN_SUPPORT_EMAIL

Hosted gateway. Where the viewer's "Report this page" link (and a shared board's "Report this board") writes to. Default `support@feimacode.com`.

### OPEN_DESIGN_ROOM_DAYS

Hosted gateway. Days a [shared board](../guides/boards.md#share-a-board-live) room lasts after its last activity, then it is deleted. Default 7. Rooms need `OPEN_DESIGN_USERCONTENT_URL`: their pages are served on that host only (`/b/<link>/`), and the owner's server talks to `/rooms` on the gateway's own host.

### OPEN_DESIGN_ROOMS_URL

MCP server, CLI and VS Code. The Feima Design server that hosts [shared board](../guides/boards.md#share-a-board-live) rooms and the [phone remote](../guides/present-a-deck.md#phone-remote-and-follow-along-link) for a local install. Default `https://open-design.feimacode.com`. The board leaves the computer only when it is shared; on a network that blocks this address, `share_feima_design_board` says so and the board stays local.

### OPEN_DESIGN_OPENAI_CHALLENGE

Hosted gateway. The value OpenAI's domain verification expects at `/.well-known/openai-apps-challenge`.

### OPEN_DESIGN_AUTH_ISSUER

Hosted gateway. The sign-in issuer (feima-idp), e.g. `https://auth.feimacode.com`. Unset, there is no sign-in and every project is anonymous. See [Sign-in](remote-server.md#sign-in).

### OPEN_DESIGN_AUTH_JWKS_URL

Hosted gateway. Where the issuer's signing keys are. Default `<issuer>/.well-known/jwks.json`.

### OPEN_DESIGN_GATEWAY_READONLY

Hosted gateway. `1` puts it in maintenance: every tool that writes answers with a notice, and browsing, downloads and viewer links keep working.

### OPEN_DESIGN_TRUST_PROXY

Hosted gateway. `1` takes the client's IP from `CF-Connecting-IP`, then `X-Forwarded-For`, for the per-network project limit. Set it only behind Cloudflare and Traefik, where clients can't set those headers themselves.

### OPEN_DESIGN_EXPORT_CONCURRENCY

Hosted gateway. Exports that run at once. Default `2`.

### OPEN_DESIGN_EXPORT_WAIT_SECONDS

Hosted gateway. How long an export call waits before it hands back a job id for [`get_feima_design_export_status`](tools.md#get_feima_design_export_status). Default `20`, well under Cloudflare's idle limit.

### OPEN_DESIGN_BROWSER_LIMIT

Browsers this process runs at once, across checks, comparisons and exports. Further calls wait for a free one, up to [`OPEN_DESIGN_BROWSER_WAIT_SECONDS`](#open_design_browser_wait_seconds), then get a "server busy" answer. Unset means no limit; the hosted gateway sets `3`.

### OPEN_DESIGN_BROWSER_WAIT_SECONDS

How long a call waits for a free browser under [`OPEN_DESIGN_BROWSER_LIMIT`](#open_design_browser_limit). Default `90`.

### OPEN_DESIGN_SESSION_IDLE_MINUTES

Hosted gateway only. An MCP session unused this long is closed; the client gets a 404 on its next call and initializes again, and its projects are kept. Hosts rarely end their sessions themselves, and one chat can open several. Default `30`.

### OPEN_DESIGN_MAX_SESSIONS

Hosted gateway only. MCP sessions held at once; a new session closes the least recently used one. A session holds only objects in memory (about 45 KB each), no browsers, files or sockets. Default `500`.

### OPEN_DESIGN_REMOTE_MAX_FILES

Hosted gateway. Files a project may hold before tools that write are refused. Default `500`.

### OPEN_DESIGN_REMOTE_MAX_MB

Hosted gateway. Megabytes a project may hold before tools that write are refused. Default `200`.

### OPEN_DESIGN_REMOTE_MAX_EXPORTS

Hosted gateway. Exports a project may make. Default `50`.

### OPEN_DESIGN_REMOTE_CALLS_PER_MINUTE

Hosted gateway. Tool calls a project may make in a minute. Default `120`.

### OPEN_DESIGN_REMOTE_PROJECTS_PER_HOUR

Hosted gateway. Anonymous projects one client IP may start in an hour. Default `20`.

### OPEN_DESIGN_REMOTE_SESSION_DAYS

Hosted gateway. Days an anonymous project is kept after its last request. Default `7`.

### OPEN_DESIGN_ACCOUNT_PROJECT_DAYS

Hosted gateway. Days a signed-in user's project is kept after its last request. Default `180`.

### OPEN_DESIGN_REMOTE_LINK_HOURS

Hosted gateway. Hours a download link stays valid. Default `24`.

## Library settings

Libraries read `designSystemId`, `keepVersions` (versions kept besides the first and named ones, default `50`) and `commitDesigns` (GitHub follow mode; `false` stops commits) from three layers, each overriding the one before: `~/.config/open-design/settings.json` (you), `settings` in the library's `feima-library.json`, and `.open-design/config.json` at the workspace root (the folder). The per-user list of libraries is `~/.config/open-design/libraries.json`. See [Libraries](../guides/libraries.md#settings).

## Contributor-only variables

Read by the content sync script (`packages/content/scripts/sync-open-design-content.mjs`), not by any shipped package. See [Content sync](../contributing/content-sync.md).

| Variable | Meaning |
|---|---|
| `OPEN_DESIGN_SRC` | Sync from a local open-design checkout instead of cloning. |
| `OPEN_DESIGN_REPO` | Clone from a different repository URL. |
| `OPEN_DESIGN_REF` | Clone a different tag or branch than the pinned release. |
