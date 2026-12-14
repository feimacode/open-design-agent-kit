# Present a deck

Every deck can be presented straight from the preview, whatever template it uses. No export to PowerPoint or PDF is needed.

## Present

Open the deck in the [browser preview](browser-preview.md) and click **Present** (or press `P`). The deck fills the screen one slide at a time, and a **presenter view** opens in a second window with:

- the current and next slide,
- the slide's speaker notes,
- time on this slide against its estimate, elapsed time, the estimated total and a clock,
- Back, Next, Blank, Rehearse, Phone remote and End.

Move the presenter window to your laptop screen and the deck window to the projector. If the browser blocks the second window, the notes open in a drawer beside the slide instead (toggle with `N`).

In Claude Desktop's or ChatGPT's inline preview and in VS Code, **Present** shows the deck in place, full screen where the app allows it, with the notes drawer.

| Key | Does |
|---|---|
| → Space PageDown, or click | Next slide |
| ← PageUp | Previous slide |
| Home / End | First / last slide |
| B or . | Blank the screen, and back |
| 1–9 | Start a countdown of that many minutes; 0 stops it |
| N | Notes drawer |
| Esc | End |

Builds and interaction moments on a slide play as they do in the design. Notes never show on the audience's screen.

## Speaker notes

Notes are `<aside class="notes">` (or `.speaker-notes`) inside each slide. Ask your agent to write them; PowerPoint exports carry the same notes.

## Time estimate and rehearsal

Until you rehearse, each slide is estimated at 40 seconds plus about 0.4 seconds for every word on the slide and in its notes, between 20 seconds and 4 minutes. Press **Rehearse**, go through the deck, then press it again or End: the time on each slide is saved in the deck's manifest (`metadata.rehearsal`), estimates use it from then on, and `get_feima_design_artifact` tells your agent which slides ran long.

## Phone remote and follow-along link

Press **Phone remote** and scan the QR code with your phone: Next and Back on the phone move the slides, and the phone shows the timer and the slide's notes. It works on any network, because it goes through a short-lived room on the Feima Design server ([`OPEN_DESIGN_ROOMS_URL`](../reference/settings-and-env.md#open_design_rooms_url)). The second QR code is a **follow-along** link for people watching remotely: it shows the slide number and lets them send reactions, which pop up briefly for you.

The room holds only the slide number, the slide count, the timer start, the current slide's title and, for the phone remote only, its notes. The deck's files never leave your computer. The room closes when you end the presentation, or after 4 hours.
