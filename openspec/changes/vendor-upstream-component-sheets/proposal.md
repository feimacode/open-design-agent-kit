Roadmap area: Design systems

## Why

Upstream Open Design ships more per design system than we vendor. Our sync copies `DESIGN.md`, `manifest.json` and `tokens.css`. Upstream v0.24.1 also has, per system (checked 24 December 2026): `components.html` (152 systems, about 17 KB each), a hand-made page of the brand's reference components (hero, metrics, features, pricing, code, form) whose every value is a `var(--…)` from `tokens.css` and which follows the brand's own rules (Stripe: `ss01` on, weight 300 display, at most two uses of the purple per screen); `components.manifest.json` (its inventory: selectors, classes, tokens used); `USAGE.md` (151); `design-tokens.json`, `tailwind-v4.css`, `preview/` pages and 17 translated `DESIGN-<lang>.md` for 23 systems.

The component sheet is the useful one. The kit's own showcase draws the same generic page for every system; agents get no per-brand example of how this brand builds a card or a pricing table, which is where designs drift off brand. Because the sheet uses only token variables, our reviewed overrides apply to it automatically.

The rest add little: `USAGE.md` is mostly the same boilerplate for every system plus highlights already in `DESIGN.md`; `design-tokens.json` and `tailwind-v4.css` are derived from `tokens.css`, which the kit already converts (Claude Design builds, NativeWind); translations matter only once the kit localises its catalogue.

From the awesome-design-md comparison, 24 December 2026, recommendation 5.

## What Changes

- **Vendor `components.html` and `components.manifest.json`** for every upstream system that has them, into `assets/open-design/design-systems/<id>/`. Nothing else new is vendored.
- **Safe to show.** Sync rejects a sheet with scripts, event handlers or outside URLs other than font hosts already allowed for previews, and reports it.
- **In the preview.** The design system preview (VS Code, browser preview and the gallery) gets a **Components** tab that frames the sheet with the system's resolved `tokens.css` (overrides included). Systems without a sheet show the kit's showcase as today.
- **For the agent.** `get_feima_design_design_system_files` returns the sheet (with `include: ["components"]`, off by default to keep the payload small), and the brief points to it when the design has cards, pricing, forms, metrics or code blocks: "Match the brand's components in components.html; don't copy its copy."
- **Claude Design builds.** Where a sheet exists, the build's `components/<Comp>/preview.html` pages are cut from it per section instead of from the generic showcase.
- **Not shipped in the serverless plugins** (500 KiB limit); the hosted catalogue connector serves the sheet on request.

Not in this change: `USAGE.md`, `design-tokens.json`, `tailwind-v4.css`, upstream `preview/` pages, translated `DESIGN.md` files.

## Capabilities

### New Capabilities
- `upstream-component-sheets`: vendoring upstream's per-brand component sheet and using it in previews, the brief and Claude Design builds.

### Modified Capabilities
None.

## Impact

- `sync-open-design-content.mjs` copies two more files per system (about 4 MB in the content package: 2.6 MB sheets, 1.5 MB manifests); `check-content-sync`; design system preview, gallery, Claude Design builder; files tool `include`.
- The npm content package grows by about 4 MB unpacked. If that's too much, the manifests can be left out and only the sheets shipped (2.6 MB).
