## Context

Preflight runs in the export browser and returns `{ check, severity, message, selector?, card?, row? }` findings (export-preflight spec). Checks include `safe-area`, `bleed-size`, `card-size`, `min-type`, `image-ppi` and `qr`. Photo books and menus have their own print checks (`photobook/print.ts`, `menu/print.ts`). Comments already carry selectors and become agent work through Send to agent.

## Decisions

### Fixes are proposals the agent applies

A finding's fix is a short instruction with a target selector (for example "extend the background of `.hero` to the card edge"). The person approves it in the proof view; it becomes a comment the agent addresses and then reruns the proof. The kit does not rewrite the HTML itself: designs are agent-written, and an automatic fix that moves text can break the layout elsewhere. Book and menu fixes go through their own tools (`edit_feima_design_photo_book`, `edit_feima_design_menu`).

### Decisions are remembered by fingerprint

Ignore stores `{ check, selector, page, textHash }` in the proof record. The same finding on the same element doesn't reappear unless the element's text or size changed.

### Proofreading flags, never edits

Names, dates, emails, phone numbers, URLs and handles are extracted and compared to the brief, the design system's brand facts and each other (a date with the wrong weekday, an email domain that differs from the site). Mismatches are `info` findings for a person to confirm.

### Proof PDF at true size

Pages print at 100% on A4 or Letter when they fit with marks. A larger piece is tiled with overlap marks if under 4 tiles, otherwise scaled with the scale printed in the label, so the person knows type size can't be judged from it.

## Open questions

1. Should the print export refuse to run without an approved proof, or only warn? Proposed: warn.
