## Context

The kit's work splits into three groups:

1. **Knowledge**: recipes, design systems, rules. This is already Markdown and JSON.
2. **Pure logic**: brief assembly, token maths, colour pairs, QR codes, manifests, sync bundles. These are TypeScript modules in `packages/core` with no browser.
3. **Rendering**: checks, PNG, PDF, PPTX and video exports, site measuring. These need Chromium through Playwright.

The hosted server does all three for Claude web users today. In a serverless plugin, group 1 is skill files, group 2 is scripts, and group 3 depends on the sandbox.

## Goals / Non-Goals

**Goals:** a Claude directory plugin that passes the automated checks without a reviewer hold, keeps the person's work in their own Claude artifacts, and does as much as the sandbox allows without our server.

**Non-Goals:** parity with the local plugin, running our MCP server in the sandbox, downloading a browser.

## Decisions

1. **Scripts use Node built-ins only.** The directory refuses or holds run-time installs and minified bundles. Node 22 ships `fetch`, `WebSocket` and `zlib`, enough for a ~200-line DevTools client and zip handling. Alternative: bundle Playwright. Rejected: about 5 MB, minified, over the 256 KiB limit.
2. **Render only with a browser that's already there.** `render.mjs` looks for Chrome or Chromium on the PATH and in known Playwright cache folders. If none is found, it exits with `no-browser`, and the skills skip checks and exports. Probe 1.1 decides how often that happens on claude.ai. Fetching a browser would break decision 1 and the default network setting.
3. **Artifact = durable copy, sandbox = working copy.** Publishing resends the whole page, so it happens once per round, not per edit. The packed files reuse `application/od-sync+json`, so the local kit's `restore_feima_design_artifact` can open a serverless design and the other way round.
4. **Curated design systems.** The full catalogue (198 systems, about 2,100 files) can't fit 512 files. Ship a curated set of about 30, two files each (`DESIGN.md`, `tokens.css`) plus one index, and link the public gallery for the rest without fetching it.
5. **A third skill variant.** `serverless` sits beside `local` and `hosted` in the same region mechanism (`add-hosted-skill-sets`), so one source still renders every plugin.

## Risks / Trade-offs

- **No browser on claude.ai.** Then checks and pixel exports are gone, and the plugin is a recipe-and-artifact plugin. Mitigation: say so plainly, offer the hosted plugin or the local install for checked exports.
- **Reading an artifact in a new chat** may not work from every surface. Probe 1.1, part B. Fallback: the person attaches the artifact's downloaded HTML.
- **Artifact size.** Packed files with photos can pass the artifact limit. Keep photos as links where possible, refuse with a clear message otherwise (existing `artifact-sync` budget rule).
- **The directory scan** may still flag skills that tell Claude to run scripts. The checklist says such scripts aren't followed by the validator, but the security scan reads skill text. Keep every script readable and described in the README.

## Open Questions

- Which 30 design systems (by gallery traffic, genre spread)?
- Does claude.ai's artifact comment feature reach Claude, so comments can drive the refine loop?
