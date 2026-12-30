## Why

Wave 1 gave the gallery 17 gallery-grade posters, social sets and sites, and the gates (check, critic, Iven's panel score) now work end to end. Iven asked on 24 December 2026 to grow the pool next, using Canva's template categories as the map of what people want and Canva's designs as inspiration.

Of Canva's 24 browse categories, our visible examples cover 7 well, 4 in part and 13 not at all: no invitations, greeting cards, business cards, certificates, flyers, calendars, worksheets, letters, photo collages or brochures, and only one weak résumé and invoice. The coverage map and choices are in the plan doc ([wave 2 plan](https://claude.ai/artifact/FebC6VtcgMDsfaRst4kiaJ)).

## What Changes

- **18 new gallery-grade examples in three batches of six**, each built with the kit's own skills from a written brief (`briefs.md`), passing the three gates and carrying `gallery-grade.json` and `IMAGES.md`:
  - **Batch A, print for life events:** wedding invitation set (card + RSVP), kid's birthday invitation, holiday greeting card (front and inside), business card set (front and back), course certificate, open home flyer.
  - **Batch B, office and school:** résumé, letterhead with a letter, invoice bound from sample data, kids' maths worksheet, 2027 calendar (cover + 12 months), infographic.
  - **Batch C, social and marketing:** Instagram Story set, Facebook post with event cover, photo collage, tri-fold brochure, email newsletter, seed pitch deck.
- **Canva as inspiration, not source.** Each brief names two colours and one style word, as Canva's template titles do, and a batch spreads across styles (minimalist, elegant, playful, vintage, illustrative, bold, retro, cute). Layouts and copy are our own; no Canva template is copied or traced.
- **Four new print sizes** the batch needs: A4 landscape and US Letter landscape (certificate), a 5×7 in card (invitation), and general A4 and US Letter tri-fold brochures that reuse the folded-panel layout of the menu tri-folds.
- **Replacements.** The résumé replaces `resume-modern`, the invoice replaces `invoice`, the newsletter replaces `email-marketing`. The others fill empty categories.
- **Images.** Figma AI images for places, objects and products; CC0 or public-domain photos from Wikimedia Commons for real places; drawn type, pattern and line art where a photo isn't needed. People-centred photos are avoided (the AI tool turns them into illustrations).

Not in this change: presentations as a category (wave 3, decks, briefed separately for ChatGPT and Codex), videos, whiteboards, wallpapers and T-shirts.

## Capabilities

### New Capabilities
- `flagship-examples-wave-2`: the 18 wave 2 examples, their sets, images and the upstream examples they replace.

### Modified Capabilities
- `poster-formats`: adds landscape A4 and Letter, a 5×7 in card, and A4 and Letter tri-fold brochures.

## Impact

- `packages/content/local/examples/gallery-<kind>-<name>/` for 18 examples.
- `packages/content/local/example-tiers.json`: three `replaces` entries.
- `packages/core/src/poster/formats.ts` and its tests: five new formats.
- Package size: at most 400 KB of images per example, about 4 MB for the wave (many need no photos).
- Depends on add-gallery-grade-bar and add-flagship-examples-wave-1 (both merged).
