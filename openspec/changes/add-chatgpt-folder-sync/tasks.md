## 1. Probe

- [x] 1.1 Run `scripts/probe-chatgpt-file-params` in ChatGPT web (custom MCP server from the Plugins page): zip from sandbox, file from sandbox, upload, generated image. Recorded in design.md (2026-12-15: all four arrived; links expire in 5 minutes; `/mnt/data` lifetime not measured)
- [x] 1.2 Decide from 1.1: zip route (inline text kept as fallback)

## 2. Tool

- [ ] 2.1 `sync_feima_design_folder` schema with `openai/fileParams: ["bundle"]`, `files` list, `inline` files; listed for ChatGPT clients only
- [ ] 2.2 Fetch the bundle inside the call (links expire in 5 minutes), only from `https://*.oaiusercontent.com` (test-only host override); unpack with path guards and size caps; write into the project; record synced hashes
- [ ] 2.3 Answer `need`, `changedHere` (text inline, exports as links, conflicts marked), `missingHere`
- [ ] 2.4 Render tools: "not synced since" note
- [ ] 2.5 Unit tests (remote.test.ts) and a gateway test with a fake ChatGPT client and a local download URL
- [ ] 2.6 Gateway egress (deploy config / feima-infra): allow `*.oaiusercontent.com`; no state kept in the MCP session (ChatGPT re-initializes before every call)

## 3. Skills

- [ ] 3.1 ChatGPT hosted overview and task prompts: working folder in `/mnt/data/feima/<design>/`, edit by replacing text, sync before render, restore from `missingHere`, zip pack at end of round
- [ ] 3.2 Hidden-tool and content checks updated for the new tool

## 4. Docs and verification

- [ ] 4.1 `docs/getting-started/claude-and-chatgpt-web.md`, ROADMAP area 7, CHANGELOG
- [ ] 4.2 Live run in ChatGPT web: poster brief → edit in sandbox → sync → check → export → second round with one small edit
