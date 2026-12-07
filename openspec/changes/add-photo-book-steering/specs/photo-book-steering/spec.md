## ADDED Requirements

### Requirement: Photo Book Edit Tool
`edit_feima_design_photo_book` SHALL apply plan edits to a photo book's `album.json` and render it again. It SHALL support `swap`, `layout`, `move`, `focus`, `caption`, `spreads` and `undo`, several per call. It SHALL validate the whole plan after applying them and, if any edit fails, SHALL change nothing and name the edit, spread and slot.

#### Scenario: Swap a photo
- **WHEN** the agent swaps photo 12 into slot `a` of spread 3
- **THEN** `album.json` SHALL place photo 12 there, the book SHALL be rendered again, and no other spread SHALL change

#### Scenario: Layout that does not fit
- **WHEN** the agent sets a two-photo layout on a spread holding four photos
- **THEN** the call SHALL fail naming the spread and the photo count, and the plan SHALL be unchanged

### Requirement: Partial Re-Check After an Edit
After an edit, the tool SHALL check the spreads it touched plus the whole-book page-count and repeat rules, save a check run, and return the findings and screenshots for the touched spreads.

#### Scenario: Low-resolution swap
- **WHEN** a swap puts a 900 px photo in a full-spread slot
- **THEN** the result SHALL include a resolution error for that spread and a screenshot of it

### Requirement: Book Edit Undo
Each edit SHALL keep the previous plan in an edit log of the last 20 edits. `undo` SHALL restore the plan from before the last edit (or the last N) and render again.

#### Scenario: Undo a layout change
- **WHEN** the agent changes spread 5's layout and then calls undo
- **THEN** spread 5 SHALL return to its earlier layout and photos

### Requirement: Books Are Never Edited as HTML
`prepare_feima_design_edit` on a photo book SHALL fail with a message pointing to `edit_feima_design_photo_book`. The instruction that Send to agent builds for a photo book SHALL tell the agent to use `edit_feima_design_photo_book` for each open comment and not to edit the HTML, then resolve the comments.

#### Scenario: Send to agent on a book
- **WHEN** a person sends two book comments to the agent
- **THEN** the copied instruction SHALL name `edit_feima_design_photo_book` and SHALL NOT ask for an HTML edit
