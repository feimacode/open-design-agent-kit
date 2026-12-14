## 1. Gateway rooms

- [x] 1.1 Room store: board, assets, op log, participants; creation from an uploaded board (the op log is the board change log)
- [x] 1.2 Room routes on the user-content domain: page, event stream, ops, presence; edit, view and agent tokens
- [x] 1.3 Rate limits, report link, limits (20 people, 800 elements, 25 MB), retention sweeper

## 2. Canvas and transport

- [x] 2.1 Room transport for the ops engine; local server forwards reads and ops when `metadata.room` is set
- [x] 2.2 Presence: cursors with names, selections, throttled to ten a second; display-name prompt
- [x] 2.3 Comments and votes for view-link holders; elements locked for them

## 3. Tools and controls

- [x] 3.1 `share_feima_design_board` and `stop_sharing_feima_design_board`; pull-back to the library as a version
- [x] 3.2 View-only switch, link rotation, participants list
- [ ] 3.3 First-share notice; privacy page; Claude and ChatGPT listing text (first-share notice in the tool reply and privacy page done; listing text to re-check with the next submission)

## 4. Checks and docs

- [x] 4.1 Unit tests: concurrent edits refused and reconciled; view token cannot change elements; rotation disconnects; pull-back version
- [ ] 4.2 Load test: 20 participants moving cursors and editing for five minutes (not run yet)
- [ ] 4.3 Live checks: share from Codex CLI (local), from ChatGPT (hosted), join from a phone browser (needs a person in each host)
- [ ] 4.4 Deploy: storage, proxy stream timeouts, DNS; deploy README; CHANGELOG; roadmap Shipped (deploy README, CHANGELOG and roadmap done; rooms use the existing user-content host and volume, the proxy stream timeout is for the infra repo)
