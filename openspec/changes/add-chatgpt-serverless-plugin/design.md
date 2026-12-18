## Context

Probe results from ChatGPT on the web, 18 December 2026 (Iven's account, Windows browser):

| Check | Result |
|---|---|
| Skills-only plugin upload (`.codex-plugin/plugin.json` + `skills/`) | Loads on the web, skill runs, no "Desktop only" label |
| Skill files on the sandbox's disk | No. Not under `/mnt`, `/home`, `/opt`, `/tmp` |
| Skill reader | Reads every bundled file; a 120 KB file came back whole, not paged |
| Copying that 120 KB file into Python | Failed: "full content not transferred between tools" |
| Runtimes | Python 3.13.5, Node 22.16, Chromium 144 (`/usr/bin/chromium`), Playwright py 1.57 (no browser cache), LibreOffice 25.2, FFmpeg 7.1, python-pptx 1.0.2, Pillow 12.3, ReportLab, BeautifulSoup |
| Fonts | ~2,600 `fc-list` entries; `document.fonts.check('16px Inter')` true; DejaVu, Cabin, Cantarell, Carlito, Amiri, Inter Display |
| Network | None. DNS fails for GitHub, our Pages, our gateway, PyPI, Google Fonts |
| `set_content` → PNG / PDF | PASS, JS ran, 0.16 s / 0.04 s; data-URI image inside the page renders |
| `goto` to `data:`, `file://`, `127.0.0.1`, routed `https://feima.local` | All `ERR_BLOCKED_BY_ADMINISTRATOR` |
| Chromium command line `--screenshot` / `--print-to-pdf` | Timed out (first attempt: GPU process abort) |
| python-pptx then LibreOffice → PDF | PASS, 3.3 s |
| `/mnt/data` downloads; HTML in the side browser | Both work |

## Goals / Non-Goals

**Goals:** one zip anyone can upload on ChatGPT web; designs checked and exported in ChatGPT's own sandbox; a design can continue in a new chat; the same folder layout as the kit.

**Non-Goals:** replacing the hosted listing or the local plugin; editable PowerPoint, video, boards, live sharing or shop and Figma hand-offs; any network use.

## Decisions

### 1. Layout copied from what ChatGPT itself exports
`.codex-plugin/plugin.json` with `name`, `version`, `description`, `author`, `skills: "./skills/"` and an `interface` block (display name, descriptions, developer name, category, default prompts, icon). No root `plugin.json`, `mcp.json` or `.app.json`. This is the layout of the zip ChatGPT exported for a custom app, minus the app, and is what probe 1 loaded on the web. Adding anything that declares a server risks the Desktop only label, so the build fails if one appears.

### 2. Scripts in Python, written out by the model
Claude's serverless scripts are Node and are extracted from Markdown by `awk` because claude.ai mounts skill files. ChatGPT doesn't mount them, so every script has to pass through the model: read with the skill reader, then written with the Python tool. That makes size the first constraint (probe 13 failed at 120 KB). Python is used because Playwright for Python is installed and Node's isn't, and because the model is most reliable writing Python files with its Python tool.
- Each script stays under the per-file budget measured in task 1.1; the build fails above it. Copy-budget probe (18 Dec 2026, ChatGPT web): 8, 16, 32 and 64 KB files each copied byte-exact three times out of three, in one Python call per try; ChatGPT said the text passed through its tools rather than being retyped. Budget set to 32 KB (half of 64). The 120 KB failure in probe 2 stays the known upper bound.
- Setup writes one file per call and checks a SHA-256 printed in SKILL.md, so a truncated copy is caught and rewritten, not run.
- Shared logic stays in the Node sources of the kit; the Python scripts are small ports with tests that compare their output with the Node versions on fixtures (check findings, inlined HTML).

Alternative considered: one big script carrying everything. Rejected: it would exceed what the model can copy.

### 3. Rendering without navigation
Every navigation is blocked by browser policy, so `render.py` never calls `goto`. It builds one HTML string: local stylesheets inlined into `<style>`, images and fonts as data URIs, `<base>` removed. Then `set_content(html, wait_until="load")`, `document.fonts.ready`, the checks via `page.evaluate`, `screenshot` and `pdf`. Launch flags: `executable_path="/usr/bin/chromium"`, `--no-sandbox --disable-gpu --disable-dev-shm-usage`, headless. Remote URLs in a page (web fonts, CDN scripts) can't load; the check reports them as `blocked-offline` findings and the recipes already prefer system and bundled fonts.

### 4. Storage: chat files plus a zip
`/mnt/data/<design>/` is the working folder during a chat. ChatGPT's sandbox files are temporary, so each round the person accepts ends with links to `<design>.zip` (working files, no exports or checks) and the exports. A new chat restores by attaching the zip. Uploaded files land in `/mnt/data`, which the probe of `add-chatgpt-folder-sync` already showed. The zip uses the kit's folder layout, so `restore` or simply unzipping into a local workspace continues the design in the local kit. Not chosen: storing in a ChatGPT project or memory (no file API a skill can rely on), or pushing to our server (no network).

### 5. Content bundled, the rest linked
No network and no MCP, so the catalogue can't be fetched. The zip carries the design-system index (all 198 names, tags, gallery links), about 12 systems in full (`DESIGN.md` + `tokens.css`, a mix across poster, deck, landing page, dashboard and social looks), one starter example per surface, and the craft notes. Asking for any other system gets its gallery link and the option to attach its files. The size budget comes from task 1.3 (upload limit for ChatGPT plugin zips is undocumented; Claude's is 30 MB).

### 6. One skill, shared text with Claude serverless where it fits
A single `feima-design` skill like the Claude serverless plugin, with its own SKILL.md source because setup, render, storage and restore differ. Craft notes, design systems and example files come from the same sources and selection code as `build-serverless-plugin.mjs`.

## Risks / Trade-offs

- **ChatGPT changes the sandbox** (browser removed, policy tightened, skills mounted after all) → keep the probes in `scripts/probe-chatgpt-sandbox/`, re-run them before each release, and keep the `no-browser` path honest.
- **The model miscopies a script** → per-file hashes in SKILL.md; the setup step re-reads and rewrites on mismatch, and stops with a clear message after two tries.
- **Upload isn't available on every plan** → unknown for Free and Plus; task 1.2 checks. If Free can't upload, the docs say so and the listing remains the Free route.
- **Two serverless plugins to keep in step** → shared content selection and a parity test on rendered findings.
- **Bundled systems age** → the build takes them from the same sources as everything else, so each release refreshes them.

## Open Questions

- Largest file the model copies reliably from the skill reader into Python (task 1.1).
- Largest plugin zip ChatGPT accepts, and whether Free and Plus accounts can upload one (task 1.2).
- Whether the same zip also loads in ChatGPT desktop and in Codex alongside the local plugin without clashing names (task 1.2).

## Live runs (18-19 Dec 2026)

- ChatGPT web now runs a Codex runtime sandbox (`/opt/codex/runtimes/codex-primary-runtime`, LibreOffice and Node there, Playwright for Python 1.62). `/usr/lib/chromium` links to `/opt/codex/browsers/chromium`, which was empty on 19 Dec though the 18 Dec probe had Chromium 144. ChatGPT's cloud browser is a separate machine and can't open sandbox files.
- Decision (Iven, 19 Dec): with no browser, the plugin gives the preview and the zip only, says exports need a browser, and makes no fallback exports (no LibreOffice PDF, no image generation).
- In ChatGPT desktop Work mode the skill runs on the person's computer (no `/mnt/data`, maybe no Python): it points to the desktop plugin instead.
