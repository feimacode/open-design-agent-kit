Roadmap area: Community and growth

## Why

A creator needs one page to point people to: who they are, everything they've made, and a picture worth posting. Portfolio sites and app stores for templates all have one, and it is what turns a contribution into something useful to the contributor. Without it, community designs are scattered cards with a name on them.

It needs no accounts and no database. Creators already have a GitHub account, and its public profile has a photo, a name, a short bio and a website. The site build can read those and join them to the designs in `community/`.

This is phase 1 of the user-generated designs plan, with `add-community-designs` and `add-remix-credit`.

## What Changes

- **A page for each creator** at `creators/<name>/`: photo, name, bio and website from their public GitHub profile, their own links, and all their designs.
- **Their own arrangement.** A creator can pin up to six designs and group designs into named collections, each with its own address to share.
- **Their own links.** Portfolio, shop, social accounts and "available for work", so attention can lead to income elsewhere.
- **Pictures to share.** For each profile, collection and design: a link preview, a portrait post and a story, made at build time.
- **Links both ways.** Design cards and pages link to the creator. A creators page lists everyone.
- **Control.** A creator can replace or hide any detail taken from GitHub, or have the page removed. The creators guide says before submission that a public page will be made.

Changes to a GitHub profile appear at the next site build.

Not in this change: counts and badges (phases 2 and 3), following, messages, sign-in, and profiles for people who haven't contributed.

## Capabilities

### New Capabilities
- `creator-profiles`: the creator record, profile and collection pages, share pictures, and hiding or removing details.

### Modified Capabilities
None.

## Impact

- **Needs** `add-community-designs` (records and designs) and `open-public-gallery` (site and previews).
- `community/creators/*.json` gains optional fields; `scripts/check-community.ts` checks them.
- `scripts/build-gallery.ts`, `gallery/`; `.github/workflows/gallery.yml` gets a weekly run to refresh profile details.
- `docs/guides/create-for-the-gallery.md`, `docs/guides/community-designs.md`.
