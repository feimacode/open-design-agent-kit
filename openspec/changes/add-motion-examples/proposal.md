Roadmap area: Community and growth

## Why

The kit has 3 motion examples and 9 motion recipes, most from upstream open-design v0.24.1, and no motion gallery. People decide whether a tool can make their video by looking at films it made. OpenMotion leads with a template library (300+ guides with reference films); Claude Motion starts from Motion templates in the Artifacts tab. A small set of kit-made films, one per common use case and each with its MOTION.md, gives users a starting point to remix and gives the gallery something that moves.

From the motion gap study (25 December 2026), recommendation 2. It also delivers the "motion gallery" item on the Later list. Depends on add-film-motion-doc.

## What Changes

- **12 kit-made motion examples**, one per use case in the study: social short (9:16, captions), animated poster loop (4:5), logo sting (clear background), animated chart, product launch (screen recording placeholder), explainer with narration slot, talking-head caption layout, brand film remake template, event countdown in three sizes, deck build, UI micro-interaction set, email and web hero loop.
- **Each example ships** `example.html` in HyperFrames markup, `MOTION.md`, a poster frame, an MP4 preview under the 2 MB example cap (higher-quality renders stay out of the package), a `.vtt` where it has captions, and sound only where it is the kit's own made sound from add-film-sound-choice or CC0 with the source recorded.
- **Original content only.** Made-up brands from the gallery wave rules. No remakes of other companies' films, unlike OpenMotion's brand remakes.
- **Gallery.** Motion examples get a Motion filter on the gallery site and in the VS Code examples view, with the preview MP4 playing muted on hover and the poster frame shown under reduced motion. Five go to the featured tier in `local/example-tiers.json`; the three upstream motion examples stay listed until a replacement is featured.
- **Gallery-grade bar.** Each example passes `check_feima_design_artifact` (timestamped checks at every beat), the motion audit with no warnings, and the film checks.

Not in this change: hosting full-length renders, a template marketplace, importing OpenMotion's library.

## Capabilities

### New Capabilities
- `motion-examples`: a set of kit-made remixable motion examples with MOTION.md, preview video and gallery playback.

### Modified Capabilities
- None.

## Impact

- Content: `packages/content/local/examples/motion-*` (12 folders), `local/example-tiers.json`, catalog entries.
- Gallery site and VS Code examples view: Motion filter, hover playback, reduced-motion poster.
- Scripts: a render script for the preview MP4s; `check:examples` covers them.
- Docs: README gallery line, CHANGELOG, ROADMAP.

## Deviations

- The films are written in the kit's own film markup (beats as `<section data-duration>`, CSS animations on the virtual clock), not HyperFrames markup: the kit's motion checks, captions, cues and exports read that markup directly, and refresh-hyperframes converts a kit film into a HyperFrames project on export (`format: "hyperframes"`).
- Gallery records hold the critic's honest verdict: all twelve are at **ship** after two to six rounds; the last round was judged after the panel had scored each film.
