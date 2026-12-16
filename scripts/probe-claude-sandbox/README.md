# Claude sandbox probe

Answers what a **serverless Claude plugin** (openspec `add-claude-serverless-plugin`) can do in claude.ai with no MCP server: skills and scripts running in Claude's own code-execution sandbox, with the design kept in the person's Claude artifacts.

It takes about 15 minutes in a claude.ai chat. Turn on **Settings → Capabilities → Code execution and file creation** and leave the network setting at its default, because that's what most people have.

## Part A: the sandbox (one paste)

In a new chat, attach `probe.sh` (or paste it) and send:

> Run this script in your sandbox with bash exactly as it is, then paste its whole output back to me in a code block. Don't change it or fix anything it reports.

It prints one report covering:

- **Runtimes**: Node, npm, Python, pip.
- **Browsers already present**: Chromium or Chrome binaries, Playwright browser caches, and Python libraries (`reportlab`, `pptx`, `PIL`…).
- **Other tools**: LibreOffice, ffmpeg, the font count.
- **Hosts it can reach**: npm, PyPI, GitHub, Playwright's browser CDN, our gateways.
- **Installs**: whether `npm install playwright-core`, `npx playwright install chromium` and the pip equivalent work.
- **A render test**: one PNG and one PDF with whatever browser it found.

The checks, exports and site measuring need a browser. The answer to "render: ok" decides whether they can run serverless.

Checked in a Claude Code cloud container on 15 December 2026, where `google-chrome` was preinstalled: `render: ok`, Playwright's CDN blocked.

## Part B: artifacts as storage

1. In the same chat: *"Make an HTML artifact with a 1 MB block of text in a `<script type="application/json" id="od-files">` tag and the words Feima probe visible."* Then try again with 5 MB and 15 MB, and note where it fails.
2. Copy the artifact's link. Open a **new chat** and send: *"Read this artifact and tell me the first 200 characters inside its `od-files` tag: <link>"*. Note whether Claude can read it, and how: with a tool, a fetch, or not at all.
3. Same test in the Claude mobile app, if you have it.

## Part C: skill size

Upload a skill zip of about 10 MB and about 30 MB in **Settings → Capabilities → Skills**. Note the limit and the error. The directory also holds back any non-image file over 256 KiB and any plugin over 512 files, so those limits matter more than the upload limit.

## What to send back

The Part A output, and one line each for B1 (largest size that worked), B2 (read in a new chat: yes, no, how), B3 (mobile) and C.
