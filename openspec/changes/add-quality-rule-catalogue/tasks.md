## 1. Catalogue

- [ ] 1.1 `quality-rules.json` with every check code the kit emits, plus `critic:` and `guide:` entries for the critic areas and craft rules nothing measures; sources checked against WCAG 2.2 Understanding pages
- [ ] 1.2 Loader in `ContentIndex`; drift test over every emitted code and every named craft heading

## 2. Findings and briefs

- [ ] 2.1 `rule` on findings in check results and the site audit's `audit.json`; source in brackets in formatted output
- [ ] 2.2 Optional `rule` in the critic's finding schema and the critique record
- [ ] 2.3 "Checked after the build as `code`" lines in briefs for craft docs with checked rules

## 3. Reference and CLI

- [ ] 3.1 Generate `docs/reference/quality-rules.md`; link it from the check tables in `docs/reference/tools.md`; content check that the file is current
- [ ] 3.2 `check --format text|json|github`, `--json` as an alias; unit tests for the GitHub lines
- [ ] 3.3 CI workflow example in the CLI reference

## 4. Docs

- [ ] 4.1 Design quality guide, CHANGELOG; move the roadmap item
