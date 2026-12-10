Roadmap area: Professional workflows (second: Artifact management)

## Why

Decks are one of the kit's most used outputs, and a deck ends up being presented. Today the kit can make, check and export a deck, but presenting it depends on the template: a few vendored templates have their own presenter mode and keyboard runtime, most have none, and the browser preview shows a deck as a scrolling page. People export to PowerPoint or PDF just to present.

Canva's presenting is a reason people stay in Canva: one click to present, a presenter view with notes, the next slide and a timer, a phone as a remote, and a link the audience can follow ([Canva Presentations](https://www.canva.com/newsroom/news/new-canva-presentations-features/), September 2026 update adding an estimated timer). The Canva survey (8 December 2026) ranked this second, after design views.

## What Changes

- **Present any deck.** A Present button in the browser preview, the MCP App's fullscreen view and VS Code for every `deck` design, whatever its template. Full screen, one slide at a time, keyboard and click navigation, using the same slide detection export uses (`<deck-stage>`, `.slide` and friends). Builds and moments on a slide play as they do in the design.
- **Presenter window.** Opens beside the audience window: current and next slide, the slide's notes (`aside.notes`, `.speaker-notes`, already read by deck export), elapsed time, a per-slide and total time estimate from word count and notes, and a clock. Notes never show in the audience window.
- **Phone remote.** A QR code in the presenter window opens a remote page on a phone: next, back, notes and timer. It goes through a short-lived room on the gateway, reusing the board rooms' transport (`OPEN_DESIGN_ROOMS_URL`), so it works from a laptop behind NAT. Off unless asked; rooms close when presenting ends or after 4 hours.
- **Follow-along link (optional).** The same room can give a view link that follows the presenter's slide, for remote audiences, with emoji reactions shown briefly to the presenter.
- **Small extras, optional:** number keys 1 to 9 start a visible countdown; `B` blanks the screen. No sound effects.
- **Rehearse.** A rehearse mode records time per slide and writes it to the deck's manifest, so the estimate uses real timings next time and the agent can say which slides run long.
- **Agent side.** The deck skill tells the agent to put speaker notes in `aside.notes` (never on the slide), and `get_feima_design_artifact` reports notes coverage and rehearsal timings.

Not in this change: recording video of the presenter, audience Q&A, editing slides while presenting.

## Capabilities

### New Capabilities
- `deck-presenting`: present mode, presenter window, remote, follow-along link, rehearsal timings.

### Modified Capabilities
None.

## Impact

- **packages/core**: new `preview/present/` (slide runner reusing `export/deck/selectors.ts`, presenter window, timing estimate), shell, MCP App and VS Code entry points, manifest `metadata.rehearsal`.
- **packages/mcp-gateway**: a `present` room type beside board rooms (state is slide index, timer and reactions; no design files uploaded).
- **packages/content**: deck skill and craft notes on speaker notes.
- **docs**: present a deck guide, CHANGELOG, ROADMAP.
- No new dependencies. QR codes use the kit's existing QR generator.
