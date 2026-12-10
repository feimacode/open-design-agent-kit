## 1. Probe

- [x] 1.1 Hand-built Design canvas from a Canva poster's page structure (8 December 2026): one fixed artboard plus `canvas.json` published with `publish_files`
- [x] 1.2 Read the Slides type's instructions and format; decide what a kit slide maps to
- [ ] 1.3 Round trip on the probe canvas with `import_feima_design_canvas`; add the result to `TESTED_CANVAS_RELEASES` and fixtures (also closes task 1.1 of add-claude-design-import)

## 2. Writer

- [x] 2.1 Shared format module with the canvas import (`export/claudeDesignMark.ts`: export mark and content hash; tested releases still empty until 1.3)
- [x] 2.2 Artboard writer: fixed and fluid roots, inline styles, Google Fonts in `<helmet>`, `data-dc-script` with `$preview`, links between artboards
- [x] 2.3 `uploads.json` with placeholders; font substitutes
- [x] 2.4 Flattening of scripts, CDNs, iframes, canvas/WebGL and kit runtimes; `export-flattened` findings; plain-page recommendation for mainly interactive designs
- [x] 2.5 Slides writer, with the Design-canvas fallback per slide

## 3. Publish

- [x] 3.1 Provider `claude-design` in `publishProviders.ts`, offered only with an Artifact tool; steps for create, upload, publish; share records
- [x] 3.2 Republish: read, compare with the last published copy, ask before overwriting edited artboards
- [x] 3.3 Design system install on the canvas from the system's Claude Design build (as a publish step the agent follows with copy_file; not exercised live)
- [x] 3.4 Canvas note with kit design, origin and per-artboard hashes; import recognises them

## 4. Skills and docs

- [x] 4.1 Publish skill: offer "Open in Claude Design" first on Claude hosts for posters, social posts, screens and decks; Canva import reply offers it next
- [x] 4.2 Showcase guide Claude section, tools reference, CHANGELOG, ROADMAP

## 5. Verification

- [x] 5.1 Unit tests: poster, three-screen prototype, fluid page, flattened chart, deck
- [ ] 5.2 Live: Canva poster → kit → canvas from Claude Desktop; edit on the canvas; re-import; send to Canva from the canvas
