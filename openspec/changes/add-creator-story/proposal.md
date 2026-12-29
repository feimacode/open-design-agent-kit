## Why

Designers are hired for how they think, not only for finished pieces. The kit's library already records the brief, the directions explored, the versions and the critic's verdicts, but none of it reaches the gallery. A creator's gallery page also shows only community designs, so it can't be their one designer profile.

## What Changes

- **How it was made:** the share tool offers to attach a short making-of built only from the library's records: the brief, the directions explored (as pictures), the version picked and the critic's verdicts. It shows as a tab on the design page, and the same block serves the portfolio's "How I worked".
- **Portfolio on the creator page:** a creator can add projects from their portfolio, public privacy level only, to their gallery page beside their community designs, through a pull request like designs.

## Capabilities

### New Capabilities

- `creator-story`: making-of on designs and portfolio projects on creator pages.

### Modified Capabilities

None.

## Impact

- Share tool: collect the making-of from the library (`get_feima_design_history`, explorations, critique records)
- `community/designs/*/making-of/` (optional) and `community/portfolios/<creator id>/` (new)
- `scripts/build-gallery.ts`: How it was made tab, Portfolio section on creator pages
- Portfolio tools: export a public project for the gallery
- No server
