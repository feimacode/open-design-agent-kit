## Context

The kit already moves work between services through the agent rather than its own credentials: Claude artifact import (the agent reads the artifact, the kit converts it), Figma and Canva design systems (the agent calls the host's connector). Miro's MCP server exposes its canvas as an SVG dialect (`canvas_read_as_svg`, `canvas_create_from_svg`, `canvas_update_from_svg` matched on `data-miro-id`). Claude Whiteboards keep content in the artifact's database as `board/meta` and `elements/<id>` documents with version pins. Figma's connector offers `get_figjam` and `generate_diagram`.

## Decisions

### The agent carries connector data; the kit only converts

| Option | Why not (or why) |
|---|---|
| Kit-held OAuth to Miro and Figma | Secrets, token storage and app reviews for each service, and the gateway would hold third-party tokens. |
| **The agent calls its host's connector; the kit maps** (chosen) | No credentials in the kit; works wherever the host has the connector; same pattern as Claude artifact import. |

### Files are handled fully by the kit

Excalidraw and tldraw files are open JSON formats, so the kit reads and writes them directly. That gives every host, even without connectors, a way in and out, and lets someone open a kit board in excalidraw.com or tldraw.com.

### Losses are reported, never hidden

Every mapper returns `{ board, notCarried: [{ elementId, reason }] }`. Examples: Excalidraw has no sections, so a kit section becomes a frame; Miro kanban columns become sections of notes; tldraw freehand strokes become `drawing` elements. The reply lists what changed shape and what was left out.

### Round trips by source id

Imported elements keep `extra.source = { service, id }`. A re-import matches on it and updates in place. An export back to the same board sends only elements whose `rev` changed since the import, using the target's update path where one exists, and adds new ones.

## Risks / Trade-offs

- **Formats change** (Miro's SVG dialect and Claude's Whiteboard elements are recent and owned by others). Mappers are versioned and fixture-tested; the skill tells the agent to read the target's own authoring guidance (`canvas_get_canvas_composer_skill`, the Whiteboard type's instructions) before writing.
- **No live probes yet.** The fixtures are hand-made until a live board is read in each service, as with Claude artifact import.

## Open Questions

- Which connector should be probed first? Proposed: Miro, since it reaches ChatGPT, Codex and Copilot users.
