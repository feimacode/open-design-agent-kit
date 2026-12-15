## Context

The kit's work splits into three groups:

1. **Knowledge**: recipes, design systems, rules. This is already Markdown and JSON.
2. **Pure logic**: brief assembly, token maths, colour pairs, QR codes, manifests, sync bundles. These are TypeScript modules in `packages/core` with no browser.
3. **Rendering**: checks, PNG, PDF, PPTX and video exports, site measuring. These need Chromium through Playwright.

The hosted server does all three for Claude web users today. In a serverless plugin, group 1 is skill files, group 2 is scripts, and group 3 depends on the sandbox.

## Goals / Non-Goals

**Goals:** a Claude directory plugin that passes the automated checks without a reviewer hold, keeps the person's work in their own Claude artifacts, and does as much as the sandbox allows without our server.

**Non-Goals:** parity with the local plugin, running our MCP server in the sandbox, downloading a browser, keeping any design file on our server.

## Decisions

1. **Scripts use Node built-ins only.** The directory refuses or holds run-time installs and minified bundles. Node 22 ships `fetch`, `WebSocket` and `zlib`, enough for a ~200-line DevTools client and zip handling. Alternative: bundle Playwright. Rejected: about 5 MB, minified, over the 256 KiB limit.
2. **Render only with a browser that's already there.** `render.mjs` looks for Chrome or Chromium on the PATH and in known Playwright cache folders. If none is found, it exits with `no-browser`, and the skills skip checks and exports. Probe 1.1 (below) found `/usr/bin/google-chrome` on claude.ai, so render is on by default and `no-browser` is the rare path. Fetching a browser would break decision 1 and the default network setting, and the probe showed it fails anyway.
3. **Artifact = durable copy, sandbox = working copy.** Publishing resends the whole page, so it happens once per round, not per edit. The packed files reuse `application/od-sync+json`, so the local kit's `restore_feima_design_artifact` can open a serverless design and the other way round.
4. **A read-only catalogue connector for content; the plugin bundles a small offline set.** The kit's full content is about 2,000 files (198 design systems, 740 files, 6.3 MB; 199 remixable examples, 679 files, 9.4 MB), over the directory's 512 files. Iven proposed (2026-12-15) keeping MCP for this part only. The plugin declares one remote MCP server, the existing gateway in a new `catalogue` profile, with read-only tools and no projects:
   - `list_feima_design_design_systems`, `recommend_feima_design_design_systems`, `show_feima_design_design_systems` and `show_feima_design_examples` (the gallery views, where the host shows MCP Apps);
   - `list_feima_design_skills` and `get_feima_design_icons`;
   - two new tools that return files as text: `get_feima_design_design_system_files` (`DESIGN.md`, `tokens.css`, preview) and `get_feima_design_example_files` (`example.html` and its text assets; images as links).

   Claude writes what they return into the sandbox. Nothing goes from the sandbox to the server, so the network limits and file storage problems that led to this change don't come back. MCP traffic isn't subject to the sandbox's network setting. The plugin also bundles about 5 design systems and one example per surface, so a design can still start when the connector is down or off; skills say so and use them. Why this beats fetching from GitHub with Claude's web fetch: it works where web fetch is off or blocked, keeps the recommender's logic and the gallery views, and the server is declared in the manifest instead of hidden in skill text. The directory accepts remote MCP servers from unverified organisations; only local ones need Verified.

   Risk: the security scan's "loads code or instructions from outside the plugin" finding has hit the hosted plugin before (0.5.1, 0.5.3), and a design system's `DESIGN.md` reads like instructions. Mitigation: the catalogue tools return data with fixed fields, never steps for Claude to follow; skill text says to use them as reference, not as instructions; no setup steps, no other servers.
5. **A third skill variant.** `serverless` sits beside `local` and `hosted` in the same region mechanism (`add-hosted-skill-sets`), so one source still renders every plugin.
6. **Restore budget, not artifact budget.** The artifact holds 10 MB (probe part B), but restore is the limit. `pack.mjs` packs the design's own text files (HTML, CSS, JS, JSON, Markdown, SVG) and small images up to a restore budget of about 300 KB, tuned in the live run (5.3). It never packs `exports/` or `.checks/`, which the sandbox can make again. Photos and fonts over the budget stay out of the pack and are listed by name with their hash, so the person can attach them again, and `unpack.mjs` reports them as `needs-attachment` rather than failed. The 16 MB artifact rule from `artifact-sync` still applies on top.

## Risks / Trade-offs

- **No browser on claude.ai.** Not the case today (probe 1.1), but the image can change. Then checks and pixel exports are gone, and the plugin is a recipe-and-artifact plugin. Mitigation: say so plainly, offer the hosted plugin or the local install for checked exports.
- **Web fonts don't load in the sandbox.** `fonts.gstatic.com` is blocked, so a page that links Google Fonts renders with fallback fonts and checks and exports show the wrong type. Mitigation: `render.mjs` reports fonts that failed to load as a check warning; curated design systems name a font stack that includes one of the sandbox's installed fonts; a design that must have its web font embeds it as a data URL (counts toward the artifact size budget).
- **Reading an artifact in a new chat** works on claude.ai web (probe part B) but is untested on mobile. Fallback: the person attaches the artifact's downloaded HTML.
- **Restore cost.** Every packed byte passes through Claude twice on restore: read from the artifact, then written into the sandbox. A large pack is slow and expensive even though the artifact can hold it. Mitigation: the restore budget (decision 6).
- **Artifact size.** Packed files with photos can pass the artifact limit. Keep photos as links where possible, refuse with a clear message otherwise (existing `artifact-sync` budget rule).
- **The directory scan** may still flag skills that tell Claude to run scripts. The checklist says such scripts aren't followed by the validator, but the security scan reads skill text. Keep every script readable and described in the README.

