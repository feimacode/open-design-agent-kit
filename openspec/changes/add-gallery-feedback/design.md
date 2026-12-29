## Decisions

**1. A separate repository** (answers the doc's open question): the kit's Discussions stay about the kit, and the gallery repository can be moderated with its own rules.

**2. Click to load.** giscus loads an iframe from giscus.app and GitHub; loading it only on a click keeps pages fast and makes no outside request for people who don't open comments.

**3. Mapping by design id,** not by page address, so a renamed page keeps its discussion.

**4. Critique is opt-in.** Unasked critique of someone's free work puts people off sharing.

## Risks

- **Moderation.** → GitHub's own tools (hide, lock, block) and the Report link; the code of conduct applies.
- **giscus is a third party.** → It is open source and can be self-hosted later on the existing VM without changing the pages.
