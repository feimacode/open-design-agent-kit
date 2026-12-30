## 1. Page

- [x] 1.1 Read open and closed issues with the label at build into `wanted.json` (`scripts/galleryWanted.ts`)
- [x] 1.2 `answers` in `design.json`, checked to be a labelled issue (the community check and the issue form ask GitHub)
- [x] 1.3 Wanted page, brief cards with takes, "Made for the brief" on design pages, link in the gallery's menu

## 2. Tools and docs

- [x] 2.1 Share tool and issue form ask which brief; a ready prompt per brief
- [x] 2.2 Tests, guide, roadmap and CHANGELOG

## Deviations from the proposal

- When the issues can't be read, the build uses the `wanted.json` of the site it replaces (fetched from the live gallery), not a cache kept in the repository; with neither, the page says the briefs are missing and links to them on GitHub.
- The page is rebuilt when the gallery is (each deploy and the weekly run), not when an issue changes: workflows started by issue events run from `main`, which is behind `dev` for now. A brief closed today moves to Past briefs at the next build.
- When GitHub can't be asked during the community check, the check says so for the reviewer instead of failing.
