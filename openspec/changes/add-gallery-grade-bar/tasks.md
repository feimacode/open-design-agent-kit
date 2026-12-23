## 1. Critic

- [ ] 1.1 `critiqueRubric.mjs`: `visual-appeal` area with its five look-fors; regenerate the critic agents and critique skill; sync checks
- [ ] 1.2 Critique input `gallery` flag and reference board; `appeal` 1 to 5 returned only for gallery candidates; appeal below 4 makes the verdict at least `polish`
- [ ] 1.3 `metadata.critique.appeal` stored and validated; tests

## 2. Checks

- [ ] 2.1 `value-range` from the desktop screenshot or card (L* percentiles), named constant; tests with a dim and a bright fixture
- [ ] 2.2 `palette-harmony` against the active design system's colour tokens (hue distance, chroma floor, area floor); tests
- [ ] 2.3 `missing-imagery` for visual kinds (image, picture, background image, SVG illustration area); tests
- [ ] 2.4 Quality-rule catalogue entries (`scripts/generate-quality-rules.ts`), `docs/reference/quality-rules.md`, notes-only in the site audit
- [ ] 2.5 Tune the three constants on the taste calibration corpus and the example scorecard; record the numbers in the design doc

## 3. Gallery grade in the content package

- [ ] 3.1 `gallery-grade.json` and `IMAGES.md` schemas; sync validation (record present and passing for featured and new overlay examples; every image listed; WebP, size and budget)
- [ ] 3.2 Content lint: product names in visible text, `lang` tag, deck slide count, landing section count, social set sizes
- [ ] 3.3 `--image-treatment` and duotone tokens: token contract, design-system docs, `DESIGN.md` template, brief passes them on
- [ ] 3.4 `packages/content/local/example-references/` with boards for posters, social posts and landing pages first (the first wave), linked not copied

## 4. Evals

- [ ] 4.1 Gallery brief set in `evals/`, built from each `gallery-grade.json` brief; scorecard shows verdict and appeal per brief

## 5. Docs

- [ ] 5.1 Contributing guide for examples: the three gates, content rules, image sources and licences, the treatment token, how to record the panel score
- [ ] 5.2 `docs/guides/design-quality.md` (visual appeal and the three checks); ROADMAP area 5; CHANGELOG
