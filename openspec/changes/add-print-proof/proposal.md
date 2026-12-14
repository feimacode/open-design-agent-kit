Roadmap area: Design quality and steering (second: Import and export)

## Why

The kit's preflight already measures what matters for print (safe area, bleed and card size, type size, image resolution, QR codes), but it only speaks when something is exported, as a list of findings in the tool result. A person sending a poster or menu to a printer never sees where the problems are on the page, can't tell which ones the agent fixed, and has no proof to print at home before paying for a run.

Canva's print flow does three things the kit doesn't ([Proof designs for print](https://www.canva.com/help/proof-designs-print/)): problems are flagged per page with fixes you can turn on or off or apply all at once; a PDF proof can be printed at 100% to check type size and image quality; and for multi-page and double-sided products you choose and preview which page is the front and back. The Canva survey (8 December 2026) ranked this third.

## What Changes

- **Proof step for print designs.** `proof_feima_design_print` runs preflight for every page and side of a print design (posters, flyers, cards, menus, photo books) and returns findings grouped by page, each with a location, a plain-language reason and a proposed fix the agent can apply (move inside the safe area, extend the background into the bleed, swap or upscale an image, raise a type size).
- **Proof view in the previews.** Findings show as marks on the page, using the `print-guides` overlay from add-design-views: a numbered pin per finding, guides on. Each finding has Fix and Ignore. Fix sends the fix to the agent as a comment; Ignore records the decision so the same finding doesn't come back.
- **More print checks.** Hairlines under 0.25 pt, text in rich four-colour black at small sizes, transparent areas on products that print the background (shirts, stickers), proofreading of names, dates, emails, phone numbers, URLs and handles against the brief and design system (flagged for a human to confirm, never auto-changed), and front/back order for double-sided pieces.
- **Proof PDF.** A proof export: every page at 100% scale on a standard sheet (A4 or Letter by locale), with crop marks, a "Proof, not for print" watermark outside the trim, a page/side label and a findings list on the last page. Large formats are tiled or scaled, and the label says which.
- **Ready-to-print state.** When the person accepts the proof, the design's manifest records `metadata.proof` with the revision, so the print export can say "proof approved for this version" or "changed since the proof". This is the print case of the revision-pinned approval already on the roadmap (area 4 Next).

Not in this change: ordering prints, colour-managed soft proofing (ICC profiles), automatic spelling correction.

## Capabilities

### New Capabilities
- `print-proof`: the proof step, proof view, extra print checks, proof PDF and approval state.

### Modified Capabilities
- `export-preflight`: preflight adds the new print checks.

## Impact

- **packages/core**: `poster/preflight.ts` and `poster/pageScripts.ts` (new checks), new `poster/proof.ts` (grouping, fixes, decisions), `poster/printPdf.ts` (proof layout), manifest `metadata.proof`.
- **packages/mcp-server**, **mcp-gateway**, **vscode**: `proof_feima_design_print`; proof view.
- **packages/content**: poster, menu and photo book skills call the proof step before print exports.
- **docs**: print guide, tools reference, CHANGELOG.
- Depends on add-design-views for the guides overlay; the tool and PDF work without it.
