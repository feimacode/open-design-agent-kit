## Context

The gallery build runs in GitHub Actions with a read-only token. GitHub's REST API returns a user's public profile by account number (`GET /user/{account_id}`) or username, and the number doesn't change on a rename.

## Decisions

**1. Look people up by number.** A username can be given up and taken by someone else, and the page would then show a stranger. If the number is no longer found, the page uses the name in the record, with no photo, bio or website.

**2. The page's address is a `slug` in the record,** set to the username at the first submission and unique by CI. It stays the same if the username changes, so shared links keep working. The page shows the current username.

**3. The record wins.** `name`, `bio`, `website` in the record replace GitHub's. `hide` lists details to leave out (`photo`, `name`, `bio`, `website`). With `name` hidden the username is shown, because CC BY credit needs some name.

**4. Only four details are read from GitHub:** photo, name, bio and website. Email, company and location are public there too, but a creator wouldn't expect them on a design gallery.

**5. Photos are copied at build time,** resized to 256 px. A visitor's browser then makes no request to GitHub.

**6. GitHub trouble doesn't break a build.** The last build's details are published as `creators/profiles.json`. A failed lookup reuses them, minus anything now hidden. `hide` is applied when that file is written too, so it never holds a hidden detail.

**7. Collections are lists in the record:** at most six, each with a slug, a title, a line of text and design slugs, all the creator's own. The profile always shows every listed design, so a collection is an extra and never a chore.

**8. Share pictures** come from one template in the gallery's own style: up to four designs, the photo and name, and the gallery's address. Sizes: 1200×630, 1080×1350, 1080×1920. They are built only when their inputs change (kept in the workflow's cache). At about 150 KB each, 200 creators with two collections and five designs each is near 700 MB, too close to GitHub Pages' 1 GB limit. So design pages get only the link preview from `open-public-gallery` plus the portrait picture, and stories are for profiles and collections.

**9. Links are plain and marked `rel="nofollow ugc noopener"`,** `https` only, at most five. This removes the search-ranking reason to submit junk.

## Risks / Trade-offs

- **People may be surprised by a public page.** → Said in the guide, by the share tool before publishing, and in the pull request template.
- **Unsuitable bios or links** can appear after review, since GitHub text is refreshed. → The Report link is on profiles too, and `hide` can be set by a maintainer.
- **A thin page with one design looks empty.** → With one design the page shows it large rather than as a grid.
