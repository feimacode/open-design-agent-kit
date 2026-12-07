## 1. Outputs

- [ ] 1.1 `outputs` in `menu.json` and on `render_feima_design_menu`; output records; tests
- [ ] 1.2 Web menu renderer: section navigation, spelled-out marks, dietary filter with the staff note, sold out shown, hours and address, schema.org `Menu`, language switch; page checks pass; tests
- [ ] 1.3 QR slot in print layouts; QR to the published web menu with the existing tool; decode check against the link
- [ ] 1.4 Menu board formats (four sizes, viewing distance), board renderer with screen splitting and calm rotation, PNG per screen and full-screen page that reloads itself

## 2. Sync

- [ ] 2.1 `sync_feima_design_menu` (MCP, gateway, VS Code): render every output, republish at the same link, stop if the link would change, per-output change report; edits sync too
- [ ] 2.2 Cross-output consistency check by item id; tests with a hand-edited output
- [ ] 2.3 `fromSource: true`: re-import through the kept map, change report, guards (price over 50%, over 25% of items gone); recurring job template and recurring skill step

## 3. Variants

- [ ] 3.1 Variants (sections, price overrides, extra items, language) with their own outputs; daily specials as a one-section variant; tests

## 4. Recipe, docs and checks

- [ ] 4.1 `feima-design-menu` skill: web menu, QR, board and refresh steps; routing tests
- [ ] 4.2 Menu guide sections, tools reference, CHANGELOG; docs check passes
- [ ] 4.3 Live run: publish a web menu, print a table tent, scan the QR with a phone, change a price in the spreadsheet and run the refresh (open until run)
