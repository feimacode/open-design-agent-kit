# Feima Design for ChatGPT on the web (source)

Source of the skills-only ChatGPT plugin (openspec `add-chatgpt-serverless-plugin`). `scripts/build-chatgpt-serverless-plugin.mjs` builds it into a folder you name (`--out`, nothing is kept in git) and zips it (`--zip`); `scripts/build-app-bundles.sh` attaches `feima-design-chatgpt-web-<version>.zip` to every release and dev build. `--check` (in `npm run lint`) builds into a temp folder and checks the limits: no server or app file, every script under the copy budget, no network calls, no placeholders.

- `skills/feima-design/SKILL.md`: the skill, with `{{…}}` placeholders the build fills (script hashes, the scripts table, the kinds of design).
- `scripts/`: small Python scripts ChatGPT writes into its sandbox and runs. Standard library plus Playwright, python-pptx and Pillow, which ChatGPT's sandbox has. No network. `page_checks.js` is added by the build from the Claude serverless plugin's `render.mjs`, so both run the same in-page checks.

Why it looks like this (probes on ChatGPT web, 18 December 2026): a plugin with only skills loads on the web; skill files are read with the skill reader but aren't on the sandbox's disk; the model can't copy a 120 KB file into Python in one go; the sandbox's Chromium refuses every navigation but renders `set_content()`; there is no network.

Tests: `scripts/test/chatgpt-web-plugin.test.mjs` (the build, the hashes, and the scripts run with Python and Playwright where installed). Probes: `scripts/probe-chatgpt-sandbox/`.
