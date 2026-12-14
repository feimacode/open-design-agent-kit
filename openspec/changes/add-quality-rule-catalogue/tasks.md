## 1. Catalogue

- [x] 1.1 `qualityRules.ts` with every check code the kit emits, plus `critic:` and `guide:` entries for the critic areas and craft rules nothing measures; sources checked against WCAG 2.2 Understanding pages
- [x] 1.2 Drift test over every emitted code and every named craft heading

## 2. Findings and briefs

- [x] 2.1 `rule` on findings in check results and the site audit's `audit.json`; source in brackets in formatted output
- [x] 2.2 Optional `rule` in the critic's finding schema and the critique record
- [x] 2.3 "Checked after the build as `code`" lines in briefs for craft docs with checked rules

## 3. Reference and CLI

- [x] 3.1 Generate `docs/reference/quality-rules.md`; link it from the check tables in `docs/reference/tools.md`; content check that the file is current
- [x] 3.2 `check --format text|json|github`, `--json` as an alias; unit tests for the GitHub lines
- [x] 3.3 CI workflow example in the CLI reference

## 4. Docs

- [x] 4.1 Design quality guide, CHANGELOG; move the roadmap item
