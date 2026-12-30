## 1. Form and Action

- [x] 1.1 Issue form with the zip attached in a box and the fields of `design.json` (`.github/ISSUE_TEMPLATE/submit-design.yml`)
- [x] 1.2 Safe unpack, write `design.json` and the creator file, run the community checks (`packages/core/src/community/issueSubmission.ts`, `scripts/submit-from-issue.ts`)
- [x] 1.3 Open or update the pull request with a `Co-authored-by` line; comment the result on the issue (`.github/workflows/community-submit.yml`)
- [x] 1.4 Retry on an edit by the author, or `/retry` by the author or a maintainer

## 2. Docs and checks

- [x] 2.1 Tests with a good zip, a zip with `../` paths and an oversized zip
- [x] 2.2 Guide, roadmap and CHANGELOG
- [x] 2.3 The `gallery submission` label exists
- [ ] 2.4 The form and the workflow only run once they are on `main` (GitHub reads both from the default branch)
- [ ] 2.5 A real submission from a second account

## Deviations from the proposal

- A pull request opened with the workflow's own token starts no other workflow, so a maintainer closes and reopens it to run CI and the community check; the pull request says so. The submission job already ran the same checks and the design check.
- The pull request comes from a branch in this repository (`community/issue-<n>`), so the community check treats it as a maintainer's; the pull request names the issue and its author for the review.
