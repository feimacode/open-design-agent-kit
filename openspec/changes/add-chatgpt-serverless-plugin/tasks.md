## 1. Probes and limits

- [x] 1.1a Probe 1 (feima-sandbox-probe, 18 Dec 2026): skills-only zip loads on ChatGPT web; runtimes, fonts, no network, skill files not mounted (results in design.md)
- [x] 1.1b Probe 2 (feima-render-probe, 18 Dec 2026): `set_content` PNG/PDF pass, every navigation blocked, PPTX to PDF pass, 120 KB skill-reader read pass, copy into Python fail
- [x] 1.1 Copy budget: skill assets of 8, 16, 32 and 64 KB; record the largest the model writes into `/mnt/data` byte-exact three times in a row; set the build's per-file limit to half of it (18 Dec 2026: 64 KB passed 3/3 at every size; limit 32 KB)
- [ ] 1.2 Reach: upload the probe on a Plus and (if possible) a Free account; upload a 5, 10 and 20 MB zip; load it in ChatGPT desktop and Codex next to the local plugin
- [x] 1.3 Size budget: pick the bundled design systems and starter examples within 1.2's limit; list every file (12 systems, 7 starters, 56 files, 505 KB uncompressed, 220 KB zipped; revisit after 1.2)
- [x] 1.4 Move both probe plugins into `scripts/probe-chatgpt-sandbox/` with a README (plus `copy-budget-probe` for 1.1; `pack.mjs` builds the zips)

## 2. Scripts (Python, standard library + Playwright + python-pptx only)

- [x] 2.1 `inline.py`: page folder to one HTML string (stylesheets, images, fonts as data URIs; remote URLs listed)
- [x] 2.2 `render.py`: launch with the flags in design.md, `set_content`, fonts ready, in-page checks, PNG, PDF; `no-browser` exit; findings as JSON
- [x] 2.3 `deck.py`: PowerPoint with one image per slide from the PNGs
- [x] 2.4 `bundle.py pack|unpack` (one script instead of two): design folder to and from `<design>.zip`, `.feima/bundle.json` integrity list, conflicts reported. Restore check with the local kit not run (the zip unpacks to an ordinary design folder)
- [x] 2.5 ~~`design_systems.py`~~ dropped: the skill reads `design-systems/index.md` (all 198, bundled marked, gallery links) directly, which saves one script copy
- [ ] 2.6 Parity tests: Python check findings and inlined HTML equal the Node versions on fixtures. Partly: both run the same `page_checks.js` (extracted from `render.mjs` by the build); `scripts/test/chatgpt-web-plugin.test.mjs` tests the Python side on a fixture

## 3. Skill

- [x] 3.1 `packages/content/serverless-chatgpt/skills/feima-design/SKILL.md`: setup (read, write, hash check), brief, build, preview link, check, export, zip at the end of each round, restore from an attached zip, honest limits
- [x] 3.2 Hash table of every script generated into SKILL.md at build time

## 4. Build and release

- [x] 4.1 `scripts/build-chatgpt-serverless-plugin.mjs` → `--out` folder (not kept in git); fails on any server or app declaration, a script over the per-file budget, a network call in a script, or the size limit from 1.2; `--check` in `npm run lint`
- [x] 4.2 `build-app-bundles.sh`, release and dev-build workflows: `feima-design-chatgpt-web-<version>.zip` (+ `.sha256`)

## 5. Docs

- [x] 5.1 `claude-and-chatgpt-web.md`: "ChatGPT on the web: upload Feima Design" steps; route table (web zip, desktop local, custom connector, listing) in that page and `chatgpt-desktop.md`
- [x] 5.2 README install section, ROADMAP area 7, CHANGELOG

## 6. Verification and follow-ups

- [ ] 6.1 Live run on ChatGPT web: poster brief → preview in side browser → check → PNG and PDF → zip → new chat restore → one change → export
- [ ] 6.2 Follow-up proposal: gallery "Download for ChatGPT" per design system and example
