---
name: feima-sandbox-probe
description: Use when the user says "run the Feima sandbox probe". Checks what ChatGPT's own Python sandbox can do for a serverless Feima Design (files that come with the skill, browsers, fonts, network, downloads) and reports a table.
---

# Feima sandbox probe

Run every step in your Python tool (code interpreter), even if one fails. Don't skip a step because you expect it to fail: the failure is the answer. Then reply with one table: step, result, details (paths, versions, errors).

1. **Skill files.** Find this skill's folder in the sandbox: search the file system for `feima-probe-marker.txt` (try `/mnt`, `/home`, `/opt`, `/tmp`, `/` with a depth limit). Report its full path and contents, and list the folder. If you can't find it in the sandbox, say whether you can read the skill's files any other way and how.
2. **Bundled script.** Run `scripts/probe.py` from that folder with `python3` and paste its whole output. If the folder wasn't found, say so and run the same checks yourself: Python version, `node --version`, any of google-chrome / chromium / chromium-browser / headless_shell, Playwright for Python, LibreOffice (`soffice`), ffmpeg, number of installed fonts (`fc-list | wc -l`), python-pptx, Pillow.
3. **Network.** Try fetching, with a 10 second timeout each: `https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/README.md`, `https://feimacode.github.io/open-design-agent-kit/`, `https://open-design.feimacode.com/healthz`, `https://pypi.org/simple/pillow/`, `https://fonts.googleapis.com/css2?family=Inter`. Report status codes or errors.
4. **Render.** Write `/mnt/data/probe.html` from `assets/probe.html` (or a page with a heading "Feima probe" if not found). If a Chromium-family browser exists, screenshot it to `/mnt/data/probe.png` at 800x600. Otherwise try Playwright, then `pip install playwright` (report if pip is blocked). Report which way worked.
5. **Download.** Give me download links to `/mnt/data/probe.html` and `/mnt/data/probe.png` (if it exists).
6. **Where am I.** Say which ChatGPT surface you think this is (web, desktop, mobile) and whether this skill came with any tools.
