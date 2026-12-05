Roadmap area: Design quality and steering

## Why

The kit's check measures what a person sees: text contrast in every state, tap targets, reflow at 320 px, larger text, focus rings and motion. It does not read how the page is built. Page language, heading order, landmarks, form labels, accessible names for icon buttons, list and table structure, duplicate ids and `aria-*` misuse are all WCAG 2.2 Level A or AA, and all of them are written down in the `accessibility-baseline` craft doc that the agent reads before building. Nothing verifies them afterwards, so a design can pass every check and still be unusable with a screen reader.

The design quality survey of 5 December 2026 found that these are the largest group of principles the kit states but never checks. [axe-core](https://github.com/dequelabs/axe-core) (Deque, MPL-2.0) is the standard engine for exactly this: about 105 rules, run inside the page, with WCAG tags on every rule. Using it is cheaper and more trusted than writing our own.

Three more WCAG 2.2 AA failures are simple to measure and not covered by axe-core's default set or by the kit: a viewport that disables zoom, text that breaks when a reader overrides spacing (1.4.12), and form fields and focus rings below 3:1 against their background (1.4.11).

## What Changes

- **axe-core in the check.** `check_feima_design_artifact` runs axe-core once per checked page, at the first viewport, limited to the `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `wcag22aa` tags. Rules the kit already measures in its own way (`color-contrast`, `target-size`, and `image-alt`, covered by `missing-alt`) stay off, so one problem is never reported twice. Each violation becomes one finding per rule with check code `a11y-<axe rule id>` (for example `a11y-label`, `a11y-heading-order`, `a11y-html-has-lang`), the first three selectors, a plain-words message and the WCAG criterion. axe's `serious` and `critical` impacts are `error`; `moderate` and `minor` are `warning`.
- **Three new kit checks.** `zoom-disabled` (error): the viewport meta has `user-scalable=no` or `maximum-scale` below 2. `text-spacing` (error): with the WCAG 1.4.12 overrides applied (line height 1.5, paragraph spacing 2em, letter spacing 0.12em, word spacing 0.16em), text is clipped or overlaps, reported through the existing overflow and overlap measurements. `non-text-contrast` (warning): an input, select or textarea border, or a visible focus ring from the existing focus pass, below 3:1 against the colour behind it.
- **The same checks on live sites.** `audit_feima_design_site` runs axe-core and the three checks on each audited page, and its report lists them under a new "Built for screen readers and keyboards" group in plain words.
- **Kinds that are not pages.** Posters, social posts, print and slide images skip axe-core (they are exported as images or PDFs, not read by assistive technology); HTML email runs only the rules that apply to email (`image-alt`, `html-has-lang`, `table` rules).
- **Honest suppression.** `data-od-allow="a11y-<rule>"` suppresses a finding the same way taste findings are suppressed, and the guidance says never to use it for an error.

## Capabilities

### New Capabilities
- `structural-accessibility-checks`: axe-core in the check and the site audit, the three new checks, severity mapping, kinds that skip it, and suppression.

### Modified Capabilities
None. The site audit and the check gain findings through the new capability; their own requirements are unchanged.

## Impact

- New dependency `axe-core` in `packages/core` (MPL-2.0, about 550 KB minified; loaded from `node_modules` and injected with `page.evaluate`, so a page's Content Security Policy does not block it). Its licence notice is added to `packages/content/assets/open-design/notices` or the package NOTICE file.
- New `packages/core/src/export/structuralChecks.ts`; calls from `checkArtifact.ts`, `screenChecks.ts` and `siteAudit.ts`; three new page scripts in `poster/pageScripts.ts`.
- Hosted gateway image size grows by the axe-core bundle.
- Tests: fixture pages with a missing `lang`, a skipped heading level, an unlabeled input, an icon button with no name, `user-scalable=no`, text that clips under 1.4.12, and a 1.5:1 input border; one clean bundled example with no findings.
- Docs: the design quality guide, the site audit guide, the check reference, CHANGELOG, roadmap.
