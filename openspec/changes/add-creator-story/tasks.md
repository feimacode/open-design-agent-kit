## 1. How it was made

- [x] 1.1 Share tool builds the making-of from library records; creator reviews it
- [x] 1.2 How it was made tab on design pages

## 2. Portfolio on creator pages

- [x] 2.1 Export a public portfolio project to `community/portfolios/<creator id>/`, refusing other privacy levels
- [x] 2.2 Portfolio section on creator pages, marked not remixable
- [x] 2.3 Tests, guide, roadmap and CHANGELOG

## Deviations

- "How it was made" is a section on the design page, beside the brief, not a tab: the design page has no tabs since the redesign.
- The records come from the portfolio's process story (explorations and the choice, checked edits, addressed comments, before/after pages) plus saved library versions and the critic's last verdict; the picture is the exploration's contact sheet when it was exported. Pictures of each direction aren't made at share time.
- A project is shared with the same tool, by passing its `project.json`; there is no separate portfolio export tool. Its pictures are the largest WebP copy up to 1400 px, or the redacted copy.
- Projects live in `community/portfolios/<creator id>/<project>/` and are kept out of the index apps read, so they can't be remixed; their pages are `creators/<slug>/projects/<project>/`.
- A creator with only projects gets a page but isn't listed on the Creators page until they share a design.
