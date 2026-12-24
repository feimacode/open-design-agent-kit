## 1. Generate

- [x] 1.1 Shared generator (from `designMdFrontMatter`): `version: alpha`, other scheme as a colour group, units on every dimension
- [x] 1.2 `sync-content` and the local overlay write front matter into shipped `DESIGN.md`; prose unchanged
- [x] 1.3 `check-content-sync` front matter drift check

## 2. Readers

- [x] 2.1 `designMdBody` helper; showcase parse, consistency audit, sections overlay, Claude Design builder, gallery, matching use it
- [x] 2.2 Rebuild `claude-design-systems/`; confirm READMEs are unchanged

## 3. Checks and docs

- [x] 3.1 Content test running `@google/design.md` lint (pinned) over all shipped files, errors fail
- [ ] 3.2 Design systems guide (files are valid DESIGN.md spec files), CHANGELOG, ROADMAP
