## 1. Probe

- [ ] 1.1 In Claude Design, export one canvas as HTML ZIP; record the file names, the standalone and print pages, and how assets and fonts are laid out; add it as a fixture
- [ ] 1.2 In Claude chat, read one HTML and one React artifact with the Artifact tool; record what the saved files look like (single file, imports used); add both as fixtures

## 2. Core

- [x] 2.1 `import/claudeArtifact.ts`: HTML intake (title, `lang`, `data:` images to `assets/`, remote reference report)
- [x] 2.2 React wrapper: pinned import map (React 18, ReactDOM, `lucide-react`, `recharts`, `lodash`, `d3`, `three`), Babel standalone, Tailwind CDN, default-export mount; `import-partial` for unmapped modules; keep the original file
- [x] 2.3 ZIP unpack: path normalisation, 100 MB and 2,000-file limits, no symlinks, standalone page choice (fixture names, else the largest top-level HTML, reported), print version kept as a supporting file
- [x] 2.4 `flatten`: render in the existing browser, save the DOM without scripts, report the loss
- [x] 2.5 Register with `metadata.source`; re-import by URL or ZIP hash keeps comments and checks; `unchanged` / `changed`
- [x] 2.6 Unit tests: HTML with `data:` images, React with lucide, React with a shadcn import, ZIP with `../` entry, re-import unchanged, flatten removes scripts

## 3. Tool, gateway and hosts

- [x] 3.1 `import_feima_design_claude_artifact` in the MCP server, with annotations and title; design system extraction suggested in the reply
- [ ] 3.2 Hosted gateway: register the tool; check the egress allowlist covers jsDelivr, unpkg and the Tailwind CDN for rendering (tool registered and in the server instructions; the allowlist lives with the deployment, not in this repo, so the check is left for the next redeploy)
- [x] 3.3 VS Code: expose the ZIP and HTML routes

## 4. Skills and docs

- [x] 4.1 Overview skill and routing region: a claude.ai artifact link or a Claude Design export routes to the import, then to the task asked for; Claude-only text on reading with the Artifact tool; other hosts use the ZIP route
- [x] 4.2 Regenerate the plugin and CLI skills; content drift and routing tests
- [x] 4.3 Docs: import section (beside the Claude Design canvas section), tools reference, CHANGELOG, roadmap

## 5. Verification

- [ ] 5.1 Claude Code: import a React artifact, check it, export a PNG
- [ ] 5.2 ChatGPT with the hosted plugin: attach a Claude Design export ZIP, import it, run a phone check
