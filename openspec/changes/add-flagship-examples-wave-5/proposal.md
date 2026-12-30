## Why

Waves 1, 2 and 4 gave the gallery 53 gallery-grade examples, and wave 3 adds eight decks from ChatGPT and Codex (PR #364). Iven asked on 25 December 2026 for more waves.

The wave 4 plan outlined wave 5: three Canva template categories we still don't cover. Education (lesson plans, timetables, flashcards, name tags, school posters), the rest of the event cycle (save-the-dates, programmes, seating charts, shower invitations, thank-you cards, agendas), and the common web pages that are missing (restaurant, event, studio portfolio, product page, blog article, coming soon).

## What Changes

- **18 new gallery-grade examples in three batches of six**, each built with the kit's own skills from a written brief (`briefs.md`), passing the three gates (check, critic ship with appeal 4 or more, Iven's panel score of 4 or more) and carrying `gallery-grade.json` and `IMAGES.md`:
  - **Batch A, education:** lesson plan, class timetable, flashcard set (fronts and backs), name tag set, science fair poster, reading log.
  - **Batch B, events:** save-the-date (front and back), wedding programme, seating chart, baby shower invitation, thank-you card (front and inside), community day agenda.
  - **Batch C, web pages:** restaurant site, festival landing page, architecture studio portfolio, product page, blog article, coming-soon page.
- **Two new print sizes:** a flashcard (5×3 in index card) and a name badge (4×3 in, the common badge-holder insert).
- **A yearbook page is dropped from the outline.** A yearbook is made of portraits, and our image tools turn people-centred photos into illustrations; a reading log takes its place.
- **Lessons kept from earlier waves:** warm palettes, a drawn mark for every brand, and photos of places and objects rather than people.
- **Lessons from the wave 3 review:** every example gets its own layout (no shared template recoloured) and real web fonts.
- **Canva as inspiration, not source.** Layouts and copy are our own; no Canva template is copied or traced.
- **Replacements** where an upstream example covers the same ground weakly, settled as each example is built and recorded in `example-tiers.json`.

## Capabilities

### New Capabilities
- `flagship-examples-wave-5`: the 18 wave 5 examples, their sets, images and any upstream examples they replace.

### Modified Capabilities
- `poster-formats`: adds a flashcard and a name badge.

## Impact

- `packages/content/local/examples/gallery-<kind>-<name>/` for 18 examples.
- `packages/content/local/example-tiers.json`: `replaces` entries where they apply.
- `packages/core/src/poster/formats.ts` and its tests, `docs/reference/tools.md`, `docs/guides/posters.md`: two new formats.
- Package size: at most 400 KB of images per example; many need no photos.
- Depends on add-flagship-examples-wave-4 (merged).
