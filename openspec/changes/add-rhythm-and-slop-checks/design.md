## Context

Taste checks run in `poster/pageScripts.ts` as part of the page preflight, are warnings, and are suppressed by `data-od-allow`. `TASTE_RULES` in `tasteCalibration.ts` lists the rules the site audit calibration covers; until a calibration run sets `calibratedAt`, live findings are notes. The `type-scale` check already compares computed sizes with the page's `--text-*` tokens, which is the model for `spacing-scale`.

## Goals / Non-Goals

**Goals:** the craft rules that can be measured are measured; the most recognised "AI look" tells are caught on the kit's own designs before a person sees them.

**Non-Goals:** all 59 Impeccable rules (many duplicate kit checks or need source code rather than a rendered page); judging whether a layout is "boring"; failing exports on taste.

## Decisions

### Measure from the rendered page

Like the existing checks, every rule reads computed styles and boxes in Chromium, so it works for any HTML the agent writes, whatever framework or CSS approach.

### Thresholds wider than the craft rule

The craft doc says 75 characters; the check fires above 90. Checks report clear misses, not matters of taste at the margin, so a warning is worth acting on. The critic still judges the margin.

### Clean-room tells

Impeccable is Apache-2.0, which would allow adapting code with notice, but its detector runs on source and DOM in a different shape. Writing each tell from its description against the kit's own page-script helpers keeps one code style and no licence bookkeeping. The study and Impeccable are credited in the check reference.

### Notes on live sites until calibrated

A "template look" claim about a client's hand-made site costs the user credibility. New tells join the existing calibration before they become findings in audits.

## Risks / Trade-offs

- **False positives on deliberate styles.** An editorial design may use an italic serif display on purpose. The brief-wins rule and `data-od-allow` cover it, and the critic is told the brief overrides taste.
- **Check time.** Thirteen tells add DOM walks. They share one element pass with the existing taste checks, bounded like the states pass.
- **Language.** `marketing-buzzword` and `em-dash-overuse` are English-only and say so; other languages skip them.

## Implementation notes

- **Token exemption.** The page script cannot see which design system was chosen, so `overused-font` and `cream-palette` stay quiet when any font or background token on `:root` resolves to that value. A page that names its font as a token has made a choice; the tell is for faces and creams written in place. Kit examples that set Inter in place were changed to declare `--font-body`.
- **Once per page.** Preflight runs at every viewport, so the rhythm checks and the new tells are kept from the first viewport that reports them (`oncePerPage`). The site audit runs them at desktop width only.
- **Diagrams** skip `nested-cards`: boxes inside group boxes are their structure.
- **Example scan (5 December 2026).** The kit's 26 examples are clean, apart from the two experiment-readout variants whose Tailwind CDN could not load in the test container (unstyled text). The 193 upstream examples fire most often on `overused-font` (59), `kicker-above-heading` (40), `em-dash-overuse` (39) and `monotonous-spacing` (38). They stay warnings; the taste calibration decides whether they count on live sites.
