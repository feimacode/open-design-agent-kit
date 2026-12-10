## 1. Pipeline

- [ ] 1.1 Move the SVG cleaner out of `import/svgLayout.ts` into a shared module used by import, board and export
- [ ] 1.2 `export/svgExport.ts`: pick drawings by selector or part, the `svg-not-a-drawing` test on the rendered page, computed paint to attributes, `var()` and `currentColor` resolution, `viewBox`, `<title>`, unique ids
- [ ] 1.3 `svgo` with a pinned preset; `opentype.js` text outlining from the design's font files, `svg-text-live` fallback
- [ ] 1.4 Profiles `web`, `office`, `figma`, `canva`, `print` as data, recorded in export bookkeeping

## 2. Kinds

- [ ] 2.1 `diagramSvg`: nodes, groups, labels per line, connectors and arrowheads after layout
- [ ] 2.2 Kind `svg` exports the delivery copy of its entry file
- [ ] 2.3 `EXPORTS_BY_KIND` and the manifest validator; `tools.ts` routes `svg` to boards only for boards

## 3. Hosts and guidance

- [ ] 3.1 MCP, gateway, CLI and VS Code export menu take `format: "svg"`, `part` and `svgProfile`
- [ ] 3.2 Main skill export section, dashboard and poster lines, tools reference, CHANGELOG, ROADMAP

## 4. Verification

- [ ] 4.1 Unit tests: chart, QR, diagram, logo `div`, refused heading, each profile, unreadable font
- [ ] 4.2 Round trips: exported files open in the kit's SVG import with the same picture (fidelity at least 98%)
- [ ] 4.3 Live: a chart into PowerPoint (Convert to Shape), a logo into Figma and Canva
