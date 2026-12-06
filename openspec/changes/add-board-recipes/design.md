## Context

Skills route clear requests straight to a task skill with no opening questions (skill-routing, 3 Dec 2026). App screens, screen flows, explorations, the showcase and deck-from-source already exist. Boards come from add-board-format, with layout ops that do the geometry, and the canvas from add-board-canvas.

## Decisions

### Recipes are structures, not templates

A template with placeholder notes gives a board that looks filled before the person has said anything, and the agent then edits placeholder text. A recipe instead names the sections and the layout op (grid, flow, tree, timeline, columns) and how content maps onto them; the agent writes only the person's content. This also keeps every board in the person's language.

### The board stays the source when it becomes a design

A design made from a board records `metadata.board: { boardId, elementIds }`, and a `link` card goes on the board beside the source elements. When the board changes later, reading the design shows "source changed on the board since this was made", so the person can choose to update the design. Nothing updates on its own.

### Sketches become screens through the existing app-screens path

`sketch` elements are HTML with layout classes, the same shape the wireframe templates use. "Make these into screens" passes each sketch's structure and the arrows between them to app-screens and screen-flows as the brief, with the active design system. No new generation path.

### In Claude, the kit does not take over every whiteboard ask

Claude routes whiteboard, brainstorm and retro asks to its own Whiteboard type. Intercepting all of them would compete with the host and surprise people. The kit board is used in Claude when the ask names the kit, or when the board is a step toward design work, where the kit's link to screens, design systems and checks is the point. Elsewhere the kit board is the default, since those hosts have no board of their own.

## Risks / Trade-offs

- **Two whiteboards in Claude** can confuse. The skill says which it used and why in one line, and the person can ask for the other.
- **Recipe sprawl.** Nine recipes at first; new ones only from user requests.

## Open Questions

- In Claude, should the kit board be the default for every whiteboard ask when the plugin is installed? Proposed: no, as above; revisit after the live checks.
