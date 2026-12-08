## Context

Deck export already knows how to find slides in any template (`export/deck/selectors.ts`, `deckStageFallback.ts`) and how to read notes (`NOTES_SELECTOR`). Some vendored templates ship their own `deck-stage.js` runtime with keyboard navigation and a presenter mode; the kit does not use or control those. Board sharing added gateway rooms with edit and view tokens, an event stream and short-lived anonymous use (add-board-sharing).

## Decisions

### Drive the deck from outside, through the deck protocol

The presenter shows the design in an iframe and moves between slides with the `od:slide-state` deck protocol where a runtime supports it, else by showing one slide at a time with the fallback element's `data-od-deck-active`. A template's own presenter mode is hidden in present mode so there is one presenter view, not two.

### Two windows, one state

The presenter window opens the audience window with `window.open` (the browser preview) or presents in place with a notes drawer (MCP App inline view and VS Code, which can't open a second display window). Both windows read one state object: slide, step, start time. A `BroadcastChannel` keeps them in step locally.

### Remote and follow-along through rooms, not a local port

| Option | Why not (or why) |
|---|---|
| Phone connects to the laptop's preview server | Needs the same network and an open port; fails on most office and venue Wi-Fi. |
| **Gateway room** (chosen) | Already built for boards; works anywhere; the room holds only slide index, timer and reactions. |

The room never receives the deck's files. The follow-along view link shows slides only if the presenter also publishes the deck (an existing share link); otherwise it shows "Slide 4 of 12" and reactions only. This keeps private decks private.

### Time estimate

Estimated seconds per slide = 40 + 0.4 × words on the slide + 0.4 × words in notes (≈150 words a minute), clamped to 20 to 240 seconds, until a rehearsal records real times. The total shows against a target duration if the brief gave one.

## Risks

- Templates with their own runtimes may fight the presenter for key events. The presenter captures keys at the outer document and the iframe gets `inert` for keys during present mode.
- Opening a second window can be blocked; fall back to the in-place notes drawer with a message.

## Open questions

1. Should present mode be available in the hosted gateway's viewer (web users without a local preview), or local hosts first? Proposed: local first, hosted viewer in a follow-up.
2. Keep reactions, or leave the follow-along link as slide position only?
