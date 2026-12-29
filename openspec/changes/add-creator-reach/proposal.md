## Why

Creators want to see their work travel and want people to follow them. Today a design page shows only what it was remixed from, nobody can follow a creator, and the kit's own GitHub repository says nothing about the people who made its gallery. Iven noted that GitHub users value GitHub credit (26 December 2026).

## What Changes

- **Remixes of this design:** each design page shows the published designs that came from it, and a small family tree from the lineage already in the repository.
- **Feeds:** an Atom feed per creator, per collection and for everything new in the gallery, linked from each page, plus an "Updated" date when a creator changes a design.
- **Credit back on GitHub:** at each gallery build, a "Made by the community" strip in the README with the newest creators' avatars, creators named in the release notes, and community creators added to the all-contributors list with a `design` contribution.

## Capabilities

### New Capabilities

- `creator-reach`: remixes of a design, feeds, and credit on GitHub.

### Modified Capabilities

None.

## Impact

- `scripts/build-gallery.ts`: reverse lineage index, family tree, Atom feeds, Updated dates from git history
- `README.md`: generated strip between markers, updated by a pull request from the gallery workflow
- `scripts/release*`: creators since the last release in release notes
- `.all-contributorsrc` (new) and its table in CONTRIBUTING.md
- No server: built from the repository
