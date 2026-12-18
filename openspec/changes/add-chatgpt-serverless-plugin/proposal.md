Roadmap area: Hosts and distribution

## Why

Most ChatGPT users can't get Feima Design on the web today. The local plugins (GitHub marketplace, `install chatgpt`, the local zip) are Desktop only. The hosted zip is Desktop only once uploaded, because any plugin that carries its own MCP config is. A custom MCP server works on the web but depends on the plan and is tied to one account. The directory listing, the one route that reaches everyone, was rejected on 17 December 2026 and has to be resubmitted.

On 18 December 2026 two probes run by Iven in ChatGPT on the web showed another way:

- **A skills-only plugin works on the web.** A zip with `.codex-plugin/plugin.json` (`"skills": "./skills/"`, no `mcp.json`, no `.app.json`) uploaded on chatgpt.com loads on the web and its skill runs. It needs no listing, no app id and no server, so one zip works for every account that can upload a plugin.
- **ChatGPT's own sandbox can make the design.** It has Python 3.13, Node 22, Chromium 144 at `/usr/bin/chromium`, Playwright for Python, LibreOffice, FFmpeg, python-pptx, Pillow and about 2,600 font entries (Inter included). `/mnt/data` is writable, its files come back as download links, and an HTML file opens in ChatGPT's side browser. Playwright's `page.set_content()` renders a page with JavaScript to PNG (0.16 s) and PDF (0.04 s), and a PPTX converts to PDF with LibreOffice.

The limits found: the sandbox has no network at all (DNS fails), the browser refuses every navigation (`file://`, `data:`, localhost, routed URLs: `ERR_BLOCKED_BY_ADMINISTRATOR`), and the skill's files aren't on the sandbox's disk. They're read through ChatGPT's skill reader, which returned a 120 KB file whole, but the model could not then copy all 120 KB into Python.

The Claude serverless plugin (`add-claude-serverless-plugin`) already does the same thing for claude.ai. This change makes its ChatGPT counterpart.

## What Changes

- **A new build, the ChatGPT serverless plugin** (`packages/chatgpt-plugin-serverless`, released as `feima-design-chatgpt-web.zip` on every release and dev build): `.codex-plugin/plugin.json` naming `./skills/`, one `feima-design` skill, small readable Python scripts, a bundled set of design systems and starter examples, the craft notes, an index of every design system with gallery links, README and licence. No MCP server, no app, nothing fetched at run time.
- **Setup by the model, in small pieces.** The skill's first step has ChatGPT read each script with the skill reader and write it to `/mnt/data/.feima/tools/`, one file per Python call, each file under a tested size budget (task 1.1). Design-system files are read for the brief and written only when the page links them (`tokens.css`).
- **`render.py`**: Playwright for Python with the sandbox's Chromium, never navigating. It inlines the page's local CSS, images and fonts into one HTML string, calls `set_content`, waits for fonts, then runs the kit's in-page checks (load errors, fonts that failed, overflow, contrast, tap targets) and writes PNG and PDF. Without a browser it exits `no-browser` and the skill says checks and exports aren't available instead of guessing.
- **Preview in ChatGPT's side browser**: every round writes a self-contained `preview.html` (assets inlined) and links it, since the side browser opens files from `/mnt/data`.
- **The chat's files are the working copy; a zip is the durable one.** `/mnt/data` lasts only as long as the chat, so each accepted round ends with a download link to `<design>.zip` (working files, no exports) and the exports. To continue in a new chat, the person attaches the zip and the skill unpacks it. Same file layout as the kit's design folders, so the local kit can open it.
- **Exports**: PNG and PDF from `render.py`; PowerPoint as images on slides with python-pptx (editable PowerPoint stays a local-kit feature); print PDF with `@page` sizes.
- **Content offline.** About 12 design systems and one starter example per surface are bundled. The rest are listed with gallery links: the person can browse them, and attach a design system's files downloaded from the gallery to use it here.
- **Docs and the release page** say which ChatGPT route fits whom: web zip (anyone who can upload a plugin), desktop local (full features), hosted listing (once approved).

Not in this change: the hosted ChatGPT plugin and folder sync (unchanged, still the directory submission), editable PowerPoint, video, boards, live sharing, a gallery "download for ChatGPT" button (follow-up, task 6.2).

## Capabilities

### New Capabilities
- `chatgpt-serverless-plugin`: the skills-only ChatGPT plugin, its setup, rendering, storage and content rules.

### Modified Capabilities
None. The Claude serverless plugin's requirements are unchanged; shared sources are an implementation detail.

## Impact

- New `packages/content/serverless-chatgpt/` (skill text and Python scripts), generated `packages/chatgpt-plugin-serverless/`, `scripts/build-chatgpt-serverless-plugin.mjs` (with `--check` in `npm run lint`).
- `scripts/build-app-bundles.sh` and the release and dev-build workflows: one more zip.
- Docs: `docs/getting-started/claude-and-chatgpt-web.md`, `docs/getting-started/chatgpt-desktop.md` (route table), README install section, ROADMAP area 7, CHANGELOG.
- Probes: `scripts/probe-chatgpt-sandbox/` (the two probe plugins from 18 December, kept for re-runs when ChatGPT's sandbox changes).
