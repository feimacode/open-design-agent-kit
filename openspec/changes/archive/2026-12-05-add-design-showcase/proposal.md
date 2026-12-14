Roadmap area: Artifact management (also Professional workflows, Hosts and distribution)

## Why

Showing a design to someone else happens in almost every job: an internal demo, teammates reviewing, a client pitch. Today each case is improvised. The internal `compare.html` of an exploration is a picker for the maker (no phone view, no checks, can't be published). `before-after.html` shows one redesign. Publishing gives a link to one design. A PDF is screenshots. Nothing presents a set of designs to a viewer, lets them click through the real thing, or shows what each action does.

The design showcase study (2 December 2026) compared pitching and showcasing across runtimes: Claude Desktop (local and hosted plugin), ChatGPT (desktop and web) and the VS Code / Copilot extension. Every runtime can build a page (Chromium is on the device or on the gateway). They differ only in how the page leaves the chat: the hosted gateway has a read-only viewer link, Claude has private artifacts, the rest have temporary or own hosting. So the design is one page, delivered by the best channel each runtime has, with recorded clips and a PDF as the fallback everywhere.

Iven's constraints: interaction and cause and effect matter, and our cloud must not become a design store. Long-lived links, history and comments live in what the person already has (their folder or GitHub, their own hosting, Claude artifacts).

Depends on add-interaction-moments for hotspots and clips. Works without it (no moments, no clips).

## What Changes

- **New MCP tool `showcase_feima_design`.** Takes a list of entry paths (1 to 6 designs), or an exploration id, a collection, or a redesign; a `preset`; and optional per-design notes. Writes `showcase/<name>/index.html` with the designs' files copied beside it, registered as its own artifact so check, export and publish work on it.
- **The page.** Each design shows live in a frame at desktop and phone size (switchable), so viewers click, type and move between linked screens. Its moments (add-interaction-moments) show as numbered hotspots with a "play" control that runs the steps in order with a visible pointer. Each design has a title and a short note. Keyboard and screen-reader friendly; works at phone width.
- **Presets.**
  - `team-review`: check results per design, a version label and "changed since" against the last showcase of the same designs, and comment anchors (`data-od-id`) kept.
  - `demo`: full-screen mode, guided play through all moments, presenter notes hidden from viewers; no check details or file names.
  - `client-pitch`: the current site and its top audit findings (when there is an audit), each concept with the findings it fixes (re-checked, the before/after rule), white-label header (agency name, logo, contact from the call or workspace config), concept marks kept, one closing question; no kit badge by default.
- **Fallback exports.** `export_feima_design_artifact` on a showcase writes a PDF (landscape, one section per design: desktop and phone stills, the moments' key frames with a link to each clip) and the moment clips. An `email` export writes a short cover note (subject, 2 or 3 lines, the link or "PDF attached", the ask) as text; the kit never sends it.
- **Delivery by runtime.** `publish_feima_design_artifact` on a showcase picks the default channel from the profile, and says why:
  - hosted gateway: the viewer link, now able to serve a showcase folder with several designs;
  - Claude with an Artifact tool: a private Claude artifact when the showcase fits in one page (designs inlined, under the artifact preflight's 16 MB), otherwise temporary or own hosting;
  - ChatGPT desktop, VS Code and other local hosts: the PDF and clips first, and temporary or own hosting (Netlify, Cloudflare Pages, Vercel, GitHub Pages) as the link.
  The existing warnings stay: concept pages go to the business, not posted publicly; `noindex` on every page.
- **Cost rule.** Nothing new is kept long term on the gateway. Showcase links follow the project's retention (7 days for anonymous projects), files are static and served read-only, and moment recording counts toward the per-project render cap. Long-lived sharing is the person's own hosting or a Claude artifact.
- **Skills.** A new `feima-design-showcase` skill (also reached from preview, publish, explore and redesign): picks the preset from the request ("show my team", "demo", "pitch to the owner"), asks for nothing it can infer, builds, checks, offers moments when there are none, and delivers.

Not in this change: viewers picking or voting inside the page (needs shared state; artifact database later, see add-artifact-comment-review), comments for viewers without Claude, sending email, real-time co-viewing, paid team storage.

## Capabilities

### New Capabilities
- `design-showcase`: the showcase page, presets, fallback exports and delivery by runtime.

### Modified Capabilities
- `artifact-publishing`: default channel chosen per profile for showcases; the hosted viewer serves multi-design showcase folders.

## Impact

- `packages/core`: `export/showcase.ts` (page template, copy of designs, presets), reuse of `beforeAfter.ts` pairing for `client-pitch`, contact-sheet capture for stills, PDF layout; publish default channel by profile in `generation/publishArtifact.ts`.
- `packages/mcp-server`, `packages/vscode`: `showcase_feima_design`. Hosted gateway: the tool is available; `client-pitch` audit content only when an audit exists (site audit stays hidden on the gateway, so hosted pitches show concepts without measured "before" findings).
- `packages/mcp-gateway`: viewer serves a showcase folder (the page plus each design's copied files) under one view id.
- Content: new skill `feima-design-showcase`; preview, publish, explore, redesign skills point to it. Docs: new guide `guides/showcase-your-designs.md`, tools reference, publish guide.
- Evals: one brief per preset.
