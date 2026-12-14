## 1. Templates

- [x] 1.1 `metadata.template` schema (slots, types, ranges, aspect, focus, required); unit tests
- [x] 1.2 Slot inference from `data-od-field` (limits from the current words); `save_feima_design_template` with confirmation step
- [x] 1.3 Templates in the library index (`template`, `fromTemplate` on records); `find_feima_design_designs` with `templates: true`. Preview list group: NOT DONE

## 2. Fill and refill

- [x] 2.1 `fill_feima_design_template`: values from arguments or a spreadsheet row; `metadata.fromTemplate`
- [x] 2.2 Bulk export works on a template unchanged (same `data-od-field` fields); a recurring job can call `fill_feima_design_template`. No job-file `template` key yet
- [x] 2.3 Refill designs on an older template version, keeping their slot values

## 3. Locks

- [x] 3.1 Lock check in `check_feima_design_artifact` for designs made from a template: markup comparison with the template snapshot outside the slots (`template-lock`), no pixel pass
- [x] 3.2 Slot value checks (length, required; aspect is a hint only, not checked); detach action
- [ ] 3.3 Preview: slot outlines and labels; comments on locked parts say they are locked (NOT DONE)

## 4. Agent side and docs

- [x] 4.1 Tools in MCP server, gateway and VS Code; skills offer templates for repeat designs
- [x] 4.2 Templates guide, tools reference, CHANGELOG, ROADMAP
- [ ] 4.3 Live check: an event poster template filled from a 5-row spreadsheet, then a hand edit to the logo caught by the check
