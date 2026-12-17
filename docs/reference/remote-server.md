# Hosted server

The hosted gateway (`packages/mcp-gateway`) serves Feima Design's tools over HTTPS, so remote MCP clients can use them without installing anything. It exists for two directory listings: the Claude connector directory and the ChatGPT plugin directory. Everywhere else (Claude Code, Claude Desktop, Codex, VS Code, the ChatGPT desktop zip, `npx`) the local server stays the way to run Feima Design, and nothing about it changes.

It ships as the `open-design-gateway` container image. To build and deploy it, see [deploy/README.md](https://github.com/feimacode/open-design-agent-kit/blob/main/deploy/README.md).

## Run it

```sh
docker run -p 8080:8080 \
  -e OPEN_DESIGN_LINK_SECRET="$(openssl rand -hex 24)" \
  -e OPEN_DESIGN_PUBLIC_URL=https://open-design.feimacode.com \
  -v od-data:/data \
  ghcr.io/feimacode/open-design-gateway:<version>
```

Clients connect to `https://<host>/mcp`. Every setting is an environment variable, listed in [Settings and environment variables](settings-and-env.md#open_design_link_secret).

## Routes

| Route | What it does |
|---|---|
| `POST /mcp` | MCP over streamable HTTP. |
| `/healthz` | `{"ok":true,"version":…,"sessions":…,"browsers":{"running":…,"waiting":…},"zombies":…,"readOnly":…,"signIn":…,"viewer":…}`. `zombies` counts exited browser processes nobody reaped: it should stay at 0 (the image runs under tini). |
| `/files/<ref>/<path>?exp=…&sig=…` | A signed download link for an export, valid for [`OPEN_DESIGN_REMOTE_LINK_HOURS`](settings-and-env.md#open_design_remote_link_hours). The ref is not the project handle. |
| `/.well-known/openai-apps-challenge` | OpenAI's domain verification ([`OPEN_DESIGN_OPENAI_CHALLENGE`](settings-and-env.md#open_design_openai_challenge)). |
| `/.well-known/oauth-protected-resource` | Sign-in metadata, when [sign-in](#sign-in) is on. |
| `/v/<view id>/` | The read-only viewer, served only on the [user-content host](#viewer-links). |

## Projects

There is no folder on the user's computer, so work happens in projects. The agent calls [`start_feima_design_project`](tools.md#start_feima_design_project) once and passes its handle as `project` on every call that reads or writes a design. Browsing tools work without one. Inside a project the agent works as in a Claude Desktop chat with no folder: [`use_feima_design_managed_workspace`](tools.md#use_feima_design_managed_workspace) opens a design folder and [`write_feima_design_file`](tools.md#write_feima_design_file) saves files.

Projects are folders under [`OPEN_DESIGN_REMOTE_DATA_DIR`](settings-and-env.md#open_design_remote_data_dir), with no database:

```
<data>/anon/<handle>/              anonymous projects
<data>/users/<user key>/<handle>/  signed-in users' projects
  project.json  usage.json  files/  jobs/
<data>/refs/<ref>.json             download-link refs
<data>/views/<view id>/            viewer copies
```

MCP sessions hold nothing but the client's capabilities. Hosts rarely end a session, and one chat can open several, so the gateway closes a session after 30 minutes unused and keeps at most 500, dropping the least recently used ([`OPEN_DESIGN_SESSION_IDLE_MINUTES`](settings-and-env.md#open_design_session_idle_minutes), [`OPEN_DESIGN_MAX_SESSIONS`](settings-and-env.md#open_design_max_sessions)). `sessions` in `/healthz` counts the ones held now. A gateway restart costs the client a new `initialize`, never a file. The MCP protocol revision of 2026-07-28 drops sessions entirely; the gateway moves to it once the MCP SDK supports it.

Anonymous projects are deleted 7 days after their last use. Signed-in projects are kept for [`OPEN_DESIGN_ACCOUNT_PROJECT_DAYS`](settings-and-env.md#open_design_account_project_days) after their last use. [`delete_feima_design_project`](tools.md#delete_feima_design_project) deletes one at once.

## What a project can do

Every tool has a `title` and a `readOnlyHint` or `destructiveHint`, as the Claude directory asks. Hosts that load no plugin skills get short server instructions with the main flow.

Hidden, because they need the user's own computer or accounts, or would make the server fetch any website: `set_feima_design_workspace`, `set_up_feima_design_browser_pane`, `open_feima_design_preview`, `port_feima_design_artifact_to_app`, `prepare_feima_design_component_library`, `read_feima_design_source`, `start_feima_design_job_run`, `finish_feima_design_job_run`, `pull_feima_design_figma_frame`, `push_feima_design_artifact_to_figma`, `publish_feima_design_artifact_to_canva`, `publish_feima_design_artifact_to_shop`, `restore_feima_design_artifact`, `audit_feima_design_site` and `compare_feima_design_before_after` (it compares a redesign of a live site).

Refused arguments: `sourceUrl` on `create_feima_design_design_system`, `embedAssets` on `export_feima_design_artifact`, `url`, `extraUrls`, `compareTo` and `content` on `extract_feima_design_design_system`, and on `import_feima_design_work` any `url` source and any `figma` source without `data` (the agent reads the frame with its Figma connector instead), and on `import_feima_design_photos` any `file` or `folder` source.

`extract_feima_design_design_system` works from [`sources`](tools.md#sources) only. The refusal for `url` carries the Feima Design measurement script: an agent with a browser tool runs it on the page and passes the result back as a [`measured` source](tools.md#measured-sources), which drafts the same as a local extraction. The gateway serves the script at `/measure/<sha256>.js` (CORS `*`, cached for a year, since the address changes with the script). Without a browser tool, the agent passes a screenshot, a PowerPoint template, a brand guide written to the project, or CSS and page source it fetched itself. Every route tells the agent never to estimate a value nobody measured. Two kinds of `url` are accepted because they are never opened: a Figma link (the agent reads the file with its Figma connector) and a Canva design link (the agent exports the design with its Canva connector). The one download the hosted server makes is a Canva export link passed as a source's `fileUrl`, and only from Canva's export host (`export-download.canva.com`): https, no credentials, at most 20 MB and 30 seconds, with redirects to any other host refused.

Photos for an album are the other exception. `import_feima_design_photos` downloads `url` sources that are direct image links (a Google Photos picker link, a Drive, Dropbox or OneDrive download link, a link a connector returned): public addresses only, checked again on every redirect, images only, at most 40 MB each, and a link that answers with a sign-in page is refused. For photos with no link, the reply to an `upload` source gives the user an **upload page**: `GET /upload/<files ref>/<set>?exp&sig` serves the page, and each photo is a `POST` to `/upload/<files ref>/<set>/<name>` with the same signature. The link is signed like a download link, names no project handle, and expires after 30 minutes. Photos (JPEG, PNG, WebP, HEIC/HEIF, at most 40 MB each, 500 a set, within the project's size limit) wait in `.photo-uploads/<set>/` until the next import takes them in.

Results give links, not paths: the designs live on the server, so the managed-workspace reply names no server folder, `create_feima_design_design_system` adds a `next` line saying its paths are for `write_feima_design_file` only, and `export_feima_design_design_system` returns a viewer link to its brand page and a download link to a zip of Claude Design's `project/` folder.

Exports return download links. They run through a queue of [`OPEN_DESIGN_EXPORT_CONCURRENCY`](settings-and-env.md#open_design_export_concurrency) slots. An export that takes longer than [`OPEN_DESIGN_EXPORT_WAIT_SECONDS`](settings-and-env.md#open_design_export_wait_seconds) returns a job id for [`get_feima_design_export_status`](tools.md#get_feima_design_export_status). PowerPoint, video, GIF, data and multi-preset exports always do.

## Viewer links

With [`OPEN_DESIGN_USERCONTENT_URL`](settings-and-env.md#open_design_usercontent_url) set, `show_feima_design_artifact` adds a viewer link and `publish_feima_design_artifact` returns one in place of third-party hosting. A link is a read-only copy of the design as it was when the link was made, at `<user-content origin>/v/<view id>/`.

- The user-content origin must be on a different registrable domain from the gateway, because designs are untrusted pages. Requests for that host serve only the viewer, and the viewer never runs on the gateway's host.
- Responses set no cookies, and send `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer` and a content security policy.
- A small bar links to [`OPEN_DESIGN_SUPPORT_EMAIL`](settings-and-env.md#open_design_support_email) to report the page.
- Links stop working when their project is deleted.

## Sign-in

Sign-in is optional and goes through feima-idp. Set [`OPEN_DESIGN_AUTH_ISSUER`](settings-and-env.md#open_design_auth_issuer) to turn it on. The gateway then:

- serves protected resource metadata (RFC 9728) naming the issuer, with `<public origin>/mcp` as the resource;
- accepts RS256 access tokens signed by a key in the issuer's JWKS, with that issuer, an unexpired `exp`, and an `aud` equal to the resource. Tokens for other services (for example `aud` = a client id) are refused, and tokens are never passed on;
- answers HTTP 401 with `WWW-Authenticate: Bearer resource_metadata="…"` for an invalid token, or for [`list_feima_design_projects`](tools.md#list_feima_design_projects) and [`claim_feima_design_project`](tools.md#claim_feima_design_project) without one, so the host starts sign-in;
- keeps a signed-in user's projects under that user, reachable from any conversation and by no one else.

Anonymous use keeps working with sign-in on. What feima-idp needs is in `openspec/changes/add-gateway-sign-in`.

## Maintenance

[`OPEN_DESIGN_GATEWAY_READONLY`](settings-and-env.md#open_design_gateway_readonly)`=1` makes every tool that writes answer with a maintenance notice, while browsing, downloads and viewer links keep working.

## Known gaps

- One instance: rate counters and export jobs that are still running live in its memory.
- Checks and exports render the project's own files in headless Chromium. A design's HTML can still reference outside URLs, which the browser loads, so run the gateway where it can't reach private networks or cloud metadata.
