## 1. Shared rules

- [x] 1.1 Readiness rules as data, one per rule of "Create for the gallery", each with where it is checked and the fix (`packages/core/src/community/galleryReadiness.ts`)
- [x] 1.2 Packing shared by sharing and the preview (`packCommunitySubmission`), problems split by rule; type labels shared with the gallery's grid

## 2. Tool and skill

- [x] 2.1 `preview_feima_design_for_gallery` in the MCP server and VS Code: runs the check, takes the critic's verdict, writes the preview page, returns the readiness list
- [x] 2.2 Preview page registered as an artifact, so the browser preview, the inline preview and hosted hosts show it
- [x] 2.3 Skill `feima-design-gallery-preview` (hosted: partial); the overview skill, the share tool and its reply point to it
- [ ] 2.4 Evals: "how will this look in the gallery", "is this ready to share", and a design with a missing picture source

## 3. Without an assistant

- [x] 3.1 Gallery `try/` page: drop a folder, see the card, the page and the browser-checkable rules; the design runs in a sandboxed frame with a policy that blocks other sites
- [x] 3.2 `check:community` adds the readiness list per design; `community-comment.yml` posts it on the pull request from the saved summary

## 4. Docs and checks

- [x] 4.1 Guide "Create for the gallery", tools and prompts reference, roadmap and CHANGELOG
- [ ] 4.2 Live run in Claude Code, Claude Desktop and hosted ChatGPT
- [ ] 4.3 A first community pull request after merge, to see the comment workflow post

## Deviations from the proposal

- The preview page isn't drawn by the site build's own functions, which live in `scripts/` and need the whole site's data; it shares the type labels and the rules instead. Moving the build's rendering into core is left for later.
- The try page takes a folder, not a zip: a zip needs an unzip library in the page.
- The pull request comment carries the readiness list and a link to the try page, not a preview link: GitHub keeps Action artifacts as downloads only.
