## 1. Probe

- [x] 1.1 Run `scripts/probe-chatgpt-file-params` in ChatGPT web (custom MCP server from the Plugins page): zip from sandbox, file from sandbox, upload, generated image. Recorded in design.md (2026-12-15: all four arrived; links expire in 5 minutes; `/mnt/data` lifetime not measured)
- [x] 1.2 Decide from 1.1: zip route (inline text kept as fallback)

## 2. Tool

- [x] 2.1 `sync_feima_design_folder` schema with `openai/fileParams: ["bundle"]`, `files` list, `inline` files; listed for ChatGPT clients only
- [x] 2.2 Fetch the bundle inside the call (links expire in 5 minutes), only from `https://*.oaiusercontent.com` (tests stub that host); unpack with path guards and size caps; write into the project; record synced hashes
- [x] 2.3 Answer `need`, `changedHere` (text inline, exports as links, conflicts marked), `missingHere`
- [x] 2.4 Render tools: "not synced since" note
- [x] 2.5 Unit tests (core folderSync.test.ts) and a gateway test with a fake ChatGPT client and ChatGPT's file host served from memory
- [x] 2.6 Gateway egress: deploy/README says to allow `*.oaiusercontent.com` (the gateway has no egress filter today); no state kept in the MCP session (ChatGPT re-initializes before every call)

## 3. Skills

- [x] 3.1 ChatGPT hosted overview and task prompts: working folder in `/mnt/data/feima/<design>/`, edit by replacing text, sync before render, restore from `missingHere`, zip pack at end of round
- [x] 3.2 Hidden-tool and content checks updated for the new tool

## 4. Docs and verification

- [x] 4.1 `docs/getting-started/claude-and-chatgpt-web.md`, ROADMAP area 7, CHANGELOG
- [ ] 4.2 Live run in ChatGPT web: poster brief → edit in sandbox → sync → check → export → second round with one small edit
