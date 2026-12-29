## 1. Shared renderer

- [ ] 1.1 Move card, design page, slide view, creator page and share picture rendering out of `build-gallery.ts` into functions that take one design and the current index
- [ ] 1.2 Readiness rules as data, one per rule of "Create for the gallery", each with where it is checked and the fix

## 2. Tool and skill

- [ ] 2.1 `preview_feima_design_for_gallery`: runs the check, collects the critic's verdict when given, renders the views, returns the readiness list
- [ ] 2.2 Gallery view in the preview server; inline view and private artifact for hosted hosts
- [ ] 2.3 Curated skill `feima-design-gallery-preview`; the share skill calls it before asking to open the pull request
- [ ] 2.4 Evals: "how will this look in the gallery", "is this ready to share", and a design with a missing picture source

## 3. Without an assistant

- [ ] 3.1 Gallery `try/` page: drop a folder or zip, see the views and the browser-checkable rules
- [ ] 3.2 Community workflow comments a preview link and the readiness list on each pull request that changes `community/designs/`

## 4. Docs and checks

- [ ] 4.1 Guide "Create for the gallery": the skill first, then the try page; roadmap and CHANGELOG
- [ ] 4.2 Live run in Claude Code, Claude Desktop and hosted ChatGPT
