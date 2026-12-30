Roadmap area: Community and growth

## Why

People can already share a design with the community, but it goes to a separate repository (awesome-open-design) that only the VS Code extension reads, at a tag the user has to change by hand. A design shared there doesn't appear in the gallery or in Claude, ChatGPT, Codex or Cursor. Its creator isn't named anywhere the design is shown. That leaves little reason to contribute.

This change gives community designs the same place as ours: the same gallery grid and the same Remix, in every app, under the creator's name.

This is phase 1 of the user-generated designs plan (26 December 2026), with `add-remix-credit` and `add-creator-profiles`. Decided by Iven on that day: designs live in a `community/` folder in this repository, they are licensed CC BY 4.0, and they share one gallery grid with ours, with a different badge on the card.

## What Changes

- **A `community/` folder in this repository.** One folder per design (`design.json`, the page, its pictures) and one record per creator, keyed by their GitHub account's number, which doesn't change when they rename the account. Contributing is a pull request, so it counts on the creator's GitHub profile.
- **Checks on every submission.** CI confirms the design belongs to the person opening the pull request, runs the kit's design check, and refuses missing image sources, missing licence, remote files, network calls and hidden code. A maintainer still reviews and merges.
- **Three levels.** *Link-only* passed the safety checks. *Listed* also passed the design check. *Featured* is chosen by the maintainer.
- **One gallery grid.** Community designs sit beside ours with a **Community** badge and the creator's name, and a filter shows only them.
- **Remix in every app.** The kit reads a small index and fetches a community design only when someone uses it, so the packages don't grow. This covers the local server, CLI, VS Code, the hosted gateway and the read-only catalogue connector.
- **Community text is treated as data.** A community design carries a short brief and no instructions for the agent. Tools mark it as someone else's work.
- **The share tool points here.** `share_feima_design_artifact_to_community` prepares the new folder and opens the pull request against `dev`.
- **Moving from awesome-open-design.** Its designs move over with their creators' names, where the licence allows. VS Code stops syncing its tarball after one release that reads both.

Not in this change: submitting without git, comments, design requests and milestone badges (phase 2); remix counts (phase 3); accounts; which of our own designs stay bundled, which is on hold until the design waves settle.

## Capabilities

### New Capabilities
- `community-designs`: the folder, records, licence, ownership and safety checks, levels, removal and the share tool.
- `community-catalogue`: the index, fetching a design by id, how community designs appear in the gallery and every app, and treating their content as data.

### Modified Capabilities
None. `list_feima_design_skills` already has `source: "community"`.

## Impact

- **Needs** `open-public-gallery` built and live: the site serves the index and the files.
- New: `community/`, `scripts/check-community.ts`, a CI job in `ci.yml`, `CODEOWNERS` for the levels file.
- `scripts/build-gallery.ts`; `packages/core/src/content/` (index loader, fetch and cache), `packages/core/src/generation/shareToCommunityInstructions.ts`; remix, list, picker and example-file tools in `packages/mcp-server`; the gateway and catalogue connector; the CLI.
- `packages/vscode/src/workspace/communityContent.ts` and its settings.
- `docs/guides/community-designs.md` (rewritten), `docs/guides/create-for-the-gallery.md`, `docs/reference/`, `CONTRIBUTING.md`, `community/LICENSE`.
