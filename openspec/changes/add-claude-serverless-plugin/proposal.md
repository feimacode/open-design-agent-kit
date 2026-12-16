Roadmap area: Hosts and distribution

## Why

People who use Claude without a local server (claude.ai, the mobile apps, Desktop chats with no folder) get Feima Design through the hosted MCP plugin today. That route has three problems we keep hitting:

- **The directory.** Claude's plugin directory takes local MCP servers only from Verified organisations, and every remote-plugin version since 0.4.0 has been refused at least once by the automated checks, most often for "Loads code or instructions from outside the plugin".
- **Files live on our server.** The 7-day anonymous retention, the 24-hour links and the whole-file `write_feima_design_file` round trips all come from that. claude.ai's sandbox can't reach our host to sync, because its default network setting allows only Anthropic hosts and package registries ([network access](https://claude.com/docs/cowork/guide/network-access)).
- **The view.** The person looks at a frozen viewer link or the in-chat view, while Claude artifacts, which persist, version and share, sit unused.

On 15 December 2026 Iven decided: **serverless for Claude.** The Claude directory listing becomes a plugin with no file-handling MCP server (a read-only catalogue connector serves design systems and examples, added the same day). Skills and readable scripts run in Claude's own code-execution sandbox, and the design lives in the person's Claude artifacts. (ChatGPT keeps the hosted server, with folder sync: `add-chatgpt-folder-sync`.)

## What Changes

- **A new build, the serverless plugin** (`packages/claude-plugin-serverless`, mirrored to the directory repo in place of today's remote-only copy): skills rendered with a new `serverless` variant, a `scripts/` folder, a small offline set of design systems and examples, README and license. Its `.mcp.json` declares only the catalogue connector. No local server, no `package.json` or lockfile, nothing downloaded at run time. It stays within the directory's limits: at most 512 files, each non-image file under 256 KiB, readable source.
- **Scripts that need nothing but Node** (built-ins only, including Node 22's `WebSocket` for a small Chrome DevTools client):
  - brief assembly (what `prepare_feima_design_brief` returns today, as a script over the bundled recipes);
  - **render** (`render.mjs`): finds a browser already in the sandbox and runs the kit's checks, PNG and PDF exports in it. Without a browser it says so, and the skills skip checks and exports instead of guessing;
  - **pack and unpack** (`pack.mjs`, `unpack.mjs`): the design folder to and from one self-contained artifact page carrying the working files in the existing `application/od-sync+json` block (`artifact-sync` format).
- **A read-only catalogue connector**: the gateway in a `catalogue` profile serves design systems, remixable examples, icons and the recipe list (including the gallery views), with two new tools returning a design system's or an example's files as text. No projects, uploads or stored files.
- **Claude artifacts as storage and view.** Claude keeps the design in its sandbox during a chat, publishes it as the person's private artifact (with files packed) at the end of each round, and in a new chat restores it from the artifact link. The artifact is what the person looks at, shares and comments on.
- **Exports without the server**: PNG and PDF via `render.mjs` when a browser exists. PowerPoint and print PDFs via Claude's own built-in file skills when it doesn't, flagged as "not checked by Feima Design".
- **A `serverless` variant in skill text**: `serverless-only` regions, and a `serverless: full | partial | none` field beside `hosted`. Board live sharing, photo upload pages, viewer links and anything else that needs our server is `none`.
- **The hosted Claude plugin stays** in the marketplace for people who want the server's features, but it's no longer the directory copy.

Not in this change: ChatGPT (separate change), the local plugins (unchanged), a Feima cloud library.

## Capabilities

### New Capabilities
- `claude-serverless-plugin`: the Claude plugin with no file-handling server, its scripts, its catalogue connector, and artifact-based storage.

### Modified Capabilities
- `artifact-sync`: the bundle is also written and read by `pack.mjs` and `unpack.mjs` without the MCP server (same format).

## Impact

- `packages/mcp-gateway` and `packages/mcp-server`: `catalogue` profile and the two file tools.
- New `packages/claude-plugin-serverless` (generated), `scripts/build-serverless-plugin.mjs`, scripts sources under `packages/content/serverless/` (or `packages/core` modules bundled as readable ESM, decided by the size check in task 1.3).
- `packages/content/scripts/localPrompts.mjs` and the content check: `serverless` variant and field.
- `.github/workflows/directory-plugin.yml`: mirror the serverless plugin instead of `packages/claude-plugin`.
- Docs: `docs/getting-started/claude-and-chatgpt-web.md`, directory README, ROADMAP area 7.
- Probes: `scripts/probe-claude-sandbox/` (task 1.1).
