Roadmap area: Community and growth

## Why

The gallery's example pages offer only a remix prompt, which needs Feima Design installed in the chat. Someone who just likes an example and wants it in Claude as an artifact, to look at, share or keep editing there, has no direct route. Today that takes the kit: `remix_feima_design_example`, then `publish_feima_design_artifact` with provider `claude-artifact`, which only works where the agent has an Artifact tool. Design systems already have a direct route (their prebuilt Claude Design builds and an **Open in Claude** prompt); examples should too. Iven asked for it on 24 December 2026.

Two limits shape the design (checked 24 December 2026):

- A Claude artifact is one page of at most 16 MB that loads scripts only from a few CDNs, styles only from Google Fonts and nothing else from outside (`ARTIFACT_ALLOWED_HOSTS` in `core/export/artifactPreflight.ts`). An example's own files (CSS, JS, pictures) have to be inside the page.
- In a claude.ai chat the model writes the artifact itself, so it has to copy the page token by token. That works for a small text-only page; it doesn't for a page with pictures inlined. Bundled examples are small (median 48 KB, 90th percentile 100 KB, largest 452 KB before inlining), but 82 of them use pictures or `url()`. Claude Code and Claude Desktop can publish a downloaded file as it is (`publish_files`), so size matters little there.

## What Changes

- **An artifact-ready page per example.** The gallery build writes `examples/<slug>/artifact.html`: the example as one self-contained page (local CSS, scripts, pictures and fonts inlined, as `export_feima_design_artifact` format `standalone` does), with remote loads the artifact viewer would block reported by the artifact preflight. An example whose page is over 16 MB or loads from a blocked host gets no artifact page and is listed in the build output.
- **"Put it in Claude" on each example page,** beside the remix prompt, with the route that fits the page:
  - **Open in Claude** (claude.ai chat): a prompt that asks Claude to fetch `artifact.html` and make an HTML artifact of it unchanged. Offered only when the page is under a copy budget (default 60 KB, no inlined pictures), since the model has to write it out.
  - **Claude Code or Claude Desktop:** a prompt to download `artifact.html` and publish that file unchanged as a private Claude artifact (the Artifact tool's publish-from-file), for every example with an artifact page.
  - **Download** `artifact.html`, to upload anywhere that takes an HTML file.
- **For agents:** `gallery.json` lists each example's `artifact` URL, size and which routes it has, so the kit and other agents can link it.
- **Not in this change:** publishing the examples ourselves as shared Claude artifacts and linking those (one click, no copying), because sharing an artifact publicly is a step Iven takes by hand per artifact; it can follow for the featured examples. Claude Design canvas exports of examples (`export_feima_design_artifact` format `claude-design`) also stay a kit route.

## Capabilities

### New Capabilities
- `gallery-example-artifacts`: an artifact-ready page per gallery example and the routes that put it into Claude.

### Modified Capabilities
None.

## Impact

- `scripts/build-gallery.ts` (example spokes, `gallery.json`); reuses the standalone export and `artifactPreflight` from core. No server, no account, nothing sent anywhere by the gallery: every route is a prompt, a link or a download.
- The deployed gallery grows by the inlined pages (about 20 to 40 MB for 195 examples, estimated).