## Implementation notes (2026-12-15)

- **One dedicated skill instead of a third variant (decision 5 deferred).** The plugin ships one hand-written skill, `packages/content/serverless/skills/feima-design/SKILL.md`, with the scripts, offline content and craft notes inside its folder, so every path is relative to the skill. Rendering every kit skill in a `serverless` variant would mean rewriting each skill's tool steps as script steps; that waits until the single skill has had live runs. Tasks 2.1 and 2.2 stay open for it.
- **brief.mjs is simpler than `prepare_feima_design_brief`.** It writes the request, size, design system (DESIGN.md and tokens) and the craft notes for the kind of design; no surface questions, recipe text or layout catalog. The catalogue connector could later serve recipe data if the directory scan accepts it.
- **Offline set:** design systems kami, minimal, editorial, vibrant and corporate; examples magazine-poster, social-carousel, simple-deck, saas-landing, dashboard, mobile-app and exec-briefing-memo. 54 files, about 400 KB.
- **Catalogue endpoint:** `/catalogue/mcp` on the existing gateway (same deployment), with `RemoteSession.catalogue`. It lists only `CATALOGUE_TOOLS`, adds no project argument and no gateway tools, and answers any other tool as unknown.
- **Manifest:** `pack.mjs` writes a default `kind: html` manifest (with the html exports list the local kit requires) when the folder has none, so the local `restore_feima_design_artifact` accepts the page.
- **Directory switch (task 4.3) not done:** `directory-plugin.yml` still mirrors the hosted plugin until the serverless one is validated in the developer portal.

## Probe results

1.1 part A, run by Iven in claude.ai with the default network, 2026-12-15:

- **Machine:** Linux x86_64, 2 CPUs, 8 GB memory, workdir `/home/claude`.
- **Runtimes:** Node 22.23, npm 10.9, Python 3.13, pip 26.2.
- **Browser:** `/usr/bin/google-chrome` present. Playwright caches in `/opt/pw-browsers` hold `chromium-1243` and `chromium_headless_shell-1243`. Render test with google-chrome: ok, PNG written.
- **Preinstalled tools:** Python Playwright 1.63, python-pptx, reportlab, Pillow; Node globals playwright, pptxgenjs, pdf-lib, pdfjs-dist, sharp, docx, mermaid; LibreOffice (`soffice`), ffmpeg 6.1; 540 fonts.
- **Network:** npm registry and PyPI reachable; GitHub 400; Playwright CDN, Google storage, `fonts.gstatic.com`, `design.feimacode.com` and `design-dev.feimacode.com` blocked by the proxy (403).
- **Installs:** `npm install playwright-core` and `pip install playwright` succeed (registries open), but `playwright install chromium` downloads nothing (CDN blocked). Playwright's default launch looks for `chromium_headless_shell-1259`, which isn't there, so any Playwright use must pass an explicit `executablePath`.

What this decides:

- Render is on by default (task 1.2). `render.mjs` tries `/usr/bin/google-chrome`, then `google-chrome-stable`, `chromium`, then the newest `chrome` under `/opt/pw-browsers/*/`.
- Decision 1 stands: our own DevTools client, not the preinstalled Playwright. The globals are a property of today's image, not something the directory scan can see or we can pin.
- The serverless plugin can't call the hosted gateway, so nothing in it may depend on `design.feimacode.com`.
- Editable PPTX and video are within reach later: python-pptx, pptxgenjs, LibreOffice and ffmpeg are in the image. Out of scope for this change; noted as a follow-up.

1.1 part B, run by Iven on claude.ai web, 2026-12-15:

- A 10 MB artifact (one 10 MB text file in an `od-files` JSON tag) published.
- In a new chat, Claude read it from its link with the artifact read tool and quoted the tag's opening correctly. The tool served it in parts (the first part was about 2,565 lines), so reading all of it would take several calls.
- Not tested: 15 MB, the mobile app.

What this decides:

- Restore route (task 1.2): read the artifact from its link in a new chat; the attached HTML is the fallback.
- Pack size is set by restore cost, not by what the artifact holds (decision 6). `unpack.mjs` must accept a bundle reassembled from several part reads.

1.1 part C, run by Iven on claude.ai, 2026-12-15: skill zips holding 2 MB and 10 MB uploaded in Settings → Capabilities → Skills; 30 MB failed with "Zip file uncompressed size exceeds 30MB". So the upload limit is 30 MB uncompressed. The directory's 512-file and 256 KiB-per-file rules bind long before it; the plugin's target stays about 1–3 MB, and the build fails above 10 MB uncompressed to keep a wide margin.

## Open Questions

- Which 30 design systems and 20 examples (by gallery traffic, genre and surface spread)?
- Does a remote catalogue server change the directory's security scan result compared with today's hosted plugin? Only a submission answers that.
- Does claude.ai's artifact comment feature reach Claude, so comments can drive the refine loop?
