# ChatGPT sandbox probes

Skills-only plugins (no MCP server, no app) that answer what Feima Design's ChatGPT web plugin can rely on in ChatGPT's own Python sandbox (openspec `add-chatgpt-serverless-plugin`). ChatGPT on the web accepts a plugin like this as an upload; one that declares a server is marked Desktop only.

| Probe | What it answers | Result |
|---|---|---|
| `sandbox-probe` | Does a skills-only upload load on the web? Are skill files on disk? Runtimes, fonts, network, browser, download links | 18 Dec 2026: loads on the web; skill files readable only with the skill reader; Python 3.13, Node 22, Chromium 144, Playwright for Python, LibreOffice, ffmpeg, python-pptx, about 2,600 fonts; no network |
| `render-probe` | Which ways of rendering a page work; can a 120 KB skill file be read and copied | 18 Dec 2026: `page.set_content` to PNG and PDF works; every navigation (`file:`, `data:`, localhost, routes) is blocked; Chromium on the command line times out; PPTX to PDF through LibreOffice works; 120 KB read whole, but copying it into Python failed |
| `comment-probe` | Can a page in ChatGPT's side browser select elements on click, take typed notes, keep them over a reload and copy them back to the chat (clipboard or select-to-copy)? For refining designs on the web without an in-chat app view | 19 Dec 2026: page runs in a frame on `*.web-sandbox.oaiusercontent.com`; hover, click to select and typing work; `navigator.clipboard` refused (NotAllowedError) but `execCommand('copy')` works and pastes into the chat box; localStorage works |
| `copy-budget-probe` | The largest script ChatGPT copies byte-exact into the sandbox (task 1.1): 8, 16, 32 and 64 KB files, three tries each | 18 Dec 2026: 8, 16, 32 and 64 KB all byte-exact, three tries each, one Python call per try (ChatGPT passed the text through its tools) |

The plugin's build keeps every script under `SCRIPT_BUDGET` in `scripts/build-chatgpt-serverless-plugin.mjs` (32 KB: half of the largest size the copy probe passed).

## Build and run

```bash
node scripts/probe-chatgpt-sandbox/pack.mjs        # zips in dist/probe-chatgpt-sandbox/
```

1. In ChatGPT on the web, open **Plugins**, choose to upload a plugin and pick the zip.
2. Start a new chat with the plugin on and say "Run the Feima copy budget probe" (or "Run the Feima sandbox probe", "Run the Feima render probe", "Run the Feima comment probe").
3. Copy the report it gives into the change's `design.md` and tick the task.

The generated test files (the render probe's `big.md`, the copy probe's `copy-*.py`) are written by `pack.mjs`, not kept in git.
