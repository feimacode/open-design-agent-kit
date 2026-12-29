## Decisions

**1. Issues stay the source.** Maintainers write briefs as issues, as they do now; the page is built from them. A brief closes when the maintainer closes its issue, and closed briefs keep their takes on a "Past briefs" list.

**2. Several takes welcome.** The page shows every take, newest first, matching the label's "no claiming" rule.

**3. The build fails soft.** If the issues API can't be read, the page keeps the last `wanted.json` in the repository's cache and says when it was read.
