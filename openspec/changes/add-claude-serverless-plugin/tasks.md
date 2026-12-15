## 1. Probes and limits

- [x] 1.1 Run `scripts/probe-claude-sandbox` in claude.ai (default network): runtimes, browser present, render test; artifact size and read-from-link in a new chat; skill upload limit. Record results in design.md (part A done 2026-12-15: Chrome present, render ok, fonts.gstatic blocked; part B done: 10 MB artifact published and read back from its link in a new chat, in parts; part C done: upload limit 30 MB uncompressed)
- [x] 1.2 Decide from 1.1: render on by default (decided from part A); restore route = artifact read from its link, attached HTML as fallback (decided from part B)
- [x] 1.3 Size budget: list every file the plugin would carry; confirm ≤512 files, each non-image file <256 KiB and the whole plugin <10 MB uncompressed (upload limit is 30 MB); pick the offline set (about 5 design systems, one example per surface)
- [x] 1.4 Catalogue connector: gateway `catalogue` profile exposing only the read-only content tools (no projects, no write or upload tools); add `get_feima_design_design_system_files` and `get_feima_design_example_files`; tests that every other tool is absent in the profile

## 2. Skill variant

- [ ] 2.1 (deferred: one dedicated skill for now, see design.md) `localPrompts.mjs` and curated entries: `serverless` variant, `serverless-only` regions, required `serverless` field; content check and tests
- [ ] 2.2 Mark every prompt and skill; write the serverless text for brief, render, export, publish and restore steps

## 3. Scripts

- [x] 3.1 `design-systems.mjs`: list, show, recommend from the bundled index
- [x] 3.2 `brief.mjs`: brief from request + design system + answers + craft notes (simpler than `prepare_feima_design_brief`; see design.md implementation notes)
- [x] 3.3 `render.mjs`: browser discovery, DevTools client over `WebSocket`, check (load errors, fonts that failed to load, overflow, contrast, tap targets, screenshots), PNG and PDF export; `no-browser` exit
- [x] 3.4 `pack.mjs` / `unpack.mjs`: `application/od-sync+json` bundle, restore budget (~300 KB, no exports or checks, oversized photos and fonts listed as `needs-attachment`), bundle reassembled from part reads, integrity report; round-trip test with the local `restore_feima_design_artifact`
- [x] 3.5 Unit tests for every script under Node 22 with no `node_modules`

## 4. Build and listing

- [x] 4.1 `scripts/build-serverless-plugin.mjs` → `packages/claude-plugin-serverless`; README listing everything the scripts run and read
- [x] 4.2 Size and readability check in CI (`npm run lint` runs `build-serverless-plugin.mjs --check`) (file count, 256 KiB, no minified files, no network calls in scripts)
- [ ] 4.3 `directory-plugin.yml` mirrors the serverless plugin; validate in the developer portal before switching

## 5. Docs and verification

- [x] 5.1 `docs/getting-started/claude-and-chatgpt-web.md`: serverless Claude, hosted ChatGPT, what each can do
- [x] 5.2 ROADMAP area 7 entry; CHANGELOG
- [ ] 5.3 Live run in claude.ai: poster brief → artifact → new chat restore → one refine round → export (or the no-browser path)
