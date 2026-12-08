## 1. Present mode

- [x] 1.1 `preview/present/runner.ts`: slides from export selectors, protocol or fallback navigation, steps and moments, template presenter chrome hidden
- [x] 1.2 Present button in the browser preview, MCP App fullscreen and VS Code for `deck` designs
- [x] 1.3 Keyboard, click and touch navigation; `B` blank; 1 to 9 countdown

## 2. Presenter window

- [x] 2.1 Current, next, notes, elapsed, estimate, clock; `BroadcastChannel` state
- [x] 2.2 In-place notes drawer where a second window can't open
- [x] 2.3 Time estimate from words; target duration from the brief

## 3. Remote and follow-along

- [x] 3.1 Gateway `present` room type (slide, step, timer, reactions), 4-hour limit, closed on exit
- [x] 3.2 Phone remote page and QR code
- [ ] 3.3 Follow-along view link: position and reactions; slides only with an existing share link

## 4. Rehearse and agent side

- [x] 4.1 Rehearse mode writes `metadata.rehearsal` (seconds per slide, date)
- [x] 4.2 `get_feima_design_artifact`: notes coverage, rehearsal timings, long slides
- [x] 4.3 Deck skill and craft: notes in `aside.notes`, never on the slide

## 5. Docs and checks

- [x] 5.1 Guide, CHANGELOG, ROADMAP Shipped
- [ ] 5.2 Live check: a vendored template deck and a plain kit deck, presenter on a laptop, remote from a phone on mobile data

## Notes from implementation

- 1.1: plain decks get a stylesheet that shows one slide, fixed and scaled to the window; decks with a `<deck-stage>` runtime are driven with `od:slide` messages. The bridge sends keys, clicks and swipes to the preview, which owns the slide number.
- 2.3: the target duration from the brief is not read yet; the total shows the estimate only.
- 3.1: present rooms are in memory on the gateway (`/present`, `/p/<link>/`), separate from board rooms. The phone remote and follow link run from the browser preview only (the inline preview and VS Code have no remote).
- 3.3: the follow-along link shows the slide number and reactions; showing slides through an existing share link is not built.
- 4.1: rehearsals save from the browser preview and VS Code; the inline preview tells the person to rehearse in the browser preview.
- 5.1: ROADMAP Shipped is updated with the other three changes in the same PR.
