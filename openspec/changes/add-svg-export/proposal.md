Roadmap area: Import and export

## Why

A logo, icon, chart, diagram or QR code made in the kit can leave it only as a PNG, JPEG or PDF. Designers need these as `.svg`: to drop into Figma, Illustrator or Canva as editable layers, to insert into PowerPoint or Word and "Convert to Shape", to put on a website at any size, or to hand to a print shop. The kit already draws most of them as SVG inside its HTML pages, and two kinds (`svg`, `diagram`) even list `svg` as an export, but `export_feima_design_artifact` answers that `svg` is for boards only. This change makes SVG a real export.

From the SVG survey (9 December 2026), recommendation 1.

### What the kit already has (checked 10 December 2026, on dev)

| Existing piece | What it does | Reuse here |
|---|---|---|
| Kit-drawn charts (`export/charts/index.ts`) | Inline SVG drawn on the server, colours as `var(--chart-N, fallback)` | Exported as they are, with variables resolved |
| Diagram runtime (`generation/diagramRuntime.ts`) | Node boxes are HTML on a CSS grid; connectors are SVG | Needs a serializer that writes boxes and labels as SVG |
| QR codes (`poster/qr.ts`, `create_feima_design_qr_code`) | Already `assets/<name>.svg` | Exported through the same cleaner |
| Board SVG (`board/outline.ts` `boardSvg`, `board/exports.ts`) | One board page as a standalone SVG | Stays the board route; shares the cleaner |
| SVG import cleaner (`import/svgLayout.ts`) | Strips scripts, `foreignObject`, outside references | Same rules for the delivery copy |
| Per-element export (`selector`) | One image per matching element | `format: "svg"` with a selector picks the parts |
| `EXPORTS_BY_KIND` | Lists `svg` for `svg` and `diagram` | Made true, and `svg` added for HTML kinds (parts only) |

## What Changes

- **`format: "svg"` on `export_feima_design_artifact`** for every HTML-based design. With a `selector` (or `part`, a `data-od-id`), each matching element is written as one `.svg`: an `<svg>` element as itself, an element whose only visible content is one `<svg>` as that SVG. Anything else (text in HTML boxes, photos) is refused with `svg-not-a-drawing` and a hint to export PNG or PDF. Whole HTML pages are not converted: text layout and CSS don't survive the trip, and `foreignObject` is not read by Figma, Office, Canva or cutting software.
- **Diagrams export whole.** A diagram is laid out in the browser, then written as one SVG: groups and nodes as `rect` with their fills and strokes, labels as `text`, connectors and arrowheads as they are drawn.
- **Kind `svg` exports its own file** (the delivery copy below), which makes the advertised export real now and is used by [add-logo-and-icon-designs](../add-logo-and-icon-designs/).
- **A delivery copy, never the raw markup.** Rendered in the kit's browser, then: computed colours, strokes and opacities written as presentation attributes (`var()` and `currentColor` resolved unless the profile keeps them); a `viewBox`, `width` and `height`; a `<title>` from the element's accessible name or the design title; ids made unique per file; scripts, event handlers, `foreignObject`, outside references and unused `<defs>` removed; numbers rounded to 2 decimals.
- **Target profiles** (`svgProfile`): `web` (default: keeps `currentColor` on single-colour marks, live text with a font stack), `office` (presentation attributes only, no `<style>`, live text), `figma` (live text, groups named from `data-od-id` and `aria-label`), `canva` (SVG 1.1, outlined text, presentation attributes, gradients reported, refused over 3 MB), `print` (outlined text, literal colours). The profile is recorded in the export bookkeeping.
- **Outlined text.** Profiles that need it turn `<text>` into paths with `opentype.js` (MIT) from the font files the design loads. A font the kit can't read (a system font, a blocked download) keeps live text and is reported as `svg-text-live`.
- **Size.** The copy is optimized with `svgo` (MIT) with a fixed, conservative preset (no shape merging that changes ids or groups the profile keeps).
- **Agent guidance.** The main skill and the export reference say when to offer SVG (marks, icons, charts and diagrams going to Figma, Office, Canva, a website or a printer) and when not (posts, slides, pages and email stay PNG, PDF or HTML).

Not in this change: whole-page HTML to SVG, native PowerPoint shapes from SVG and vector Figma push (survey item 4), cut-file profiles (item 5), animated SVG and Lottie (item 6), DXF.

## Capabilities

### New Capabilities
- `svg-export`: exporting drawings in a design, diagrams and SVG designs as clean `.svg` files for a named target.

### Modified Capabilities
- `artifact-export`: HTML kinds list `svg` (parts only); the `svg` and `diagram` exports work instead of being refused.

## Impact

- Core: `export/svgExport.ts` (pick, render, clean, profile), `export/diagramSvg.ts`, a shared cleaner moved out of `import/svgLayout.ts`; `exportFormats.ts`; `exportArtifact.ts` routing.
- Dependencies: `svgo` (MIT), `opentype.js` (MIT).
- MCP server (`tools.ts` stops refusing `svg` outside boards), gateway, CLI, VS Code export menu.
- Skills: main skill export section, poster and dashboard lines on chart and logo files; tools reference, CHANGELOG, ROADMAP.
