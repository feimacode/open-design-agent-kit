## Context

The gallery build runs in GitHub Actions with a read-only token. GitHub's REST API returns a user's public profile by account number (`GET /user/{account_id}`) or username, and the number doesn't change on a rename.

## Decisions

**1. Look people up by number.** A username can be given up and taken by someone else, and the page would then show a stranger. If the number is no longer found, the page uses the name in the record, with no photo, bio or website.

**2. The page's address is a `slug` in the record,** set to the username at the first submission and unique by CI. It stays the same if the username changes, so shared links keep working. The page shows the current username.

**3. The record wins.** `bio` and `website` in the record replace GitHub's. `hide` lists details to leave out (`photo`, `bio`, `website`). The name is always the record's own, because it is the credit on every remix and must not change with a GitHub profile. Someone who doesn't want their name shown puts their username there.

**4. Only four details are read from GitHub:** photo, bio, website and the current username. Email, company and location are public there too, but a creator wouldn't expect them on a design gallery.

**5. Photos are copied at build time,** resized to 256 px. A visitor's browser then makes no request to GitHub.

**6. GitHub trouble doesn't break a build.** The last build's details are published as `creators/profiles.json`. A failed lookup reuses them, minus anything now hidden. `hide` is applied when that file is written too, so it never holds a hidden detail.

**7. Collections are lists in the record:** at most six, each with a slug, a title, a line of text and design slugs, all the creator's own. The profile always shows every listed design, so a collection is an extra and never a chore.

**8. Share pictures** come from one template in the gallery's own style: up to four designs, the photo and name, and the gallery's address. Sizes: 1200×630, 1080×1350, 1080×1920. Only the link preview is a file, because social sites fetch it. At about 150 KB each, all three for 200 creators with two collections and five designs each would be near 700 MB, too close to GitHub Pages' 1 GB limit. So the post and the story are drawn in the visitor's browser when they press the button, by the same function that draws the link preview in the build. Every design page can then offer both.

**9. Links are plain and marked `rel="nofollow ugc noopener"`,** `https` only, at most five. This removes the search-ranking reason to submit junk.

**10. The page is also data.** `creators/<slug>/profile.json` holds what the page shows, for agents now and as the shape of an API's answer later. `creators/profiles.json` is only for decision 6.

**11. The build's token** only raises GitHub's rate limit. It is taken out of the environment before the browser that runs people's designs starts, and is sent to `api.github.com` alone.

## Risks / Trade-offs

- **People may be surprised by a public page.** → Said in the guide, by the share tool before publishing, and in the pull request template.
- **Unsuitable bios or links** can appear after review, since GitHub text is refreshed. → The Report link is on profiles too, and `hide` can be set by a maintainer.
- **A thin page with one design looks empty.** → With one design the page shows it large rather than as a grid.
