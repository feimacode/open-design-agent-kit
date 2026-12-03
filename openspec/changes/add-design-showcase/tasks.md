## 1. Page

- [ ] 1.1 `export/showcase.ts`: inputs (entries, exploration, collection, redesign), copy designs to `designs/<slug>/`, live frames with desktop/phone switch and platform shells, build time and revisions, register as artifact
- [ ] 1.2 Moment hotspots and play runtime (same steps as the moment check), keyboard and screen-reader support, phone-width layout
- [ ] 1.3 Presets: `team-review` (check results, "changed since" against the previous showcase), `demo` (full screen, guided play), `client-pitch` (audit findings via the before/after pairing, white-label header, closing question, no badge)

## 2. Exports

- [ ] 2.1 Landscape PDF, one section per design with stills and moment key frames
- [ ] 2.2 Clips via add-interaction-moments; `email` cover note as text

## 3. Delivery

- [ ] 3.1 Default channel by profile in `publishArtifact.ts`, with the reason in the reply
- [ ] 3.2 Inlined variant for `claude-artifact` with the preflight budget; refuse with alternatives when over
- [ ] 3.3 Gateway viewer serves showcase folders under one view id; retention and render cap rules

## 4. Tool, skills and docs

- [ ] 4.1 `showcase_feima_design` in MCP, VS Code and the gateway
- [ ] 4.2 New `feima-design-showcase` skill; preview, publish, explore and redesign skills point to it
- [ ] 4.3 Guide `guides/showcase-your-designs.md`, tools reference, publish guide, CHANGELOG

## 5. Verification

- [ ] 5.1 Evals: one brief per preset
- [ ] 5.2 Live checks: Claude Desktop local and hosted, ChatGPT desktop and web, VS Code webview (open the page, play a moment, export the PDF, publish)
