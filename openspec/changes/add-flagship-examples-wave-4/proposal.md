## Why

Waves 1 and 2 gave the gallery 35 gallery-grade examples across posters, social posts, sites, life-event print, office and school pieces, and marketing. Wave 3 (decks) runs separately in ChatGPT and Codex. Iven asked on 25 December 2026 for more waves.

Canva's template categories still have gaps we don't cover: small print goods (gift vouchers, tickets, labels, bookmarks, postcards, recipe cards), covers and channel art (ebook and podcast covers, Pinterest pins, profile headers, display ads, shop images), and longer documents and planning pages (reports, proposals, media kits, planners, timelines, app screens). The kit already has the formats for most of these, but no example shows them.

## What Changes

- **18 new gallery-grade examples in three batches of six**, each built with the kit's own skills from a written brief (`briefs.md`), passing the three gates (check, critic ship with appeal 4 or more, Iven's panel score of 4 or more) and carrying `gallery-grade.json` and `IMAGES.md`:
  - **Batch A, small print goods:** gift voucher (front and back), event ticket set, jar label set, bookmark set, travel postcard (front and back), recipe card.
  - **Batch B, covers and channel art:** ebook cover, podcast cover, Pinterest pin set, creator header set (X header, LinkedIn banner, YouTube banner), display ad set (four standard sizes), shop image pack (banner and product images).
  - **Batch C, documents and planning:** annual impact report, business proposal, creator media kit, weekly planner, project roadmap, mobile app screens.
- **Warm palettes and real brand marks.** Iven's wave 2 scores asked for warm colour and a designed logo on brand pieces, so every brand piece gets its own drawn mark and briefs favour warm palettes.
- **Three new print sizes:** an event ticket (2×5.5 in, with a tear-off stub), a bookmark (2×6 in) and a landscape DL card (210×99 mm) for vouchers.
- **Canva as inspiration, not source.** Layouts and copy are our own; no Canva template is copied or traced.
- **Replacements** where an upstream example covers the same ground weakly; the list is settled when each example is built and recorded in `example-tiers.json`.

Wave 5 (outlined in `briefs.md`, proposed separately once wave 4 lands): education, more events, and more web pages.

## Capabilities

### New Capabilities
- `flagship-examples-wave-4`: the 18 wave 4 examples, their sets, images and any upstream examples they replace.

### Modified Capabilities
- `poster-formats`: adds an event ticket, a bookmark and a DL card.

## Impact

- `packages/content/local/examples/gallery-<kind>-<name>/` for 18 examples.
- `packages/content/local/example-tiers.json`: `replaces` entries where they apply.
- `packages/core/src/poster/formats.ts` and its tests, `docs/reference/tools.md`, `docs/guides/posters.md`: two new formats.
- Package size: at most 400 KB of images per example; many need no photos.
- Depends on add-flagship-examples-wave-2 (merged).
