---
name: feima-design-board
description: Think on a board with the user — brainstorms and affinity maps, retros, user flows, journey maps, sitemaps and mind maps, decision boards, plans, rough screens and mood boards — that both of you edit, then turn it into designs, a deck or a brief
argument_hint: what the board is for (e.g. "brainstorm onboarding ideas", "map the checkout flow", "retro for the launch")
placeholder: What should the board be for?
model_trigger: use whenever the user wants a whiteboard, a board, sticky notes, a brainstorm, an affinity map, a retro, a user flow or journey map, a sitemap or mind map, to sort or group ideas, to sketch rough screens on a board, or to plan before designing, even if they don't mention Feima Design; also when a board should become screens, a deck or a brief
hosted: full
---

Think on a board with the user: an open canvas you both edit, that stays the source when it becomes designs.

Request: {{brief}}

{{voice}}

<!-- claude-only -->
**In Claude**, Claude's own Whiteboard is the usual place for a whiteboard. Use this board when the user names Feima Design, or when the board is a step toward design work (screens, a flow to prototype, directions to vote on, a mood board for a design system), where its link to designs, checks and the preview is the point. Say in one line which board you used and why; the user can ask for the other.
<!-- /claude-only -->

## How to work on a board

- **Start it** with `create_feima_design_board` (a title and, in the same call, the first ops), then show it: `show_feima_design_artifact` where the host shows designs inline, else the preview. The user can add, move, edit, connect, colour and vote on things there while you work.
- **Change it** with `update_feima_design_board`, a batch at a time (one recipe step, one regroup). Read with `get_feima_design_board` first whenever the user may have touched it, and pass `sinceVersion` with the version you last saw: you get only what changed. Every update, move or remove carries the `rev` you read. If the batch is refused, the reply gives the elements as they are now: keep the user's change and send again.
- **Let the server do geometry.** Leave out x, y, w and h. Put things `in` a section, `near` another element, or run a `layout` op (`grid`, `row`, `column`, `flow`, `tree`, `timeline`) on a section. Never compute coordinates for a whole board.
- **Their words, not yours.** Write only what the user said or asked you to write. Don't fill a board with sample notes. When you add your own ideas, mark them (colour `purple`, or say "Agent:" first) so the user can tell them apart, and add a few, not dozens.
- **Respect what they did.** Don't move, recolour or rewrite the user's notes unless they asked. For a long job (sorting fifty notes), pass `claim` with the section you're working in so they see it, and `release: true` with your last batch.
- **"This" means the selection.** `get_feima_design_board` says what the user has selected or is looking at in the preview; take "these", "this group" or "here" to mean that.
- **Open questions.** When you need an answer you can guess, don't stop: put a section "Open questions" with a `text` per question, your guess in its `placeholder`, and go on. Read their answers next time.
- **Check before you say it's tidy.** `check_feima_design_artifact` on the board's index.html lists overlaps, cut-off words, crossing arrows and loose notes, each with a fix op.

## Recipes

A recipe is a structure, not a template: the sections and the layout, filled with the user's content.

- **Brainstorm and affinity map.** One section "Ideas" with `layout: grid`; one note per idea. To sort: `group` related notes into sections named for the theme (a short phrase), grid layout in each, colour per theme. Leave notes that fit nowhere in "Other".
- **Retro.** Three sections in a `row`: "Went well" (green), "Didn't go well" (pink), "Try next time" (blue); grid in each. Votes on "Try next time"; action items from the top votes.
- **User flow.** Shapes for steps (`rounded`), decisions (`diamond`, label the arrows "yes" / "no"), start and end (`pill`); arrows between them; `layout: flow` on a section, or `tree` for branching. One flow per page when there are several.
- **Journey map.** Sections in a `row`, one per stage; in each, a `column` of notes for doing, thinking, feeling (colour by feeling: green good, yellow neutral, pink pain) and an opportunity.
- **Sitemap or mind map.** The centre or home as a shape; children as shapes linked by arrows; `layout: tree`.
- **Decision board.** One section per option in a `row`, each with notes for pros (green), cons (pink) and cost; a vote round; a text "Decision" with what was chosen and why.
- **Plan.** A `timeline` section with a note per milestone (dates in the words), and a "Risks" section beside it.
- **Wireframe board.** One `sketch` per screen (plain HTML with layout classes: `flex`, `grid`, `grid-cols-2`, `gap-2`, `border`, `p-4`; no colours), arrows for the taps between screens, `layout: flow`.
- **Mood board.** `image` elements (files in the board folder or `data:` images) and notes on what each says, in a `grid` per theme; a text summary of the look in words a design system can use.

