## Why

A creator hears nothing once their design is listed. Feedback and a simple "I like this" are the cheapest reward we can give, and our numbers are too small to justify our own comment system.

## What Changes

- **Comments and reactions on design and creator pages** through giscus, stored in GitHub Discussions in a separate public repository, `feimacode/gallery-discussions`, so gallery talk stays out of the kit's own Discussions. Visitors read without signing in; commenting and reacting need a GitHub account.
- **Ask for a critique.** A creator adds `"critique": true` to `design.json`, or picks it in the share tool. The design page then shows "The creator asks for critique", its discussion opens with the critic's rubric verdict posted by an Action, and other creators add theirs.
- Off until the gallery goes public, so reviewers don't see an empty widget.

Not in this change: likes counted on cards or rankings (needs counts).

## Capabilities

### New Capabilities

- `gallery-feedback`: comments, reactions and critique requests.

### Modified Capabilities

None.

## Impact

- Gallery pages: giscus script, loaded only after a click on "Show comments" (no third-party request before that)
- New repository `feimacode/gallery-discussions` with Discussions and the giscus app (maintainer step)
- `.github/workflows/community.yml`: post the critic's verdict to a new critique discussion
- Privacy page of the gallery: what giscus and GitHub receive
- GitHub only: Discussions are the store
