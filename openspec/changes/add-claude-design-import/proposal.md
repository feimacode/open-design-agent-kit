Roadmap area: Import and export (also Artifact management)

## Why

Many people now design in Claude Design, which lives in Claude as the Design artifact type. A canvas already has share links, comments, prototype links and a play mode for flows. It has no checks, no phone check, no recorded clips of interactions, no page that puts several concepts side by side, no PDF/PPTX pitch and no before/after. Those are what the kit adds (add-interaction-moments, add-design-showcase). The kit should bring canvases in rather than copy Claude Design's sharing.

From the Design type's instructions (read 2 December 2026): a canvas is `project/canvas.json` (boards, order, pages, notes, `is_interactive`) plus one `project/<name>.dc.html` per artboard. An artboard is HTML inside `<x-dc>`, with `{{hole}}` lookups filled by a `DCLogic` class, `<sc-if>`, `<sc-for>` and `<dc-import>` for children, drawn by the type's runtime (`support.js`); images and fonts are uploads at `/_blob/<id>`. The kit's server can't reach artifacts; Claude reads them with its own Artifact tool, which saves the files locally. Only the person's own canvases (or ones they can edit) come back as files; others come back as summaries.

Same pattern as add-artifact-sync: the agent carries files between the artifact and the kit.

## What Changes

- **New MCP tool `import_feima_design_canvas`.** The agent reads a canvas with its Artifact tool (`canvas.json`, each artboard's `.dc.html`, and each `/_blob/` upload it names, saved locally) and passes the folder and the canvas URL. The tool turns each artboard into a plain HTML design under `imports/<canvas>/`:
  - fills `{{holes}}` from the artboard's `data-props` defaults and a sandboxed run of its `renderVals()` (no network, 1 s limit), expands `<sc-if>`, `<sc-for>` and `<dc-import>`;
  - rewrites `/_blob/` URLs to the saved files;
  - keeps prototype links between artboards as relative links, so a flow stays clickable;
  - sizes each design from its `boards` entry (`w`, `h`, `expand: "fill"` → fluid page);
  - registers each as an artifact with `metadata.source = { kind: "claude-design", url, board }`.
  An artboard that can't be converted cleanly (unknown elements, script errors) is still imported, with `import-partial` findings naming what was lost.
- **Moments from the canvas.** `is_interactive` artboards and prototype links become suggested moments (add-interaction-moments): one per flow, from its first artboard along its links.
- **Back to the canvas.** After a showcase or export, the skill tells the agent to add a link card on the canvas through the Design type's own "make from this" flow, so viewers find the showcase from the canvas. The kit never edits the canvas's artboards.
- **Re-import.** Importing the same canvas again updates the same designs and reports which artboards changed (by content hash).
- **Skills.** Claude-only guidance (the `<!-- claude-only -->` blocks): when the person shares a canvas link and asks to check, showcase, pitch or export it, read it, import it, then continue with the showcase. Other hosts: the skill says canvases need a Claude host for the import step.

Not in this change: writing kit designs into a canvas (a separate change), Claude Design system tokens (already handled by add-claude-design-system-builds), canvases owned by others, capturing canvases through the browser.

## Capabilities

### New Capabilities
- `claude-design-import`: importing a Claude Design canvas's artboards as kit designs.

### Modified Capabilities
None.

## Impact

- `packages/core`: `import/claudeDesignCanvas.ts` (parse `canvas.json`, convert `.dc.html`, sandboxed `renderVals`, blob rewrite, link rewrite), registration with source metadata.
- `packages/mcp-server`: `import_feima_design_canvas`. VS Code: not exposed (no Artifact tool there). Hosted gateway: available; files arrive through `write_feima_design_file` within its 5 MB limit per file.
- Content: Claude-only skill blocks in the design, showcase and preview skills. Docs: new section in the import guide.
- Risk: the `.dc.html` format belongs to the Design type and can change. The converter reads the type's release from the canvas and reports `import-format-unknown` for a release it wasn't tested on, importing what it can.
- First task: a probe on one of Iven's canvases (conversion quality, uploads, what Share › Export offers) before building.
