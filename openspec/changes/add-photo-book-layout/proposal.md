## Why

On 3 December 2026 we looked at whether photo albums suit AI design or old-style template tools. The answer was a hybrid. A photo book is 20 to 100 pages that must share one look, and it has strict print rules: bleed, nothing important in the fold, enough pixels for every printed photo, page counts in fixed steps. If an agent hand-writes HTML for every page, the style drifts, it gets slow, and it breaks those rules. Pure template tools (Mixbook, Google Photos books) already do auto-fill for free, so copying them would add nothing.

The kit's edge is the choosing and the style: which photos tell the story, in what order, which ones get a full page, what the captions say, and a design system that makes the book look like the person and not like a template. So the AI writes a **plan**, a fixed set of **spread layouts** places the photos, and the kit's **checks** enforce the print rules.

This change depends on add-photo-intake for the photos.

## What Changes

- **Photo book formats.** New print formats with `book: true`: square 20 cm, square 30 cm, square 8 in, square 12 in, landscape 11×8.5 in, portrait A4 and portrait 8.5×11 in. Each one has a trim size, bleed, safe inset and gutter (the inside margin by the fold). Page-count rules (minimum, maximum, step) belong to the printer's profile (add-photo-book-print). Formats only carry defaults: 20 to 100 pages in steps of 2.
- **Spread layouts.** A small library of slot layouts in `packages/content/local/photo-book-layouts/`, about 24 to start. Each is a spread (two facing pages) or a single page with named slots for photos and text:
  - one photo across the spread
  - one photo per page
  - 2, 3, 4 and 6 photos
  - a hero photo with 2 small ones
  - a photo with a text block
  - chapter opener, quote page, map or date page, title page and closing page

  Slots carry an aspect ratio, a minimum print size and whether they may cross the fold. Layouts take colours, fonts and spacing from the active design system's tokens, so one layout looks different in each style.
- **The album plan.** The agent writes `album.json`: book format, design system, chapters, and for each spread the layout id, a photo number per slot with an optional focal point, and the text for text slots (title, captions, dates, quotes). The plan is the only thing the agent writes. It does not write page HTML.
- **`render_feima_design_photo_book`.** It builds the book from the plan into a normal artifact: one HTML file with every page at trim plus bleed, photos cropped to their slots around the focal point (centre when there's none), and a spread view for the preview. Re-rendering after a plan edit changes only the spreads that changed.
- **Photo book checks.** `check_feima_design_artifact` gets book findings:
  - **resolution:** each photo's effective dpi in its slot (error under 150, warning under 250)
  - **fold:** a focal point or a face-sized area within the gutter on a slot that crosses the fold
  - **crop:** more than 40% of a photo cropped away, or the focal point too close to the trim
  - **pages:** a page count outside the format's or printer's rules, or not a whole step
  - **text:** text outside the safe area, or captions that overflow
  - **repeats:** the same photo twice, a duplicate group used twice, or the same layout three spreads in a row
  - **pacing:** a chapter with no hero photo
  - **look:** the critic sees spread screenshots, not single pages
- **Recipe `feima-design-photo-book`.** The skill:
  1. Asks the occasion, where the photos are (see add-photo-intake), the book size or printer, a rough page count and a style.
  2. Imports the photos and looks at the contact sheets.
  3. Proposes a story outline (chapters, about how many photos each, which photos are the heroes) for the user to approve.
  4. Writes the plan, renders, checks and shows a flip-through preview.

  Clear requests go straight in, as the skill routing rules already say.
- **Steering a book.** Plan-level edits through `prepare_feima_design_edit`'s scope: swap a photo, change a spread's layout, move a photo to another chapter, make a chapter quieter or busier. Each edit re-checks only the spreads it touched.

Not in this change: free-form AI pages inside a book (a later option for chapter openers), face detection (focal points come from the agent or the centre), photo retouching, calendars and wall art (same engine, later).

## Capabilities

### New Capabilities
- `photo-book-layout`: book formats, the spread layout library, the album plan, rendering and book checks.

### Modified Capabilities
- `poster-formats`: book formats with gutter and page-count defaults.
- `artifact-visual-check`: book findings and spread screenshots for the critic.

## Impact

- `packages/core/src/poster/formats.ts`: `book`, `gutter`, page-count defaults.
- `packages/core/src/photobook/` (new): plan schema and validation, layout loader, renderer, book checks.
- `packages/content/local/photo-book-layouts/` (new) plus a content guard (slot shapes inside the page, gutter-crossing slots marked, every layout renders with every design system without overflow).
- MCP and VS Code tools: `render_feima_design_photo_book`. The new recipe skill goes in all plugin packages, and the skill routing tests get updated.
- Preview: a spread view (two pages side by side with the fold marked) in the viewer and the hosted viewer.
- Roadmap: a new item under Professional workflows, Next.