## Actions

- **Regroup**: move notes between sections or into new ones with `group`, then `layout` each section.
- **Summarise**: read the outline and write the summary in the chat, or as a `text` on the board if asked.
- **Find gaps**: say what is missing for the recipe (a stage with no pains, a decision branch with no end), and add placeholders only if asked.
- **Action items**: a section "Actions" with one note per action (owner and date in the words when known).
- **Count votes**: `get_feima_design_board` lists vote counts; report the top ones and offer to mark the winner.
- **Tidy**: run the check and send its fix ops; `layout` the sections that are messy.
- **Change form**: turn a list into a flow, a grid into a timeline: same elements, new layout; keep ids.

## From the board to designs

The board stays the source. A design made from a board records it, and a link card goes on the board beside the elements it came from.

- **Sketches into screens.** Read the sketches and the arrows between them (`get_feima_design_board` with their ids, `detail: "full"`); build each screen with the app-screens path (`prepare_feima_design_brief`, with the active design system) using the sketch as the layout and the arrows as the links of a screen flow. Register each with `metadata.board: { entryPath: <board>, elementIds: [<sketch id>] }`, then add a `link` card next to each sketch (`{ type: "link", design: <entry path> }`, `near` the sketch).
- **A deck or document.** `export_feima_design_artifact` with `format: "markdown"` gives the outline (sections as headings, notes as bullets, votes and open questions); pass it to `feima-design-deck-from-source` as the source.
- **A brief.** For any other design, the Markdown outline (or one section of it) is the brief for `prepare_feima_design_brief`.
- **Directions to vote on.** After `feima-design-explore`, put a `link` card per direction on a board in a `row` and ask the user to vote; the top vote is the pick. A showcase's designs go on a board the same way.
- **Comments.** Comments on the board are the user's notes. Each carries the element it is on (`board.elementId`, with its type and words) or a point (`board.x`, `board.y`) where something should go: make each change with `update_feima_design_board` and pass the comment ids in its `resolvedCommentIds`. Never edit the board's HTML; the next render replaces it.

If the board changes after a design was made from it, say so when you next read that design, and offer to update it; never update it on your own.

## Share and export

- PNG or PDF of the whole board: `export_feima_design_artifact`. SVG (one page or section) or the Markdown outline: `format: "svg"` or `"markdown"`, with `page` or `section`.
- **Live with other people** (a workshop, a retro, votes from the team): `share_feima_design_board` gives an edit link and a view link (look, vote and comment) that open in any browser with no account. Before the first share, tell the user in one line that the board goes to the Feima Design server while shared (and 7 days after the last activity). While shared, keep using `get_feima_design_board` and `update_feima_design_board`: they work on the room, and every read brings it back into the library with everyone's votes and comments (named by who wrote them). `viewOnly`, `rotate` and `people` are the owner's controls; `stop_sharing_feima_design_board` ends it and saves the room's last state as a version.
- A read-only snapshot link: `feima-design-publish` (the board's page as it is now).

## Bring boards in and take them out

- **From a file.** An `.excalidraw` or `.tldr` file, or Mermaid (a flowchart or mind map, in a `.mmd`/`.md` file or pasted): `import_feima_design_board` with `from` and `path` (or `content`). Mermaid has no positions, so the server lays it out. Hand-drawn diagrams the user wants to keep editing in Excalidraw take this route.
- **From a service, with your own connector.** Read the board with the connector you have (Miro's canvas tools, your Artifact tool for a Claude Whiteboard, Figma's `get_figjam`), then pass what you read as `content` with `from: "miro"`, `"claude-whiteboard"` or `"figjam"` and its address as `url`. The kit never signs in to those services. If there is no connector for it here, say which connector is needed and offer the file route instead.
- **Again, later.** Import the same source into the same board (`entryPath`) to update the elements that came from it in place; the user's other edits stay.
- **Out.** `export_feima_design_board` with `to`: `excalidraw` or `tldraw` writes a file that opens at excalidraw.com or tldraw.com; `mermaid` writes the flow; `miro`, `claude-whiteboard` and `figjam` return the content and the steps to put it there with your connector. For a board that came from that service, send back only the elements the reply lists as changed.
- Tell the user, in one line, anything the reply lists as changed shape or left out.
