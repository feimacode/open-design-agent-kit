Roadmap area: Professional workflows (second: Design quality and steering)

## Why

The board preview audit (8 December 2026) found two issues in what agents write rather than in the canvas:

- Field names an agent is likely to guess are kept without a word. `fill: "pink"` (the field is `color`) and `parent: "$s1"` (the field is `section`) were accepted. The notes came out yellow and outside their sections, and the reply had no note. Agents can't see the rendered board, so the colour or grouping they meant just disappears.
- Arrows between notes in two sections were routed along the top edge, across the section titles, with the label sitting on a section border.

## What Changes

- **Notes for unknown fields.** `applyOps` adds a note for every field an element type doesn't use, naming the likely field when there is one: `fill`, `colour`, `background` → `color`; `parent`, `in`, `group` → `section`; `label` on a note → `text`; `url`, `link` → `href`. The field is still kept as written (round trips through the bridge rely on that). `create_feima_design_board` and `update_feima_design_board` show the notes.
- **Section title band is out of bounds for arrows.** The router treats each section's title band (its top 40 px) as an obstacle for arrows that don't start or end in that section, and places labels off section borders.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `board-format`: unknown-field notes and arrow routing around section titles (added requirements).

## Impact

- `packages/core/src/board/ops.ts`, `schema.ts`: known fields per type, the likely-field table, notes.
- `packages/core/src/board/layout.ts`: section title bands as obstacles; label placement.
- Tests: notes for the listed guesses; a route between two sections that stays out of the title bands.
