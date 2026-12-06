Roadmap area: Professional workflows (second: Artifact management)

## Why

A board format and a canvas (add-board-format, add-board-canvas) give agents somewhere to think with people. What makes Claude Whiteboards feel good is the judgement on top: a brainstorm comes back as clusters, a plan as a timeline, a flow as boxes and arrows, open questions sit on the board with a guess, and a tidy-up actually tidies. The kit should teach the same judgement through a skill, and then do what no general whiteboard does: carry a board straight into designs (wireframes into app screens in the person's design system, a flow into linked screens) and bring designs back onto a board for the team to vote on. Depends on add-board-format; works best with add-board-canvas.

## What Changes

- **A board skill,** `feima-design-board`, in every plugin (Claude, Copilot, Codex, ChatGPT) and VS Code. It routes "whiteboard", "brainstorm", "retro", "mind map", "journey map", "user flow", "sitemap", "affinity map", "kickoff board" and "mood board" asks to a board, and follows the board etiquette: claim first, read before changing, write only what changes, keep the person's grouping and words, move neighbours rather than overlap, and put guesses on the board as open questions.
- **Recipes,** each a starting structure the agent fills with the person's content through layout ops (no fixed templates with lorem text):
  - Brainstorm and affinity map: notes, then sections by theme with a one-line takeaway each.
  - Retro: went well, to improve, actions, with owners as text and dot votes.
  - User flow: steps as shapes on a flow layout, decisions as diamonds, arrows labelled with the action.
  - Journey map: stages as columns, rows for doing, thinking, feeling and opportunities.
  - Sitemap and mind map: tree layouts.
  - Decision board: options side by side with for and against, or a 2x2 with labelled axes.
  - Plan: a timeline with time as distance, milestones on top, dependencies as arrows.
  - Wireframe board: rough screens as `sketch` elements joined by arrows that name the action.
  - Mood board: images, colour swatches and type specimens from a design system, grouped by feeling.
- **Board actions** the skill knows by name: regroup by theme, summarise under the title, find gaps between steps, draft action items, count votes, tidy (fix check findings with the fewest moves), and turn a section into another form (a list into a flow, notes into a table).
- **Board to design.** "Make this into screens" turns a wireframe board's sketches into app screens with the active design system and keeps the arrows as the flow (app-screens and screen-flows); "make a deck from this board" exports the Markdown outline into deck-from-source; any board can become the brief for `prepare_feima_design_brief`. Each design made from a board gets a `link` card back on the board beside its source, and its manifest records the board and element ids it came from.
- **Design to board.** "Put the directions on a board" places each exploration direction or showcase design as a `link` card with a thumbnail in its own section, with an open question ("Which one, and why?") and dot votes. Reading the board back turns votes into a direction pick and board comments into the design's comments.
- **Host routing.** In ChatGPT, Codex, Copilot, VS Code and Cursor, whiteboard asks go to the kit board. In Claude, where the host has its own whiteboard, the kit board is used when the ask names Feima Design or leads into design work (wireframes, flows, app screens, mood boards, design review), and plain brainstorms are left to the host.
- **Catalogue tidy.** `wireframe-sketch` and `frame-flowchart-sticky` stop triggering on "whiteboard"; `hand-drawn-diagrams` points to the board skill and to the Excalidraw import in add-board-bridge.

## Capabilities

### New Capabilities
- `board-recipes`: the board skill, its recipes and actions, board-to-design and design-to-board, and host routing.

### Modified Capabilities
None. App screens, screen flows, explorations and deck-from-source are used as they are; the links between a design and its board are manifest metadata stated in the new capability.

## Impact

- `packages/content`: new skill `feima-design-board` with recipe references; trigger changes in `wireframe-sketch`, `frame-flowchart-sticky`, `hand-drawn-diagrams`; overview skill routing region (guarded by the routing test).
- Plugins: the skill copied into `claude-plugin-local`, `claude-plugin`, `copilot-plugin`, `codex`, `chatgpt-plugin`; VS Code skill list.
- `packages/core`: manifest `metadata.board` (`{ boardId, elementIds }`) on designs made from a board; vote-to-pick and comment import from a board.
- Evals: three board briefs (brainstorm, user flow to screens, directions vote) scored on structure, layout check findings and design follow-through.
- Docs: Boards guide (recipes), skills list, CHANGELOG, roadmap.
- Effort: about 1 week.
