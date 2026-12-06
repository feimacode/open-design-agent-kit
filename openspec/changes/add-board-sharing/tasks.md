## 1. Gateway rooms

- [ ] 1.1 Room store: board, assets, op log, participants; creation from an uploaded board
- [ ] 1.2 Room routes on the user-content domain: page, event stream, ops, presence; edit, view and agent tokens
- [ ] 1.3 Rate limits, report link, limits (20 people, 800 elements, 25 MB), retention sweeper

## 2. Canvas and transport

- [ ] 2.1 Room transport for the ops engine; local server forwards reads and ops when `metadata.room` is set
- [ ] 2.2 Presence: cursors with names, selections, throttled to ten a second; display-name prompt
- [ ] 2.3 Comments and votes for view-link holders; elements locked for them

## 3. Tools and controls

- [ ] 3.1 `share_feima_design_board` and `stop_sharing_feima_design_board`; pull-back to the library as a version
- [ ] 3.2 View-only switch, link rotation, participants list
- [ ] 3.3 First-share notice; privacy page; Claude and ChatGPT listing text

## 4. Checks and docs

- [ ] 4.1 Unit tests: concurrent edits refused and reconciled; view token cannot change elements; rotation disconnects; pull-back version
- [ ] 4.2 Load test: 20 participants moving cursors and editing for five minutes
- [ ] 4.3 Live checks: share from Codex CLI (local), from ChatGPT (hosted), join from a phone browser
- [ ] 4.4 Deploy: storage, proxy stream timeouts, DNS; deploy README; CHANGELOG; roadmap Shipped
