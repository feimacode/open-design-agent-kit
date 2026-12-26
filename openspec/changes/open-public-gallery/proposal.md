Roadmap area: Community and growth

## Why

The kit's best argument is its designs, and people outside the kit have no public place to see them. The gallery site is built, but what is deployed is a pilot from 30 October 2026, it asks search engines to stay away, and no tool or doc links to it. The two later runs of the Gallery workflow (18 and 19 December, from `dev`) built the site and then failed to deploy: "Branch "dev" is not allowed to deploy to github-pages due to environment protection rules."

A designer who might contribute also has nowhere to be seen. Designs shared to the community repository appear only inside VS Code. A public gallery people can browse and link to has to come first; community designs, credit and creator pages (`add-community-designs`, `add-remix-credit`, `add-creator-profiles`) build on it.

This is phase 0 of the user-generated designs plan (26 December 2026).

## What Changes

- **A deploy that works and stays current.** The Gallery workflow publishes from `dev`, by hand while the gallery isn't live, and by itself after a merge that changes gallery content once it is.
- **One switch for "public".** `gallery-site.json`'s `live` already turns on the kit's own links. It will also drop the `noindex` tag and write a sitemap, so the site can't be half public. The workflow's separate `index` input goes away.
- **The gallery's own address.** The site can move to a domain of ours, set in `gallery-site.json`, before links spread. Old `github.io` links redirect.
- **Pages that share well.** Each page gets a title, description and preview picture for links posted on social sites.
- **A Report link** on every page opens a GitHub issue form with the page's address filled in, for rights, safety or quality problems.
- **A guide for design creators.** `docs/guides/create-for-the-gallery.md` says in plain words what makes a gallery design, the image and rights rules, and what the licence means. How to submit is added by `add-community-designs`.

**Going live is not part of building this.** Every task here can merge with `live: false`. Setting it to `true` is a separate one-line pull request the maintainer makes, after the checklist in `tasks.md` section 5.

Not in this change: community designs, creator pages, comments, counts and accounts.

## Capabilities

### New Capabilities
- `public-gallery-site`: how the site deploys, what "live" means for visitors and search engines, its address, link previews, the report link and the creators guide.

### Modified Capabilities
- `gallery-links`: `live` now also governs indexing.

## Impact

- `.github/workflows/gallery.yml`; the repository's `github-pages` environment rule (a setting only the maintainer can change).
- `scripts/build-gallery.ts`, `gallery/`, `gallery/README.md`; `packages/content/local/gallery-site.json`.
- `.github/ISSUE_TEMPLATE/gallery-report.yml` (new).
- `docs/guides/create-for-the-gallery.md` (new), `docs/guides/README.md`, `docs/guides/remix-and-gallery.md`.
- Builds on the archived `link-public-gallery` change. Its open live checks (7.1 to 7.4) are run here, not repeated as new work.
