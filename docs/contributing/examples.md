# Adding a gallery example

Remixable examples are the first thing a designer sees of the kit, so new ones have to look like design, not like a demo. Every example added to `packages/content/local/examples/` after the gallery-grade bar must pass three gates and carry two files that prove it. The 32 examples that predate the bar are listed in `packages/content/local/gallery-grade-baseline.json` and are exempt until they are rebuilt. Upstream examples (`packages/content/assets/open-design/examples/`) are never edited; to improve one, add a replacement with `replaces` in `example-tiers.json` (see [Remix and the gallery](../guides/remix-and-gallery.md)).

## The three gates

1. **The check.** `check_feima_design_artifact` (or `npm run check:examples -- --only <id>`) reports no errors. Warnings are allowed, but read them: `value-range`, `palette-harmony` and `missing-imagery` are the appeal warnings and usually mean the piece will score low in gate 2.
2. **The critic.** Run the design critic with `get_feima_design_artifact` and `critique: true, gallery: true`. The critic reads the reference board for the kind (`packages/content/local/example-references/`) and returns a verdict and an `appeal` score from 1 to 5. The gate needs `ship` with appeal 4 or more. Below 4 the verdict is at least `polish`.
3. **The panel.** A person scores the piece out of 5 beside the reference board. The gate needs 4 or more. The panel is Iven for now.

## gallery-grade.json

Put it in the example's folder:

```json
{
  "brief": "A gig poster for a jazz trio's spring tour of small venues, A2 with bleed and a square crop for Instagram.",
  "check": { "errors": 0, "warnings": 1, "at": "2027-01-10", "kit": "0.9.0" },
  "critic": { "verdict": "ship", "appeal": 4 },
  "panel": { "by": "Iven", "score": 4, "at": "2027-01-11" }
}
```

The content sync (`npm run lint`) fails a new overlay example with no record, or with a gate that didn't pass. Featured examples without a record are only noted for now, because today's featured row is upstream work with no panel score; this becomes a failure once wave 1 replaces it.

## Content rules

The content sync lints what it can read:

- **Made-up clients, not the product.** Visible text never names Feima Design, Open Design or HTML Anything. A gallery example is a gig poster, a bakery's launch or a fintech app, never a page about the kit.
- **`lang` on `<html>`.** Write the example in one language and say which.
- **Complete for its kind.** A deck has at least 8 slides, including a chart and an image slide. A landing page or prototype has at least 5 sections and works at phone width. A poster is at print size with bleed plus a social crop. A social post is a set: post, story and banner. The sync counts slides and sections; the rest is for the critic and the panel.

## Images

Posters, social posts, landing pages, prototypes, menus and deck title slides need real pictures.

- **Sources.** Public-domain or CC0 photos (for example Openverse with the CC0 or public-domain filter, the Met's or the Art Institute of Chicago's open-access collections, Unsplash is *not* CC0), or AI-generated images.
- **IMAGES.md.** List every image file in the folder with its source URL and licence, or with the model, the prompt and the date that made it. The sync fails an image that isn't listed.
- **Size.** WebP, no edge over 1600 px, all images in the example together at most 400 KB.
- **One treatment.** Pictures from different sources should read as one set. Give the example's design system an `--image-treatment` (a CSS `filter` value) or a duotone pair (`--image-duotone-dark`, `--image-duotone-light`) and apply it through the token, never by editing the image. Every brief tells the agent to do this when the active system has one, so a remixed photo takes the same look.

## Listing it

Add the example to `packages/content/local/example-tiers.json` as `listed` (the default) or `featured`, with `replaces` when it takes the place of an upstream example. Run `npm run sync-content` and `npm run lint`, then `npm run check:examples -- --only <id> --write` to update the scorecard.
