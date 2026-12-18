## 1. Gallery build

- [x] 1.1 Write `showcase.html` for every design system spoke from `renderDesignSystemPreviewTab(detail, 'showcase')`
- [x] 1.2 `renderComparePage`: reads `#ids=` (2 to 4 known ids, unknown dropped with a note, extra ids cut), columns with name, swatches, frame, page link and Copy prompt; Visualize / Showcase switch for all columns (Showcase default, kept in the hash as `&view=visualize`); stacks below 900 px
- [x] 1.3 Hub pick mode: a Compare toggle per card, a bar with the picks (max 4) and an Open compare button; `#pick=<id>` preselects one
- [x] 1.4 Spoke: **Compare with…** link to `../#pick=<id>`
- [x] 1.5 `gallery.json`: `hubs.designSystems.compare` with the URL pattern and limits
- [x] 1.6 Content sync check: no bundled design system id may be `compare` (enforced by the gallery build, which fails on it)
- [x] 1.7 Unit tests: compare page HTML (ids parsing, limits, view switch), hub pick markup, `gallery.json` field

## 2. Server

- [x] 2.1 `galleryCompareUrl(site, ids)` in `gallerySite.ts`; built-in ids only, up to 4, undefined below 2
- [x] 2.2 `recommendDesignSystems`: `compareUrl` for the top built-in systems while live; unit tests
- [x] 2.3 `showDesignSystems` with `ids`: `compareUrl` in the text fallback and in `structuredContent`; the inline tiles view shows **Compare in the gallery** under a shortlist where the host opens links

## 3. Skill and docs

- [x] 3.1 Overview skill: when the person wants to compare styles, give `compareUrl` (or open it in a browser the agent controls); never build a comparison page from token files
- [x] 3.2 `docs/guides/design-systems.md`: "Compare a few" with an example link; `gallery/README.md`: the compare page and pick mode
- [x] 3.3 ROADMAP: area 1

## 4. Checks

- [ ] 4.1 Run the Gallery workflow; open `design-systems/compare/#ids=duolingo,kami,notion,linear-app` and check all four columns load and the switch works
- [ ] 4.2 ChatGPT desktop: "compare Duolingo and Kami for my language app" gives the compare link in under 30 s and writes no HTML file
