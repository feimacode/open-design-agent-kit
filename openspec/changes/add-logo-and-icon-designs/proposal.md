Roadmap area: Design systems (with Professional workflows)

## Why

Logos and icons are the one common design job HTML can't serve: the deliverable is the vector file itself, in several versions, and it has to work at 16 px and on a billboard. Today every kit design is an `.html` page, no skill makes a logo or an icon set, and design systems carry no icons. The kit tells agents to draw inline SVG icons instead of emoji, but gives them no set, grid or stroke rule, so each design hand-draws its own and they drift.

From the SVG survey (9 December 2026), recommendation 2. Iven asked on 10 December to propose from the survey's recommendations; this change takes the survey's open question (new design kind or exports only) as a new kind, because the preview, checks and library then work on the real `.svg` file.

### What the kit already has (checked 10 December 2026, on dev)

| Existing piece | What it does | Reuse here |
|---|---|---|
| Kind `svg` in `KIND_TO_RENDERER`, `EXPORTS_BY_KIND`, check and motion renderer lists | Listed, but no tool writes an `.svg` entry | Becomes a real kind |
| Brand capture (`brandKitCapture.ts`, `siteExtraction.ts`) | Keeps a site's SVG logo and a dark-background logo; the extraction prompt names the icon set seen ("Lucide, outline, 1.5 stroke") | Fills a design system's logo files and icon settings |
| Design system export (`designSystemExport.ts`) | Copies a brand's own `assets/` (logo, icons) to `project/assets/` | Carries the new `icons/` folder |
| Taste rule `emoji` and the anti-slop craft | "Use inline SVG icons", 1.6 to 1.8 px monoline with `currentColor` | Replaced by a real icon source |
| SVG export ([add-svg-export](../add-svg-export/)) | Clean `.svg` per target | Writes every logo and icon file |
| QR, favicon-size PNG export | PNG at any size | Favicon and app icon PNGs |

## What Changes

- **SVG designs.** `register_feima_design_artifact` accepts an `.svg` entry with kind `svg`. The preview, MCP App and VS Code show it on a stage page at its own size, on light and dark grounds, and at 16, 32 and 128 px beside it. Comments, versions, the library, checks and exports work on it as on HTML designs. The file is cleaned on registration (the import's rules).
- **Logo skill (`feima-design-logo`).** From a brief (name, what the business does, words for the feel, colours or a design system) the agent explores two to four directions as SVG designs side by side (through `feima-design-explore`), then builds the chosen one as a logo pack: primary lockup, stacked or horizontal alternate, symbol only, one-colour and reversed versions, a favicon SVG and PNG at 16, 32, 180 and 512 px, and a one-page usage sheet (HTML) with clear space, minimum size and the colours. Marks are built from primitives on a grid, not long freehand paths. The wordmark uses an open-licence font and is outlined on export.
- **No look-alikes.** The skill won't recreate another company's logo or mark, says so, and offers an original direction instead. The reply says that a logo should be checked for trademark conflicts before use; the kit doesn't search registers.
- **Icon sets (`feima-design-icons` and a tool).** Two ways in:
  - **Stock set:** the kit bundles Lucide (ISC licence) and a new tool `get_feima_design_icons` returns icons by name or search words as inline SVG drawn in the active design system's icon settings (stroke width, size, linecap, corner). Every skill uses it instead of hand-drawing, and the `emoji` taste rule's fix points to it.
  - **Custom set:** the icon skill draws a set on a 24-unit grid with keyline shapes (square, circle, portrait and landscape rectangles), one stroke width, one corner radius and one cap style, names each icon, and writes individual files, a sprite and a specimen sheet. Sets the brand already has can be imported as SVG files.
- **Icons in design systems.** A design system gains `icons/` (its own set or none) and an `Icons` section in `DESIGN.md` with tokens `--icon-set` (`lucide` or `custom`), `--icon-stroke`, `--icon-size`, `--icon-radius`, `--icon-cap`. Site extraction fills them from the icon set it detects and the stroke it measures. `get_feima_design_icons` reads the active system's icons first and falls back to Lucide drawn in its settings.
- **Logo files in design systems.** A design system made from a brand keeps its logo files (`logo.svg`, `logo-on-dark.svg`, `mark.svg`) from capture or from the logo skill, and designs place them by reference instead of pasting markup.

Not in this change: animated logos (survey item 6), cut and sticker files (item 5), trademark searches, icon fonts.

## Capabilities

### New Capabilities
- `svg-designs`: SVG files as designs, previewed, checked, versioned and exported like HTML designs.
- `logo-designs`: logo directions and logo packs.
- `icon-sets`: the stock icon tool, custom icon sets and icon settings in design systems.

### Modified Capabilities
None. Design system files gain an optional `icons/` folder and `Icons` section that older systems simply lack.

## Impact

- Core: registration and readers accept `.svg` entries; preview stage for SVG (`preview/svgStage.ts`); `icons/` reading and `get_feima_design_icons` (`generation/icons.ts`); site extraction icon settings; design system export.
- Dependency: `lucide-static` (ISC), icon files bundled with the content package.
- MCP server, gateway (tool list), VS Code; content: two new skills (`feima-design-logo`, `feima-design-icons`), routing lines in the main and new-design skills, taste rule fix text, craft note on icon use.
- Docs: guide sections, tools reference, CHANGELOG, ROADMAP. Depends on [add-svg-export](../add-svg-export/) for file output.
