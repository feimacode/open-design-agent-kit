## Why

A photo book is made from its plan (`album.json`): the agent writes the plan and `render_feima_design_photo_book` builds the HTML. The photo book survey (7 December 2026, [survey](https://claude.ai/artifact/C1BNzs1EQq6y56B8qa5VhC)) found that every interaction in the previews still speaks HTML:

- A comment on a photo is anchored by a CSS path (`body > main > div:nth-of-type(3) > section:nth-of-type(1) > div > div > img`). The spread, slot and photo numbers only ride along in the HTML hint, and a re-render that adds a spread moves every pin after it.
- Send to agent asks the agent to "address each open comment, then re-register it", the HTML edit loop. An agent that follows it hand-edits the HTML, and the next render erases the edit.
- The comment panel offers the HTML steering verbs, including Calmer, Snappier and Smoother, which are about motion.
- `prepare_feima_design_edit` on a spread fails (`[data-od-spread="3"]` matches both pages), and the photo book work (task 4.2 of add-photo-book-layout) left plan-level edits unwired.
- The edits people actually want have no button: use a different photo here, try another layout for this spread, move this photo to the Kyoto chapter, keep the face in the crop, make this chapter calmer.

This change depends on add-photo-book-mode for the spread view the controls sit in.

## What Changes

- **Book anchors on comments.** A comment made on a photo book stores `book: { spread, page, slot?, photo? }` from the `data-od-*` attributes, plus the existing selector as a fallback. Pins are placed from the book anchor, so they survive re-renders. A comment whose spread no longer exists shows as "detached" in the Comments list.
- **Book verbs instead of HTML verbs.** On a book, the comment panel shows: **Swap photo**, **Change layout**, **Move to…**, **Re-crop**, **Quieter chapter**, **Busier chapter**. The HTML and motion verbs are hidden. Each verb saves a comment with its verb, like the HTML verbs do now.
- **Pickers for the concrete verbs.** Swap photo opens a strip of the set's photos (unused first, then used, with their spread), Change layout opens the layouts that fit the spread's photo count (±1), Move to… lists chapters, and Re-crop lets the person click the point to keep in the photo. The pick is stored on the comment, so the agent gets an exact request.
- **`edit_feima_design_photo_book`.** A new tool that applies plan edits and re-renders: `swap`, `layout`, `move`, `focus`, `caption`, plus `undo`. It validates against the plan rules, renders, re-checks only the spreads it touched, and returns those spreads' findings and screenshots. Quieter and busier chapter stay agent judgements: the agent rewrites that chapter's spreads in the plan and calls the tool with the new spreads.
- **Send to agent for books.** The instruction becomes: "call `edit_feima_design_photo_book` for each open comment (its book anchor and pick are in `get_feima_design_artifact`), never edit the HTML, then resolve the comments." `prepare_feima_design_edit` on a book returns a clear error that points to the new tool.
- **Undo.** Each edit keeps the previous plan in the edit log (last 20), so `undo` restores it and renders again.
- **Photo book skill.** The `feima-design-photo-book` skill and the edit skill route book feedback to the new tool.

Not in this change: free-form HTML pages inside a book, face detection for automatic focus, editing captions inline on the page (later, through the same `caption` edit).

## Capabilities

### New Capabilities
- `photo-book-steering`: plan-level edits for photo books, the edit tool, undo, and the agent instruction.

### Modified Capabilities
- `photo-book-preview`: book anchors on comments and book verbs with pickers in the comment panel (added requirements).

## Impact

- `packages/core/src/workspace/artifactCommentTypes.ts`: optional `book` anchor and `pick` on comments.
- `packages/core/src/preview/bridge.ts`, `commentController.ts`, `shell/main.ts`: read `data-od-*` anchors, place pins from them, book verbs and pickers, detached comments.
- `packages/core/src/generation/steeringVerbs.ts`: book verb set; `steerCommentMessage` for books.
- `packages/core/src/photobook/` (new `edit.ts`): plan edits, undo log, partial re-check.
- MCP server, VS Code tools and the gateway: `edit_feima_design_photo_book`; `prepare_feima_design_edit` refuses books with a pointer. Gateway guidance stays under its length limit.
- Skills: `feima-design-photo-book`, `feima-design-edit`; skill routing tests.
