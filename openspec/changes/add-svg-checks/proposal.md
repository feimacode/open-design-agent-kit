Roadmap area: Design quality and steering

## Why

An SVG can look right in a browser and still fail where it goes: a 4 MB logo Canva refuses, a cut file Cricut won't read because it has a gradient or live text, an icon that turns to mush at 16 px, a mark with a stray script or a linked font. Today the kit's checks read SVG only inside HTML pages (hairline strokes in print, `role="img"` without a name, chart colours). Nothing checks an SVG file as a file. With SVG export ([add-svg-export](../add-svg-export/)) and SVG designs ([add-logo-and-icon-designs](../add-logo-and-icon-designs/)), the kit needs checks that know what an SVG file should be.

From the SVG survey (9 December 2026), recommendation 3.

### What the kit already has (checked 10 December 2026, on dev)

| Existing piece | What it does | Reuse here |
|---|---|---|
| `check_feima_design_artifact` and its finding codes | Screen, structure, taste, print, chart checks on rendered pages | SVG designs and exports get a new `svg-*` group |
| Print hairline check (`poster/printChecks.ts`) | SVG stroke widths under 0.25 pt | Same measure at small sizes |
| `svg-img-alt` (`structuralChecks.ts`) | Named SVG images | Extended to files (`<title>`) |
| SVG import cleaner | Finds scripts, `foreignObject`, outside references | Same list, reported instead of removed |
| Export preflight findings | Findings returned with an export | SVG export returns its findings the same way |
| Quality rule catalogue (`qualityRules.ts`) | Rule ids, principles, severity, fix | New rules join it |

## What Changes

- **File checks** (every SVG design, and every SVG export as preflight): `svg-unsafe` (scripts, event handlers, `foreignObject`, outside references; error), `svg-no-viewbox` (error), `svg-no-title` (warning), `svg-raster-embedded` (embedded pictures in a design meant to be vector; warning), `svg-size` (over 200 KB for `web`, over 3 MiB for `canva`; warning or error by profile), `svg-nodes` (over 5,000 elements; warning), `svg-precision` (coordinates with more than 3 decimals; info, fixed on export).
- **Small-size legibility** for logos, marks and icons: the SVG is rendered at 16 and 32 px and at 256 px scaled down, and compared. `svg-small-detail` when strokes or gaps fall under 1 px at 16 px, or the two renders differ by more than a set amount (details merging). The preview's 16 px copy and the check share the render.
- **Target profile checks**, from the profile in [add-svg-export](../add-svg-export/): `svg-profile-text` (live text where the profile wants outlines), `svg-profile-paint` (gradients, patterns, masks, filters or clip paths where the target drops them: Canva, cut files later), `svg-profile-style` (a `<style>` element for `office`).
- **Logo checks:** the one-colour version uses one colour (`logo-one-colour`); the reversed version keeps 4.5:1 contrast on its ground (`logo-reversed-contrast`); the mark is square within 10% (`logo-mark-shape`), so it fits a favicon and an app icon.
- **Icon set checks:** every icon uses the set's stroke width and cap (`icon-stroke-mismatch`); coordinates sit on the half-unit grid (`icon-off-grid`); each icon's ink area is within the keyline range of the set, so none looks bigger than its siblings (`icon-optical-size`).
- **Rules and fixes.** Every code joins the quality rule catalogue with its principle, severity and fix; the critic rubric for SVG designs reads the 16 px render.

## Capabilities

### New Capabilities
- `svg-checks`: checks for SVG files, small-size legibility, target profiles, logo packs and icon sets.

### Modified Capabilities
None. HTML checks are unchanged; SVG designs and exports gain their own group.

## Impact

- Core: `export/svgChecks.ts` (file, profile, logo, icon checks), small-size render in the shared SVG stage; `qualityRules.ts` entries; export preflight for SVG.
- MCP server and CLI check output; critic rubric line for SVG designs.
- Docs: checks reference, CHANGELOG, ROADMAP. Depends on [add-svg-export](../add-svg-export/) for profiles and [add-logo-and-icon-designs](../add-logo-and-icon-designs/) for SVG designs, logo packs and icon sets; file checks also run on board SVG exports.
