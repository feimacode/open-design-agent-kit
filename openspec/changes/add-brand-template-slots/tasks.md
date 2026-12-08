## 1. Templates

- [ ] 1.1 `metadata.template` schema (slots, types, ranges, aspect, focus, required); unit tests
- [ ] 1.2 Slot inference from `data-od-field` and visible text; `save_feima_design_template` with confirmation step
- [ ] 1.3 Templates group in the library index and preview; `find_feima_design_designs` filter

## 2. Fill and refill

- [ ] 2.1 `fill_feima_design_template`: values from arguments or a spreadsheet row; `metadata.fromTemplate`
- [ ] 2.2 Recurring jobs and bulk export accept a template
- [ ] 2.3 Refill designs on an older template version, keeping their slot values

## 3. Locks

- [ ] 3.1 Edit guard with a slot scope in `check_feima_design_artifact` for designs made from a template
- [ ] 3.2 Slot value checks (length, aspect, required); detach action
- [ ] 3.3 Preview: slot outlines and labels; comments on locked parts say they are locked

## 4. Agent side and docs

- [ ] 4.1 Tools in MCP server, gateway and VS Code; skills offer templates for repeat designs
- [ ] 4.2 Templates guide, tools reference, CHANGELOG, ROADMAP
- [ ] 4.3 Live check: an event poster template filled from a 5-row spreadsheet, then a hand edit to the logo caught by the check
