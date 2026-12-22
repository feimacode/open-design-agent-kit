Roadmap area: Import and export (second: Design quality and steering)

## Why

A rebuilt design is not the source file. Every import route (Canva, PDF, PowerPoint, SVG, picture) already renders the rebuild and compares it with the original (`importFidelity.ts`), but the result is one line of text: "Page 1: 94% matches, differs most at headline (18% of it differs)". Nobody can see the differences, and nobody decides which of them are acceptable.

For social posts and one-pagers, close enough wins. For brand identity and print, the small drifts are what a client notices: letter-spacing, alignment, a font that is almost the right font. A designer said it plainly in a Reddit reply to our Canva import post (22 December 2026): *"What would make me trust it: a diff view showing what changed versus the original, so I decide what's acceptable instead of discovering it later."*

### What the kit already has (checked 23 December 2026, on dev)

| Existing piece | What it gives | Reuse here |
|---|---|---|
| `importFidelity.ts` (`comparePageImages`, `checkImportFidelity`) | A grid comparison of each page's render with its reference picture; the element boxes with the most differing cells; `import-fidelity` findings | The pixel side of the diff and the heatmap cells |
| `layoutModel.ts` / `layoutWriter.ts`, Canva rebuild | The source values of every element as read (box, font asked for, stand-in chosen, size, letter-spacing, line height, alignment, colour) before they become HTML | The source side of the measured list; today they are thrown away after writing |
| Reference pictures | `assets/page-N.png` (Canva export, PDF render, the picture itself) | The "Original" layer |
| Print proof (`proof_feima_design_print`) | Numbered marks, Fix (comment to the agent) and Ignore by fingerprint, `metadata.proof` | The decision model and its storage pattern |
| Design views (`add-design-views`) | One layer registry of frames, overlays and scenes in every preview | The Original overlay registers there |
| `write_feima_design_file` | Accepts `.woff` and `.woff2` | Real font files; needs `.ttf` and `.otf` |

What is missing: a way to see the differences, a measured list of what changed per element, a decision per difference, a stricter bar for print and brand work, and a record of what was signed off.

## What Changes

- **Source values kept.** Every import writes `import-source.json` beside the design: per element id, the source box and the text style as read (font asked for, stand-in used, size, letter-spacing, line height, alignment, colour), and per page the reference picture. Picture imports record measured values and mark them as estimates.
- **New tool `review_feima_design_import`.** Renders the design, measures each element in the browser (box, computed font, size, letter-spacing, line height, alignment, colour), compares with the source values and the reference picture, and returns the differences: element, property, original value, rebuilt value, size of the drift, and a fingerprint. It writes per page a side-by-side picture (original, rebuild, heatmap with numbered marks) to `.checks/`, so hosts without a preview can show it. It takes `profile` and `decisions` and never accepts anything on its own.
- **The Original overlay.** A new overlay in the design views registry for any design with an import origin and a reference picture: side by side, onion skin with an opacity slider, swipe, and a heatmap with outlines and numbered marks on the elements that drifted. A differences panel lists the same items as the tool.
- **A decision for each difference.** Accept (keep the rebuilt value), Snap (set the element to the source value, for position, size, letter-spacing, line height, alignment and colour), Fix (send it to the agent as a comment, like proof Fix), and for font stand-ins Use the real font (the person supplies the font file; the kit adds it with `@font-face`, removes the stand-in and reviews again). Decisions are kept by fingerprint, so a difference stays decided while the element is unchanged and comes back if it changes.
- **Strictness profiles.** `loose` (default for social, one-pagers, slides) and `strict` (default for print kinds and designs marked as brand work; anyone can pick it). Each sets thresholds for offset, size, letter-spacing, line height and colour difference, and whether a font stand-in counts as a difference. In `strict`, a print export (print presets, proof PDF, shop hand-off) waits until every difference is snapped, fixed or accepted, and says what is open.
- **A record.** `metadata.importReview` holds the profile, when it was reviewed and every difference with its decision. Export hand-offs and the design's history list accepted differences, so a client or teammate sees what was signed off.
- **Honest replies.** Every import reply calls the result a reconstruction, lists the font stand-ins up front, and points to the review. A picture import under `strict` says that values are estimates and that the source file is the better start.
- **Skills and docs.** The import skills run the review after every import and show the side-by-side picture and the list; the agent asks the person about each open difference in `strict` and does not accept on their behalf. Guide section "Review an import against the original" and the tools reference.

Not in this change: diffs between two kit designs (that is `compare_feima_design_before_after`), font matching from pixels beyond today's stand-in table, editing the source file, extracting embedded fonts from PDFs.

## Capabilities

### New Capabilities

- `import-diff-review`: kept source values, the review tool, the Original overlay, decisions, profiles, the record.

### Modified Capabilities

None. Print export gating is stated in the new capability so `export-preflight` stays unchanged.

## Impact

- `packages/core/src/import/` (writer records source values; new `importReview.ts`), `importFidelity.ts` (heatmap cells reused), preview overlay and panel (browser preview, MCP App, VS Code), export (strict gate), mcp-server tool registration (local, gateway, VS Code), `write_feima_design_file` (`.ttf`, `.otf`).
- Skills: main skill import section, design-system-from-url (Canva route), poster (print exports).
- Docs: `docs/guides/import-a-design-file.md`, `docs/reference/tools.md`, `docs/ROADMAP.md`.
