## 1. Remixes

- [x] 1.1 Reverse lineage index; "Remixes of this design" and family tree on design pages (`scripts/galleryReach.ts`)

## 2. Feeds

- [x] 2.1 Atom feeds per creator, per collection and for new designs; links in the page head and on pages
- [x] 2.2 Updated dates from git history

## 3. GitHub credit

- [x] 3.1 README strip between markers, refreshed by a pull request from the gallery workflow (`scripts/community-credit.ts --readme`, the `credit` job)
- [x] 3.2 Creators in release notes; all-contributors list
- [x] 3.3 Tests, guide, roadmap and CHANGELOG
- [ ] 3.4 Maintainer: "Allow GitHub Actions to create and approve pull requests" is on (Settings > Actions), as for the issue form

## Deviations from the proposal

- Updated dates come from the merges into `dev` that touched a design's folder, leaving out the one that added it, so a design moved in from elsewhere keeps its own date.
- The contributors table is drawn by our script in the all-contributors format, and `.all-contributorsrc` keeps anyone else listed there; the all-contributors bot or CLI can take over the file later.
- The release notes credit comes from the designs' `submitted` dates after the previous release tag, not from the day they were merged.
