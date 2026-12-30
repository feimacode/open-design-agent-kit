## 1. Source values

- [x] 1.1 Writer records `import-source.json` (element boxes, text style as read, stand-in, page reference) for Canva, PPTX, PDF and SVG routes
- [x] 1.2 Picture route records measured values marked as estimates

## 2. Review

- [x] 2.1 `importReview.ts`: render, measure computed values per element, compare with source values and the reference picture (reuse the fidelity cells), fingerprints
- [x] 2.2 Profiles `loose` and `strict` with thresholds; defaults by kind and brand flag
- [x] 2.3 Side-by-side picture per page (original, rebuild, heatmap, numbered marks) in `.checks/`
- [x] 2.4 `review_feima_design_import` in MCP, gateway and VS Code; decisions argument; hosted download links

## 3. Decisions and record

- [x] 3.1 Accept, Snap (position, size, letter-spacing, line height, alignment, colour), Fix as comment
- [x] 3.2 Use the real font: `.ttf` and `.otf` in `write_feima_design_file`, `@font-face`, stand-in removed, review again
- [x] 3.3 `metadata.importReview`, reopen on element change, history and hand-off listing
- [x] 3.4 Strict gate on print presets, proof PDF and shop hand-off

## 4. Preview

- [x] 4.1 Original overlay in the design views registry: side by side, onion skin, swipe, heatmap
- [x] 4.2 Differences panel with numbered marks and the four actions (browser preview, MCP App, VS Code) (the panel lives in the shared view, so all three show it; each action copies a decision line to paste in the chat and fires `od-import-decision` for hosts)

## 5. Skills and docs

- [x] 5.1 Import replies: reconstruction wording, stand-ins first, review offer; skills run the review and never accept for the person
- [x] 5.2 Guide section "Review an import against the original", tools reference, roadmap

## 6. Checks

- [x] 6.1 Tests: fixtures with known drifts (letter-spacing, alignment, stand-in, offset, colour) found with the right values; decisions kept and reopened; strict gate
- [ ] 6.2 Live run on a real Canva poster and a real PDF flyer in the preview
