## 1. Model

- [x] 1.1 `designs` on projects; same-library check; `save_feima_design_project` accepts it
- [x] 1.2 `portfolio-project` records in `.feima/index.json`
- [x] 1.3 `get_feima_design_portfolio` returns linked designs with their latest version and status
- [x] 1.4 Portfolio site and deck may use a linked design's latest export as an image

## 2. Privacy with git

- [x] 2.1 Default `.gitignore` entries for `internal` asset originals
- [x] 2.2 Warning before a push to a public repository with `unlisted` or `internal` assets (with add-github-library)

## 3. Wording, docs and tests

- [x] 3.1 "Portfolio" in docs, skills, prompt and tool descriptions; regenerate plugin and CLI skills
- [x] 3.2 Portfolio guide, Libraries guide, CHANGELOG
- [x] 3.3 Unit tests: link in same library, refuse other library, index record, gitignore for internal
