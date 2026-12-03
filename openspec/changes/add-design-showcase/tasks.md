## 1. Page

- [x] 1.1 `export/showcase.ts`: inputs (entries, exploration, collection; a redesign is its collection or its entries), copy designs to `designs/<slug>/`, live frames with desktop/phone switch and platform shells, build time and revisions, register as artifact
- [x] 1.2 Moment hotspots and play runtime (same steps as the moment check), keyboard and screen-reader support, phone-width layout
- [x] 1.3 Presets: `team-review` (check results, "changed since" against the previous showcase), `demo` (full screen, guided play), `client-pitch` (audit findings via the before/after pairing, white-label header, closing question, no badge)

## 2. Exports

- [x] 2.1 Landscape PDF, one section per design with stills and moment key frames
- [x] 2.2 Clips via add-interaction-moments; `email` cover note as text

## 3. Delivery

- [x] 3.1 Default channel by profile in `publishArtifact.ts`, with the reason in the reply
- [x] 3.2 Inlined variant for `claude-artifact` with the preflight budget; refuse with alternatives when over
- [x] 3.3 Gateway viewer serves showcase folders under one view id; retention and render cap rules

## 4. Tool, skills and docs

- [x] 4.1 `showcase_feima_design` in MCP, VS Code and the gateway
- [x] 4.2 New `feima-design-showcase` skill; preview, publish, explore and redesign skills point to it
- [x] 4.3 Guide `guides/showcase-your-designs.md`, tools reference, publish guide, CHANGELOG

## 5. Verification

- [ ] 5.1 Evals: one brief per preset
- [ ] 5.2 Live checks: Claude Desktop local and hosted, ChatGPT desktop and web, VS Code webview (open the page, play a moment, export the PDF, publish)

## Notes from the implementation

- Platform shells: the phone view is a rounded 390 px frame on a dark stage; the kit's device shells are not drawn around frames.
- Hover in the page's play runtime dispatches pointer and mouse events; CSS `:hover` styles can't be triggered from script, so they show in clips and the check but not on the page.
- 3.3: the gateway viewer already copies a design's folder under one view id, so a showcase (the page plus `designs/` and `media/`) is served as one view with no change; covered by a gateway test. There is no separate render cap on the gateway: moment recording goes through the export queue and counts toward the project's export limit (`maxExports`).
- The inlined Claude artifact variant inlines each design's entry page; links to a design's other pages don't open there, and the publish reply says so.
