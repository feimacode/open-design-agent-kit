## 1. Folder and records

- [ ] 1.1 `community/` with `LICENSE`, `README.md`, an empty `levels.json`, JSON schemas for design and creator records
- [ ] 1.2 `scripts/check-community.ts`: schema, licence, image list, size, slugs, unknown fields; `npm run check:community`; tests
- [ ] 1.3 Safety scan of HTML, CSS and JS, with file and line; tests with a page for each refused pattern
- [ ] 1.4 Confirm no package includes the folder; a pack test

## 2. Pull requests

- [ ] 2.1 CI job for `community/` changes: ownership from the event's author id, compared with the base branch's record too; `creator-confirmed` label; runs on `labeled`; tests with sample events
- [ ] 2.2 Design check on changed community designs; a summary that says the level and what would raise it
- [ ] 2.3 `CODEOWNERS` for `levels.json`; community section in the pull request template

## 3. Site

- [ ] 3.1 `build-gallery.ts`: community pages, badge, creator name, filter, order; sandbox and policy; tests
- [ ] 3.2 `community/index.json` with hashes; removed designs left out; tests
- [ ] 3.3 The content package ships a copy of the index

## 4. The kit

- [ ] 4.1 Core loader: index refresh, fetch, hash check, cache with its limit, off switch, `live` check; tests with a local server
- [ ] 4.2 `list_feima_design_skills`, the examples picker, `remix_feima_design_example`, `get_feima_design_example_files`; content marked as data; tests
- [ ] 4.3 Gateway and catalogue connector, with their own time and size limits; tests
- [ ] 4.4 CLI listing and remix; VS Code on the shared loader
- [ ] 4.5 Share tool: new format, local checks, what becomes public, pull request into `dev`; tests

## 5. Moving over

- [ ] 5.1 List awesome-open-design's entries with author and licence; move those with a known author; note the rest
- [ ] 5.2 VS Code reads both for one release, then `communityContent.ts` and `openDesign.communityContentRef` go
- [ ] 5.3 A notice in awesome-open-design pointing here (maintainer)

## 6. Docs and live checks

- [ ] 6.1 Rewrite `docs/guides/community-designs.md`; add "How to submit" to the creators guide; reference docs, `CONTRIBUTING.md`, CHANGELOG
- [ ] 6.2 One real submission by someone other than the maintainer, from the share tool to a remix in Claude and ChatGPT
