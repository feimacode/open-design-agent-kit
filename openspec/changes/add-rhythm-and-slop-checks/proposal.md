Roadmap area: Design quality and steering

## Why

Two kinds of rule are written in the craft docs but not checked.

**Rhythm.** `typography.md` sets line length (about 45 to 75 characters) and body leading; `color.md` caps visible accent uses at two per screen; 152 of 198 design systems declare a `--space-*` scale that designs should stay on. The kit checks only the type scale (`type-scale`, `min-type`). Line length, leading, off-scale spacing and accent overuse are measurable from computed styles, and the critic is the only thing that looks at them today (its `layout-rhythm` and `typography` areas).

**The "AI look".** The kit checks five taste tells (`slop-glow`, `card-row`, `uniform-surface`, `intent`, `template-look`). Impeccable's detector, built into the GitHub Copilot app, checks 59, and its tells are the ones reviewers name first. The Impeccable study (2 November 2026, item 2) picked 13 that the kit lacks and that are measurable on a rendered page. The roadmap lists this under area 5, Next.

## What Changes

- **Four rhythm checks**, warnings, on pages, app screens, sites and dashboards:
  - `line-length`: a paragraph of running text (at least two lines) wider than 90 characters per line at the desktop viewport, measured from its width and the average glyph width of its font. Reported once per page with a count.
  - `leading`: body text with a line height below 1.3 or above 1.9 times its size; headings above 32 px with a line height above 1.4.
  - `spacing-scale`: on pages that declare `--space-*` tokens, section and component padding, margin and gap values more than 2 px from every step, reported once per page with the three most common off-scale values and their nearest steps.
  - `accent-count`: more than three separate elements filled or bordered with `--accent` in one viewport-high band.
- **Thirteen more taste tells**, warnings, under the same `data-od-allow` and brief-wins rules as today: `gradient-text`, `nested-cards`, `icon-tile-stack`, `hero-eyebrow-chip`, `kicker-above-heading`, `gray-on-color`, `hard-offset-shadow`, `italic-serif-display`, `overused-font`, `cream-palette`, `em-dash-overuse`, `marketing-buzzword`, `monotonous-spacing`. Each is defined by a measurable threshold in the spec below, written for the kit from the rule descriptions, not copied code.
- **The design system wins.** `overused-font` and `cream-palette` don't fire when the font or background comes from the chosen design system's tokens; `accent-count` and `spacing-scale` read the system's own tokens.
- **Live sites stay careful.** In `audit_feima_design_site`, the new taste tells are notes, not findings, until the calibration run (from `calibrate-site-audit-taste-checks`) includes them and they stay under its 5% false-positive bar on hand-made sites. The rhythm checks run on live sites as notes as well, because sites have no kit tokens to measure against.
- **Steering uses them.** The `polish` verb's direction check counts fewer `spacing-scale` and `leading` findings as movement in the asked direction; `quieter` counts fewer `accent-count` findings.

## Capabilities

### New Capabilities
- `rhythm-and-slop-checks`: the four rhythm checks, the thirteen taste tells and their thresholds, design-system exemptions, live-site behaviour and steering use.

### Modified Capabilities
None. Existing taste codes and their behaviour are unchanged.

## Impact

- `packages/core/src/poster/pageScripts.ts` (new measurements), `export/tasteCalibration.ts` (new rule names, live-note behaviour), `export/siteAudit.ts` labels, `generation/steeringVerbs.ts` direction signals.
- Quality rule catalogue entries for every new code, when that change has landed; otherwise a list in the check reference.
- Fixtures: one failing and one passing page per code; the bundled examples chosen as good must stay clean.
- Docs: check reference, design quality guide, steering guide, CHANGELOG, roadmap (moves the Next item).
