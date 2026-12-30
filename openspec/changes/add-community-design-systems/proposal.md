## Why

Every design system in the kit comes from upstream or from us. Designers who made their own style with the from-URL skill, or by hand, can't share it, and their designs can't say which system they use.

## What Changes

- **A `community/design-systems/<name>/` folder** for a creator's DESIGN.md and tokens.css, with the same credit, levels and checks as community designs.
- **Shared under CC BY 4.0,** like community designs (answers the doc's open question).
- **Checks:** DESIGN.md and tokens agree, readable colour pairs pass, no brand names or logos of real companies, fonts free to share.
- **In the gallery:** on the design systems tab with the community badge, on the creator's page, and linked from designs that use it (`"designSystem"` in `design.json`).
- **In the kit:** the share tool can share a design system; listing and using one works by id in every app, like community designs.

## Capabilities

### New Capabilities

- `community-design-systems`: folder, checks, credit and use.

### Modified Capabilities

None.

## Impact

- `community/design-systems/` (new), `scripts/check-community.ts`, `scripts/build-gallery.ts`
- `packages/core`: fetch a community design system by id, as for designs
- Share tool: design systems as well as designs
- No server
