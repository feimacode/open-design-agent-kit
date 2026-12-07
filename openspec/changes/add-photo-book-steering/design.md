## Context

Comments are stored in `<entry>.comments.json` with `selector`, `htmlHint`, `rect` and an optional steering `verb`. Verb comments become a chat instruction through `steerCommentMessage`, which calls `prepare_feima_design_edit` with the comment as scope. That tool snapshots an HTML element and checks the edit afterwards; a book has no element-level source to edit, only the plan. The archived add-photo-book-layout design already decided that book steering is a plan edit and re-render; it just wasn't wired to the previews.

## Decisions

**1. The plan is the only thing edited.** Every book verb ends in `edit_feima_design_photo_book`, which edits `album.json` and calls the existing renderer. The agent never writes book HTML. The tool keeps renders deterministic and makes each change small enough to check.

**2. Edit operations.**

| op | input | effect |
| --- | --- | --- |
| `swap` | spread, slot, photo | puts another photo in the slot; keeps focus at centre unless given |
| `layout` | spread, layout id | changes the spread's layout, carrying photos over in reading order and text by slot or role; the new layout must take the same number of photos |
| `move` | spread, slot, toSpread, toSlot | the two photos trade places, so both spreads stay full and valid |
| `focus` | spread, slot, [x, y] | sets the focal point |
| `caption` | spread, slot, text | sets a text slot |
| `spreads` | chapter, spreads[] | replaces a chapter's spreads (used for quieter or busier chapter) |
| `undo` | optional count | restores earlier plans from the edit log |

Several ops can go in one call. The tool validates the whole plan after applying them and refuses all of them if any fails, naming the op, spread and slot.

**3. Partial re-check.** The renderer already knows which spreads changed. The tool runs the book checks on those spreads plus the page-count and repeat checks on the whole book, saves a check run (fix-photo-book-previews), and returns findings and screenshots for the touched spreads only.

**4. Book anchors.** The bridge reads the nearest `data-od-spread`, `data-od-page`, `data-od-slot` and `data-od-photo` when a book element is picked. Pins are placed by finding that spread and slot after a re-render; if the slot is gone the pin sits on the spread; if the spread is gone the comment is detached. The selector remains for older comments.

**5. Pickers store intent, the agent still acts.** As with other preview picks, the pick goes through the chat (Picks Go Through the Chat in mcp-app-preview): the comment carries `pick` (photo number, layout id, chapter, or focus point), Send to agent turns it into one tool call. The preview never edits the plan itself, so the agent sees every change and can explain it.

**6. Verb sets by kind.** `BOOK_VERBS` live in `photobook/bookVerbs.ts` (free of node imports, like `steeringVerbs.ts`) and a book comment stores `bookVerb`, separate from the HTML `verb`. The comment controller shows the book set when the bridge's snapshot carries a book anchor. HTML verbs stay unchanged for every other kind.

**7. As built (deviations).** Move trades places instead of take-out-and-add, so a single edit never leaves a spread with the wrong photo count; "move this photo to Kyoto" is a move to a slot there (the photo that was there comes back). Change layout offers only layouts with the same photo count, because the edit carries photos over one for one; a different count is a `spreads` rewrite. Pins look for the photo number first (a photo appears once), then spread and slot, then the spread. Pins on spreads not showing are hidden, not lost. `edit_feima_design_photo_book` takes `resolvedCommentIds`, so one call edits and resolves. The inline MCP App's Swap picker lists photo numbers without thumbnails (the page is inlined; thumbnails would weigh megabytes); VS Code shows the verbs without pickers and the agent chooses.

## Risks

- Swap pickers on a 300-photo set: the strip loads thumbnails lazily and filters by chapter date range first.

## Open questions

- Should Re-crop apply immediately in the preview (a pure presentation change) rather than go through the agent? Proposed default: no, keep one path; revisit after the live check.
- Is `spreads` (whole-chapter rewrite) too blunt for "quieter chapter"? Proposed default: yes for now; the agent chooses the new layouts.
