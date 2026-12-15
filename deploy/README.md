# Hosted Feima Design gateway

The container behind the Claude connector directory listing and the ChatGPT plugin directory listing (openspec `add-mcp-gateway`, `deploy-hosted-gateway`). Every other install keeps the local stdio server. The full reference is [docs/reference/remote-server.md](../docs/reference/remote-server.md).

## Build and run

```sh
docker build -f deploy/Dockerfile -t open-design-gateway .
docker run -p 8080:8080 \
  -e OPEN_DESIGN_LINK_SECRET="$(openssl rand -hex 24)" \
  -e OPEN_DESIGN_PUBLIC_URL=https://open-design.feimacode.com \
  -v od-data:/data \
  open-design-gateway
deploy/smoke-test.sh http://127.0.0.1:8080
```

The image has Node 22, the gateway bundled with the kit's tools and content (`deploy/stage-server.ts`), and Debian's Chromium behind a `--no-sandbox` wrapper. It runs as an unprivileged user, under `tini` as PID 1. Keep that init: every check and export starts a Chromium, and without an init the processes it leaves behind are never reaped, until no new browser can start (checks then fail with "Timed out … waiting for the WS endpoint"). The smoke test runs two checks and fails if any are left.

The **Gateway image** workflow (`.github/workflows/remote-image.yml`, run by hand) builds and smoke-tests the image. With `push` ticked, it pushes `ghcr.io/feimacode/open-design-gateway:<version>`, plus `latest` for a stable version. Run it after each release that should reach the hosted gateway.

## Where it runs

It runs on the Feima VM (Azure, Australia East), deployed by the `open-design-gateway` Ansible role in `feimacode/feima-infra`, behind Traefik:

| Host | Serves |
|---|---|
| `open-design.feimacode.com` | prod: `/mcp`, `/healthz`, `/files/…`, `/.well-known/…`, on a pinned `:X.Y.Z` image deployed by hand (`deploy-open-design-gateway.yml`) |
| `design-dev.feimacode.com` | the dev gateway for the `next` channel, on the `:dev` image that **Dev publish** pushes; a systemd timer on the VM pulls it every 10 minutes (`deploy-open-design-gateway-dev.yml`, run once) |
| the user-content domain (a different registrable domain) | the viewer, `/v/<view id>/` |

Data lives in `/opt/feima/prod/open-design/data`, mounted at `/data`. The container runs with CPU and memory limits, so exports can't starve the other services. Exports also go through a queue of two, and at most three browsers run at once across checks, comparisons and exports ([`OPEN_DESIGN_BROWSER_LIMIT`](../docs/reference/settings-and-env.md#open_design_browser_limit)).

### Settings in production

| Variable | Value |
|---|---|
| `OPEN_DESIGN_LINK_SECRET` | from Ansible Vault |
| `OPEN_DESIGN_PUBLIC_URL` | `https://open-design.feimacode.com` |
| `OPEN_DESIGN_USERCONTENT_URL` | `https://<user-content domain>` |
| `OPEN_DESIGN_OPENAI_CHALLENGE` | from the OpenAI platform's domain verification, in Vault |
| `OPEN_DESIGN_AUTH_ISSUER` | `https://auth.feimacode.com`, once feima-idp has the changes in `openspec/changes/add-gateway-sign-in` |
| `OPEN_DESIGN_TRUST_PROXY` | `1` (behind Cloudflare and Traefik) |

## Cloudflare

DNS for feimacode.com is on Cloudflare. Set it up like this:

