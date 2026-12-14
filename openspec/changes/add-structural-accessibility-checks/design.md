## Context

The check runs each page in Chromium through `puppeteer-core` (`checkArtifact.ts`, `screenChecks.ts`), with page scripts in `poster/pageScripts.ts` that return `Finding` objects (`check`, `severity`, `message`, `selector`, `viewport`). The site audit reuses those scripts on live pages through `LIVE_PREFLIGHT_CHECKS`. The hosted gateway runs the same code in its own Chromium.

## Goals / Non-Goals

**Goals:** every WCAG 2.2 A and AA failure that a machine can find reliably is reported, in the kit's own finding format and words, with no duplicates of the kit's existing checks.

**Non-Goals:** keyboard walk-throughs (tabbing through the page and judging the order), screen-reader output review, AAA rules, and axe's "best-practice" rules. These need a person or produce too many disputed findings.

## Decisions

### axe-core, not our own rules

axe-core is maintained, mapped to WCAG, used by Lighthouse and most CI tools, and designed to have no false positives in its default rules. Writing our own heading, label and name rules would take longer and be trusted less. It is MPL-2.0, which allows bundling unmodified in an MIT project; only changes to axe's own files would have to be shared.

### One finding per rule, not per element

A page with twelve unlabeled inputs gets one `a11y-label` finding listing the first three selectors and the count. The agent's fix is the same for all twelve, and a list of twelve findings would push other problems out of view.

### No double reporting

`color-contrast` and `target-size` stay off because the kit measures contrast in hover and focus states and against painted backgrounds, which axe does not. `image-alt` stays on in the check but reports as `missing-alt`, the code exports, portfolio checks and the site audit already use; the design check had no `missing-alt` of its own. The site audit, which has one, turns `image-alt` off. `meta-viewport` is off because the kit's `zoom-disabled` covers it with a stricter threshold. A test asserts that the set of enabled axe rules and the kit's own codes never cover the same WCAG criterion twice, except where listed.

### Injected with `page.evaluate`

`addScriptTag` is blocked by a strict Content Security Policy on live sites. `page.evaluate` of the source string runs through the DevTools protocol and is not, which matters for the site audit.

### Text spacing through existing measurements

Rather than a new layout engine, the 1.4.12 check injects the four overrides as a style element, re-runs the existing overflow and overlap page scripts, and reports only findings that were not there before, as the large-text pass already does.

## Risks / Trade-offs

- **Cost.** axe-core takes 100 to 400 ms on a typical page. Running it once per page, not per viewport, keeps the check within its current time budget.
- **Noise on templates.** Upstream design templates may have structural problems of their own. The first run over all bundled examples lists them; real problems get fixed in the local overlay, not suppressed.
- **Image kinds.** Skipping axe on posters means a poster's HTML may be inaccessible. That is acceptable because posters are delivered as images or PDFs, and their alt text belongs to where they are posted.

## Implementation notes

- **Best-practice rules.** `heading-order`, `page-has-heading-one` and `landmark-one-main` are not WCAG-tagged in axe, but the proposal's heading and landmark goals need them. They are enabled explicitly and capped at warning.
- **Where it runs.** Every check except diagrams and fixed-format kinds (posters, cards, slides, which return before the page pass) runs the structural pass at the first viewport, before the state checks. Emails (`data-od-email`) run only `html-has-lang`, `html-lang-valid` and the data-table rules.
- **Failure.** If axe can't be injected or throws, the check adds a line to `warnings` and carries on; the site audit adds a note.
