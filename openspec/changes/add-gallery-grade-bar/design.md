## Context

The check (`check_feima_design_artifact`) already measures accessibility, layout, type, rhythm, motion and a catalogue of "AI look" tells, each finding tagged with a rule from the quality-rule catalogue. The critic (`design-critic` agent, `feima-design-critique` skill) judges the latest screenshots against an eight-area rubric generated from `critiqueRubric.mjs` and returns `ship`, `polish` or `rework` with at most five findings, stored as `metadata.critique`. Neither says whether a design is attractive, which is what a gallery visitor judges first.

The audit's visual findings: almost no imagery; dim, low-range colour; thin pages; content about the product itself. Canva's habits that answer each: picture-first layouts, photo adjustments (brightness, contrast, warmth, saturation, filters, duotone) that make a set belong together, a clear light and dark with few muddy mid-tones, a dominant colour with support and accent and tints of the same hues, layered depth, and templates shown as sets. Canva also rates contributors by what users do with a template (impressions, applies, publishes against the category average).

## Goals / Non-Goals

**Goals:**
- One written bar, applied the same way to every new or featured example.
- Measure what can be measured (light range, palette harmony, presence of imagery) and give the critic words for the rest.
- A record per example of why it is in the gallery.

**Non-Goals:**
- Blocking users' own designs on taste. New checks are warnings, as all taste checks are.
- A full image pipeline (generation, search, licensing tools) in the kit. Examples are built by us; the rules say what an image must carry, not how the kit finds one for users.

## Decisions

1. **Three gates, in order, recorded.** Check, critic, panel. Running them in order keeps the expensive one (a person) for designs a machine already passed. `gallery-grade.json` beside the example records each gate's result, so the sync can refuse a featured example without a passing record and anyone can see why it is there:
   ```json
   { "brief": "Poster for a Friday gig at a small Melbourne venue…",
     "check": { "errors": 0, "warnings": 2, "at": "2026-12-30", "kit": "0.7.0" },
     "critic": { "verdict": "ship", "appeal": 4 },
     "panel": { "by": "Iven", "score": 4, "at": "2026-12-31" } }
   ```

2. **Visual appeal is a critic area, not a check.** Whether a photo is well cropped or a layout has depth can't be measured reliably; the critic already reads screenshots. The area lists five things to look for (picture, light, palette, depth, finish) and the critic scores 1 to 5 only when `critiqueInput.gallery` is true, so ordinary designs don't get a score they didn't ask for. A finding in this area still names a fix.

3. **The measurable parts become taste checks.**
   - `value-range`: from the full-page screenshot at desktop, convert visible pixels to CIE L*; warn when the span between the 5th and 95th percentile is under 45 (the bar is a constant, tuned with the taste calibration run). Dark-mode-only and deliberately low-key designs opt out with `data-od-allow="value-range"` on the root.
   - `palette-harmony`: with an active design system, collect rendered background, text and border colours; warn when a colour covering at least 2% of the viewport is more than 20° of hue away from every design-system hue and is not a neutral (chroma under 10). Reports the colour and its area.
   - `missing-imagery`: for kinds marked visual (poster, social, landing, prototype, menu), warn when no `img`, `picture`, CSS background image or inline SVG illustration covers at least 15% of the first viewport or card.
   All three are warnings and enter the quality-rule catalogue tagged `[taste]`.

4. **`--image-treatment` token.** One CSS `filter` value (for example `saturate(0.9) contrast(1.05) sepia(0.08)`) or a duotone pair `--image-duotone-dark` / `--image-duotone-light`, applied by examples to every photo. Optional for design systems; the gallery-grade rule is that all images in one design share one treatment. *Alternative:* edit each photo's pixels. Rejected: a token keeps the treatment remixable when a user swaps in their own photo.

5. **Images: both sources, small, listed.** Iven decided on both public-domain or CC0 photos and AI-generated images. Photos must be checked as CC0 or public domain on their source page (Openverse, Wikimedia Commons, or a CC0 library), resized, EXIF stripped. Generated images record model, prompt and date. `IMAGES.md` lists every image. Budget 400 KB of images per example keeps 24 flagships under 10 MB; the photo book precedent (moved out of the package at 5.5 MB) shows the package size matters. *Alternative:* fetch images from the gallery site on remix. Rejected: hosted, offline and network-restricted hosts would remix broken pages.

6. **Content rules partly linted.** The sync lints gallery-grade examples for the product names (Feima Design, Open Design, OpenDesign, HTML Anything) in visible text, a `lang` tag, and the counts it can read (deck slides, landing sections, social sizes). Believability and completeness beyond counts are the critic's and panel's job.

7. **Reference board as text.** Copying other people's designs into the repo is a licensing problem and would invite imitation. The board describes each reference's traits in numbers and words and links it; the critic compares the candidate's screenshots against those traits.

## Risks / Trade-offs

- **Thresholds may misfire** on good designs (a moody night poster, a monochrome deck) → constants are tuned on the taste calibration corpus before release, and the checks are warnings with `data-od-allow`.
- **A single reviewer** (Iven) is a bottleneck and one taste → the record keeps the panel field open for more reviewers later; the blind pairing against the reference board is kept as an option for the panel.
- **AI images can look generic** → the critic's visual-appeal area names "stock-looking or generated-looking image" as a finding, and the panel decides.

## Built notes

- **Featured without a record is a note for now.** Today's eight featured examples are upstream work with no panel score, so failing the sync on them would block every content PR until wave 1 lands. The sync notes each one and fails only new overlay examples (those not in `local/gallery-grade-baseline.json`) without a passing record. Turn the note into a failure when wave 1 replaces the featured row.
- **Tuning, first pass.** `value-range` uses the 2nd and 98th lightness percentiles with a span of at least 45 L*: 76 of 199 examples fire, against 118 at the 5th and 95th (which also flagged the Biennale deck). On 15 sampled examples `missing-imagery` fires on 6 (poster-hero, card-twitter, social-carousel, saas-landing, magazine-poster, web-prototype) and `palette-harmony` on none, because those examples define their own tokens. The appeal checks stay out of `TASTE_CHECKS`, which needs a bad page per code in the rule corpora.
