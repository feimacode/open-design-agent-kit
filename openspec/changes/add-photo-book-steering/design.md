## Context

Comments are stored in `<entry>.comments.json` with `selector`, `htmlHint`, `rect` and an optional steering `verb`. Verb comments become a chat instruction through `steerCommentMessage`, which calls `prepare_feima_design_edit` with the comment as scope. That tool snapshots an HTML element and checks the edit afterwards; a book has no element-level source to edit, only the plan. The archived add-photo-book-layout design already decided that book steering is a plan edit and re-render; it just wasn't wired to the previews.

## Decisions

**1. The plan is the only thing edited.** Every book verb ends in `edit_feima_design_photo_book`, which edits `album.json` and calls the existing renderer. The agent never writes book HTML. The tool keeps renders deterministic and makes each change small enough to check.

**2. Edit operations.**

| op | input | effect |
| --- | --- | --- |
| `swap` | spread, slot, photo | puts another photo in the slot; keeps focus at centre unless given |
| `layout` | spread, layout id, optional slot order | changes the spread's layout, carrying photos over in order; fails if counts don't fit |
| `move` | spread, slot, chapter, optional position | takes the photo out and adds it to a spread in that chapter (the agent then fixes both spreads' layouts) |
| `focus` | spread, slot, [x, y] | sets the focal point |
| `caption` | spread, slot, text | sets a text slot |
| `spreads` | chapter, spreads[] | replaces a chapter's spreads (used for quieter or busier chapter) |
| `undo` | optional count | restores earlier plans from the edit log |

Several ops can go in one call. The tool validates the whole plan after applying them and refuses all of them if any fails, naming the op, spread and slot.

**3. Partial re-check.** The renderer already knows which spreads changed. The tool runs the book checks on those spreads plus the page-count and repeat checks on the whole book, saves a check run (fix-photo-book-previews), and returns findings and screenshots for the touched spreads only.

**4. Book anchors.** The bridge reads the nearest `data-od-spread`, `data-od-page`, `data-od-slot` and `data-od-photo` when a book element is picked. Pins are placed by finding that spread and slot after a re-render; if the slot is gone the pin sits on the spread; if the spread is gone the comment is detached. The selector remains for older comments.

**5. Pickers store intent, the agent still acts.** As with other preview picks, the pick goes through the chat (Picks Go Through the Chat in mcp-app-preview): the comment carries `pick` (photo number, layout id, chapter, or focus point), Send to agent turns it into one tool call. The preview never edits the plan itself, so the agent sees every change and can explain it.

**6. Verb sets by kind.** `steeringVerbs.ts` exports `BOOK_VERBS` beside `STEERING_VERBS`. The comment controller picks the set from the artifact kind. HTML verbs stay unchanged for every other kind.

## Risks

- Move leaves two spreads with the wrong photo counts until the agent fixes their layouts. The tool returns both spreads with a "layout needs N photos" finding so the agent finishes the job in the same turn.
- Swap pickers on a 300-photo set: the strip loads thumbnails lazily and filters by chapter date range first.

## Open questions

- Should Re-crop apply immediately in the preview (a pure presentation change) rather than go through the agent? Proposed default: no, keep one path; revisit after the live check.
- Is `spreads` (whole-chapter rewrite) too blunt for "quieter chapter"? Proposed default: yes for now; the agent chooses the new layouts.