- **Records.** Proxied records (orange cloud) for the gateway host and the user-content host. Prefer a Cloudflare Tunnel (`cloudflared` on the VM, pointing at Traefik) so the VM opens no new inbound port. Otherwise use SSL mode **Full (strict)** with a Cloudflare origin certificate on Traefik.
- **No challenges for machines.** ChatGPT and Claude can't solve JavaScript or bot challenges. Add a WAF custom rule that skips Bot Fight Mode, Super Bot Fight Mode and managed challenges for `/mcp`, `/.well-known/*` and `/files/*` on the gateway host, and for the whole user-content host. Keep the WAF managed rules on.
- **Rate limit.** A rate-limiting rule on `/mcp`, for example 300 requests a minute per IP, as an outer guard. The gateway has its own per-project and per-network limits.
- **Catalogue.** `/catalogue/mcp` on the gateway host is the read-only catalogue the serverless Claude plugin connects to: design systems, examples, the recipe list and icons, with no projects and nothing stored. Give it the same WAF skip and rate limit as `/mcp`.
- **Outbound.** The gateway fetches ChatGPT's files (imports and folder sync bundles) from `*.oaiusercontent.com`; if the VM or a proxy limits outbound traffic, allow that domain.
- **Timeouts.** Cloudflare cuts proxied requests that stay idle for about 100 seconds. The gateway answers within [`OPEN_DESIGN_EXPORT_WAIT_SECONDS`](../docs/reference/settings-and-env.md#open_design_export_wait_seconds) (20 s) and hands back a job id for longer exports.

## Shared board rooms

Shared boards (`share_feima_design_board`) live under `<data>/rooms/` on the same volume, served on the user-content host only (`/b/<link>/`: the page, `room.js`, an event stream, and posts for edits and cursors), with the owner's server calling `/rooms` on the gateway host. Rooms need `OPEN_DESIGN_USERCONTENT_URL`; `OPEN_DESIGN_ROOM_DAYS` (default 7) sets how long an unused room is kept, swept with projects every hour.

- **Event streams.** Each open room page holds one `text/event-stream` connection (heartbeat every 25 s). Traefik and Cloudflare must not buffer it or cut it short: no response buffering on the user-content router, and an idle timeout above 30 s (Cloudflare's 100 s default is fine). The page reconnects on its own after a drop.
- **Limits.** 20 people at once per room (the 21st stream gets 429), 800 elements, 25 MB of images, 20 new rooms an hour per address, edits and cursor posts rate-limited per person.
- **Health.** `GET /healthz` reports `rooms: true` when rooms are on.

## Backups

A nightly job copies `/opt/feima/prod/open-design/data` to Cloudflare R2 (or Azure Blob) and keeps 7 copies. Anonymous projects live 7 days, so older copies would hold nothing useful.

The `open-design-gateway` role installs it as `/opt/feima/prod/open-design/backup.sh` with a root cron entry, once `open_design_backup_enabled` is on and the rclone config (a remote named `od-backup`) is in Vault. It runs rclone in a throwaway container:

```sh
docker run --rm -v /opt/feima/prod/open-design/data:/data:ro \
  -v /opt/feima/prod/open-design/rclone.conf:/config/rclone/rclone.conf:ro \
  rclone/rclone:1.68 sync /data od-backup:open-design-gateway/$(date +%a) --exclude 'views/**'
```

Viewer copies are left out because they can be made again. Test a restore once before the first submission (below).

## Runbook

- **Deploy.** Run the Gateway image workflow with `push`. Then, in feima-infra, run `ansible-playbook playbooks/deploy-open-design-gateway.yml -l global_prod -e open_design_gateway_version=<version>`.
- **Roll back.** Run the playbook again with the previous version. Data is unaffected.
- **Maintenance.** Set `OPEN_DESIGN_GATEWAY_READONLY=1` and redeploy. Every tool that writes then answers with a notice, and browsing, downloads and viewer links keep working.
- **Restore.**
  1. Stop the container.
  2. Copy the day back with the same rclone container (`sync od-backup:open-design-gateway/<day> /data`, data mounted read-write; the steps are at the top of `backup.sh`), then `chown -R 10001` the data folder.
  3. Start the container and run `deploy/smoke-test.sh`.
- **Health.** `GET /healthz` is watched from outside (Cloudflare health check or UptimeRobot). It reports the version, open sessions, browsers running and waiting, unreaped processes (`zombies`, should be 0), and whether sign-in, the viewer and read-only mode are on.
- **Logs.** The gateway logs to stderr: start-up and errors, never design content.
