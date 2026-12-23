## Why

The example audit of 23 December 2026 ([plan](https://claude.ai/artifact/WvGD14TpNYkLKyxugHRNJN)) found that the kit's own checks catch broken examples, but nothing says what a good one is. The examples that pass the check still read as type on a flat or gradient fill: 10 of 199 use any picture, many sit on near-black or cream with one accent, and landing pages are one screen tall. A designer browsing a gallery judges colour, light and imagery first, and Canva's library sets the expectation: pictures first, photos tuned to belong together, a full range from light to dark, a lead colour with tints, layered depth, and pieces that come as sets.

Today the critic has no area for visual appeal, the check measures no light range or palette harmony, and nothing records why an example is in the gallery. Phase 3 of the plan rebuilds 24 flagship examples; they need a bar written down first, so "good enough" is decided once and checked every time.

This is phase 2 of the overhaul plan.

## What Changes

- **Gallery grade.** A written bar for featured and new examples, as three gates in order: (1) the check passes with no errors and no contrast warnings at the example's real size, with no remote file needed to render; (2) the critic returns `ship` with a visual-appeal score of 4 of 5 or more; (3) the panel scores it 4 of 5 or more on "I'd show this to a client as is". Per Iven's decision the panel is Iven alone for now. Each gallery-grade example carries `gallery-grade.json`: the brief, the check run summary, the critic's verdict and score, the panel score, the date and the kit version.
- **Content rules** for gallery-grade examples: a believable made-up client (never Feima Design, Open Design or HTML Anything as the subject), a `lang` tag with English first, and complete pieces per kind (a landing page of five sections or more at desktop and phone; a deck of eight slides or more with a chart and an image slide; a poster at print size with bleed plus a social crop; a social post as a set of post, story and banner). A content lint in the sync enforces the word list and the minimums it can measure.
- **Imagery.** Visual kinds (posters, social posts, landing pages and prototypes, menus, deck title and section slides) carry real imagery. Per Iven's decision, images come from both public-domain or CC0 photos (for real scenes: food, places, people) and AI-generated images (for on-brand specifics). Every image is listed in the example's `IMAGES.md` with its source, licence, or the model and prompt that made it. Images in one design share one treatment, a new optional `--image-treatment` design-system token (a CSS filter such as warmth, contrast and saturation, or a duotone pair), so a set of photos reads as one mood. Images are WebP, at most 1600 px on the long side, and at most 400 KB per example.
- **Visual-appeal critic area.** The critic rubric gains a `visual-appeal` area (picture, light, palette, depth, finish), scored 1 to 5 when the critique input marks the artifact as a gallery candidate, and judged like other areas otherwise.
- **Three new taste checks**, warnings only, honouring `data-od-allow`: `value-range` (too little spread from dark to light across the rendered page), `palette-harmony` (rendered colours that are neither the design system's hues, their tints and shades, nor neutrals, when a design system is active) and `missing-imagery` (a visual kind with no photo, illustration or large graphic).
- **Reference board.** Per kind, three to five admired designs described as measurable traits (palette, light range, image share, type pairing, layout), with links, in `packages/content/local/example-references/`. The critic reads the board for a gallery candidate; nothing is copied from it.
- **Gallery briefs are evals.** Each gallery-grade example's brief joins the evals set, so a kit change that makes those rebuilds worse fails an eval before users notice.

Not in this change: the flagship examples themselves (add-flagship-examples-wave-1), making the bar a CI gate for all listed examples (phase 4), and gallery presentation (thumbnails, set strips).

## Capabilities

### New Capabilities
- `gallery-grade-examples`: the three gates, the gallery-grade record, content rules, imagery rules and the reference board.

### Modified Capabilities
- `design-critique`: adds the visual-appeal area and its score for gallery candidates.
- `taste-checks`: adds `value-range`, `palette-harmony` and `missing-imagery`.

## Impact

- `packages/content/scripts/critiqueRubric.mjs` and the generated rubric in the critic agents and critique skill; `packages/core` critique input (`gallery` flag) and record (`appeal` score).
- `packages/core/src/export/` taste checks: three new codes, constants, quality-rule catalogue entries (`scripts/generate-quality-rules.ts`), `docs/reference/quality-rules.md`.
- Design-system token contract: optional `--image-treatment`; design-system docs.
- `packages/content/local/examples/<id>/gallery-grade.json` and `IMAGES.md` schema and sync validation; content lint for the word list and minimums.
- `packages/content/local/example-references/` (new); `evals/` gallery brief set.
- Docs: `docs/guides/design-quality.md`, a contributing guide for examples, `docs/ROADMAP.md` (area 5).
