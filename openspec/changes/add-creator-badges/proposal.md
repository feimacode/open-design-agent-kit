## Why

Creators get no money for a design in the gallery, so credit has to be worth something. Many of them live on GitHub, where people show badges on their profiles. GitHub gives its own badges and achievements and offers no way to add one, but a profile's README can show any picture with a link.

## What Changes

- **Four badges on a creator's page:** First design, 10 designs, Featured and Remixed (chosen by Iven on 28 December 2026).
- **Copy for GitHub** on each badge: one line for the README of a GitHub profile, with the badge's name and a link to the creator's page.
- Badges are worked out from the community folder at each build. No accounts, no server and nothing to apply for.

Not in this change: rankings, badges for shares or views (they need counts), and a badge service such as Holopin, which needs an application and an account for each creator.

## Capabilities

### New Capabilities

- `creator-badges`: what earns each badge, where it shows, and how it goes on a GitHub profile.

### Modified Capabilities

None.

## Impact

- `scripts/galleryBadges.ts` (new), `scripts/gallery/badges/` (new: eight SVG files), `scripts/build-gallery.ts`
- `creators/<slug>/profile.json` gets `badges`
- `.github/workflows/gallery.yml` also deploys after a change in `scripts/gallery/`, once the gallery is live
