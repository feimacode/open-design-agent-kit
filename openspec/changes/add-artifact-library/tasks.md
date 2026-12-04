## 1. Library core

- [ ] 1.1 `core/library/marker.ts`: read and write `feima-library.json`; walk up to the first marker; refuse nesting
- [ ] 1.2 Layout from the marker; `mcp-server/src/layout.ts` and `env.ts` read it, keeping today's detection only for folders with no marker
- [ ] 1.3 Manifest `id` (ULID) on first register; kept on re-register; manifest reference updated
- [ ] 1.4 State under `.feima/`; library default design system; folder config as the folder layer
- [ ] 1.5 Settings layers reader (user, library, folder; managed reserved) with tests

## 2. Per-user store and index

- [ ] 2.1 `~/.config/open-design/libraries.json` (list, default), `seen.json`, cached index per library; stale entries reported
- [ ] 2.2 `.feima/index.json` builder from manifests and records; rebuild when missing or older than any manifest
- [ ] 2.3 Collection and exploration scans and the preview's `/api/artifacts` read the index

## 3. Rules and default layout

- [ ] 3.1 Register findings: `library-outside-path`, `library-name-portable`, refusal in reserved folders
- [ ] 3.2 Default placement `<product>/<group>/<design>/` and `unsorted/<design>/`

## 4. Tools, hosts and docs

- [ ] 4.1 `list_feima_design_libraries` and `find_feima_design_designs` in the MCP server and gateway (gateway: its project folder only)
- [ ] 4.2 VS Code and CLI find the library by marker
- [ ] 4.3 Docs: Libraries guide, manifest reference, settings reference, tools reference, CHANGELOG
- [ ] 4.4 Unit tests: classic and visible folders become libraries in place; nested refusal; renamed folder keeps id; index rebuild; find across two libraries
