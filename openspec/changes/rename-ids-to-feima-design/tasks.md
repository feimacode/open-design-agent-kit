## 1. Rename

- [x] 1.1 Server key `feima-design` in every plugin `.mcp.json`/`mcp.json`, the ChatGPT template and build script, `serverInfo.name`, evals and release test scripts
- [x] 1.2 Plugin name `feima-design` / `feima-design-hosted` in plugin manifests and both marketplace files; check scripts updated
- [x] 1.3 Skill names: prompt `name:` fields, overview skill folder `feima-design`, generators and sync checks; regenerate every skill tree, the content overlay and VS Code prompt files; rename the three hand-written VS Code prompts
- [x] 1.4 Launch configuration `feima-design-preview`

## 2. Migration

- [x] 2.1 Placeholder plugin `packages/claude-plugin-moved` (version 0.4.1) under the `open-design` and `open-design-hosted` marketplace entries
- [x] 2.2 `init`: replace its own `open-design` entry in `.mcp.json`, keep a hand-made one; replace `open-design-preview` in `.claude/launch.json`; report an `open-design` table in `.codex/config.toml`; unit tests
- [x] 2.3 `install chatgpt` / `uninstall chatgpt`: remove the old plugin folder and marketplace entry; unit test
- [x] 2.4 Recurring skill accepts "Run the Open Design job <path>"

## 3. Docs and release

- [x] 3.1 Troubleshooting "Switching from the open-design plugin"; commands and names across docs; CHANGELOG
- [ ] 3.2 Ask Anthropic whether a `name` change on the directory plugin is an update or a new submission
- [ ] 3.3 Release; submit awesome-copilot with the new name; update or resubmit the ChatGPT plugin
- [ ] 3.4 Remove the placeholder plugin and its two entries in the release after next
