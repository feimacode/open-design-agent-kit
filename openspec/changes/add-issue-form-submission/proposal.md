## Why

Submitting a community design means forking, cloning and opening a pull request, or the GitHub CLI through the share tool. Many designers have a GitHub account but have never used git.

## What Changes

- **A "Submit a design" issue form.** The person attaches a zip of the design and fills in title, description, brief, licence confirmation and where each picture came from.
- **An Action turns it into a pull request:** it unpacks the zip safely, writes `design.json` and the creator file, runs the community check, opens the pull request credited to the person's GitHub id, and links it from the issue. Failures come back as a comment on the issue with the fix.
- The person edits the issue or attaches a new zip to try again; the Action updates the same pull request.

Not in this change: submitting without a GitHub account (needs a server).

## Capabilities

### New Capabilities

- `issue-form-submission`: the form, the conversion to a pull request, and retries.

### Modified Capabilities

None.

## Impact

- `.github/ISSUE_TEMPLATE/submit-design.yml` (new)
- `.github/workflows/community-submit.yml` (new), reusing `scripts/check-community.ts` and the share tool's file writer
- Guide "Create for the gallery": the form as the second way after the assistant
- GitHub only: no server of ours
