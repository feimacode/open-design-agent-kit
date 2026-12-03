## Context

The kit's designs are HTML written by the agent, checked in a browser, then exported. That works for one poster or a 12-slide deck. A photo book is 20 to 100 pages of mostly photos with fixed geometry. The work that needs judgment is choosing and ordering photos and writing the words. The work that needs precision is placing and cropping. This change splits the two.

## Decisions

**1. The agent writes a plan, not pages.** `album.json` is the source of truth:

```json
{
  "format": "photobook-square-20",
  "designSystem": "kinfolk-warm",
  "photoSet": "japan-2026",
  "title": "Japan, April 2026",
  "chapters": [
    {
      "title": "Tokyo",
      "spreads": [
        { "layout": "opener-left-text", "slots": { "text": { "title": "Tokyo", "kicker": "3 to 7 April" }, "photo": { "photo": 14, "focus": [0.4, 0.35] } } },
        { "layout": "hero-plus-two", "slots": { "hero": { "photo": 17 }, "a": { "photo": 21 }, "b": { "photo": 22, "caption": "Ramen at 1 am" } } }
      ]
    }
  ]
}
```

A plan validator names any unknown layout, missing slot, unknown photo number or text that is too long, before anything renders. Editing a book means editing the plan.

**2. Layouts are slot templates with a design system skin.** Each layout is a small HTML/CSS file with `data-slot` boxes in page fractions, plus a JSON header with each slot's aspect range, minimum print width in mm, whether it may cross the fold, and text limits. Colours, type, rules and margins come from the design system's tokens (`--color-*`, `--font-*`, `--space-*`), so a book in a minimal style and one in a warm style share geometry but not look. The library starts at about 24 layouts. More can be added as content without code.

**3. Cropping is deterministic.** A photo fills its slot (cover). The crop centres on the plan's focal point when there is one, else on the centre, and is clamped inside the photo. The renderer writes the crop into the HTML as `object-position` plus the photo's pixel size, so the checks can compute effective dpi from the slot's printed size in mm.

**4. One file, every page at its bleed box.** The renderer writes one HTML file with each page as a print card at trim plus bleed. Facing pages are paired in a spread view for the preview. A slot that crosses the fold is split across the two pages, with the photo continuing across. Export (add-photo-book-print) prints the cards as PDF pages.

**5. Checks are geometric, plus one look check.** The resolution, fold, crop, page count, text, repeat and pacing checks are all computed from the plan and layout geometry, so they are fast and exact. Look and taste go to the existing critic with spread screenshots, at most 6 spreads chosen across the book.

**6. Story first, with one approval.** For a long book the recipe shows a story outline before the plan (chapters, hero photos as thumbnails, about how many spreads each). One approval there saves re-rendering 40 spreads. A short or clear request can skip it.

## Risks / Trade-offs

- [Books look templated] → design system skins, varied layouts per chapter, the repeats check, and the critic's look check. Free-form AI chapter openers are a later option.
- [Focal points without face detection] → the agent sets focal points from the contact sheet. The fold check uses the focal point and a margin. Face detection could come later as a local-only extra.
- [Large books are slow to check] → geometric checks need no browser. Screenshots go only to the critic's sample.

## Implementation notes (December 2026)

- **Layouts are data in code**, not HTML files in content: `packages/core/src/photobook/layouts.ts` holds 25 layouts (4 single pages, 21 spreads) as slot boxes in fractions of the page or spread, each with a role and a character limit for text. One renderer draws them all, so placement, the fold split and the checks share the same geometry. The content guard is a unit test (every slot inside the trim, fold-crossing slots marked, text inside the safe area at every book format). Community layouts as content files can come later if wanted.
- **Pages** are the bleed box of their page in a spread-wide canvas, so a photo that crosses the fold is one image continuing across two PDF pages. On screen, pages are shown as facing pages at trim size with the fold shaded; page 1 and the last page sit next to a blank.
- **Steering** works on the plan: the agent edits `album.json` (swap, move, re-layout, quieter or busier chapter) and renders again; the reply lists the spreads that changed so only those are checked. `prepare_feima_design_edit` is not wired for photo books, because its snapshot and scope model is per element of an HTML design, and every edit of a book is a plan edit.
- **Formats.** Eight: the seven proposed plus 8.5 in square, the size Lulu prints.
