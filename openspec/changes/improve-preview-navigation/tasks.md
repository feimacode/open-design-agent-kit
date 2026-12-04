## 1. Data

- [ ] 1.1 `product` on the manifest: validation, register tool schemas (MCP, VS Code, gateway), manifest reference
- [ ] 1.2 Platform from device (`data-od-device`), read once per entry and cached by mtime
- [ ] 1.3 `/api/artifacts` returns groups (product, collection, exploration, standalone) with kind, device, platform, edited time, latest check summary and open comment count; groups sorted newest first
- [ ] 1.4 `/api/group?entry=` returns the members, the flow plan's tabs and links, and the other platform's matching screen

## 2. Index

- [ ] 2.1 Grouped index with group headers and actions; prefix-stripped row titles
- [ ] 2.2 Plain rows: kind, device, check status, open comments; path in tooltip and Copy path
- [ ] 2.3 Search and kind filters above 8 entries; `/` focuses search
- [ ] 2.4 Empty state with example requests; stopped-server state

## 3. Viewer

- [ ] 3.1 Toolbar order; "All designs" back action
- [ ] 3.2 Screen switcher with list, `[` and `]`
- [ ] 3.3 Auto-update status: changed just now, Not updating with Reload
- [ ] 3.4 Comment count on the toggle, first-time hint, comments list with jump, resolve and verbs; `V` and `C`
- [ ] 3.5 Checks button result; panel order (counts and verdict, findings, fix request, before and after); run labels
- [ ] 3.6 Flow overview from the flow map: rows by tab, arrows, status per screen, `O`
- [ ] 3.7 Web / App toggle with matching by flow screen id and the no-match note
- [ ] 3.8 Keyboard: Escape and focus return, `?` sheet, heading, live region

## 4. Skills, docs and tests

- [ ] 4.1 Flow and app-screens skills: same product id and screen ids for web + app
- [ ] 4.2 Unit tests: grouping and sort, prefix stripping, platform from device, product validation, matching screen lookup
- [ ] 4.3 Browser test: index groups, switcher, overview click-through, Escape from Checks
- [ ] 4.4 Docs: browser preview guide, manifest and tools references, CHANGELOG; roadmap item to Shipped on merge
- [ ] 4.5 Live check in Claude Code and Desktop with a nine-screen app and its web version
