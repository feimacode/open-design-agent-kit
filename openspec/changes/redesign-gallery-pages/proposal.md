## Why

The gallery's landing page showed two buttons and no designs, so a visitor had to pick between "Design systems" and "Examples" before seeing anything. A design's page gave a third of its width to a stack of instruction boxes, so a poster was cropped and most of the page below it stayed empty. People come to look at designs; design systems matter, but not at the same level.

Canva's template pages are the reference: search and types at the top, whole templates in rows straight away, and a template page led by a large picture with one main button.

## What Changes

- **The home page is the grid of designs.** A search box, a row of types (presentations, posters, social posts and so on) and the designs themselves, each shown whole at its own shape. The first 48 show, then **Show all**.
- **Design systems move to second place:** a row under the designs, and a link in the header. Their hub and pages stay.
- **A new order:** designs the panel scored 5 and featured ones first, with the types taking turns, so the first screen shows the range.
- **A design's page uses the whole width.** Title and actions are in one bar, the design fills the space under it, and its summary, brief and files sit below. Each kind gets a fitting view: every card or printed side as a sharp picture, slides and films scaled whole, web pages live across the full width.
- **One main action, Remix.** Its prompt, and **Put it in Claude**, open in a panel over the page instead of a permanent sidebar.
- **More like this** under each design and design system.
- `gallery.json` gives each example its `type`, and the examples hub takes `#type=`.

Every existing address keeps working, including `examples/`, `#tag=`, `#q=`, `#pick=`, `#claude` and the compare page.

## Capabilities

### New Capabilities

- `gallery-pages`: what the gallery's home page and design pages show, and in what order.

### Modified Capabilities

None.

## Impact

- `scripts/build-gallery.ts`, `scripts/galleryDesigns.ts` (new: types, order, picture shapes), `scripts/galleryPublic.ts` (link previews of tall designs show the whole design)
- `scripts/test/gallery.test.mjs`, `gallery/README.md`, `docs/guides/remix-and-gallery.md`
- The site grows by the pictures of cards and printed sides.
