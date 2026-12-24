## 1. Critic

- [x] 1.1 The rubric in `local/prompts/critique.md` (generated into the critic agents and skills): `visual-appeal` area with its five look-fors; regenerate the critic agents and critique skill; sync checks
- [x] 1.2 Critique input `gallery` flag and reference board; `appeal` 1 to 5 returned only for gallery candidates; appeal below 4 makes the verdict at least `polish`
- [x] 1.3 `metadata.critique.appeal` stored and validated; tests

## 2. Checks

- [x] 2.1 `value-range` from the desktop screenshot or card (L* percentiles), named constant; tests with a dim and a bright fixture
- [x] 2.2 `palette-harmony` against the active design system's colour tokens (hue distance, chroma floor, area floor); tests
- [x] 2.3 `missing-imagery` for visual kinds (image, picture, background image, SVG illustration area); tests
- [x] 2.4 Quality-rule catalogue entries (`scripts/generate-quality-rules.ts`), `docs/reference/quality-rules.md`, notes-only in the site audit (the site audit doesn't run them yet, which meets this)
- [ ] 2.5 Tune (first pass on the scorecard: `value-range` at the 2nd–98th percentile flags 76 of 199 examples, the 5th–95th flagged 118; `palette-harmony` fired on none of 15 sampled, `missing-imagery` on 6; the taste calibration corpus run is still open) the three constants on the taste calibration corpus and the example scorecard; record the numbers in the design doc

## 3. Gallery grade in the content package

- [x] 3.1 `gallery-grade.json` and `IMAGES.md` schemas; sync validation (record present and passing for featured and new overlay examples; every image listed; WebP, size and budget)
- [x] 3.2 Content lint: product names in visible text, `lang` tag, deck slide count, landing section count (social set sizes are left to the critic and panel: the files don't say which card is which)
- [x] 3.3 `--image-treatment` and duotone tokens: token contract, design-system docs, `DESIGN.md` template, brief passes them on
- [x] 3.4 `packages/content/local/example-references/` with boards for posters, social posts and landing pages first (the first wave), linked not copied

## 4. Evals

- [ ] 4.1 (waits for the first gallery-grade examples in wave 1) Gallery brief set in `evals/`, built from each `gallery-grade.json` brief; scorecard shows verdict and appeal per brief

## 5. Docs

- [x] 5.1 Contributing guide for examples: the three gates, content rules, image sources and licences, the treatment token, how to record the panel score
- [x] 5.2 `docs/guides/design-quality.md` (visual appeal and the three checks); ROADMAP area 5; CHANGELOG

## Notes

- Featured examples without `gallery-grade.json` are a sync note, not a failure, until wave 1 replaces today's featured row (upstream work with no panel score). New overlay examples without a passing record fail.
