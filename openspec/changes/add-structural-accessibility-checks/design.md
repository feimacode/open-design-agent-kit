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

`color-contrast` and `target-size` stay off because the kit measures contrast in hover and focus states and against painted backgrounds, which axe does not. `image-alt` stays off because `missing-alt` exists and is already wired into exports and portfolio checks. A test asserts that the set of enabled axe rules and the kit's own codes never cover the same WCAG criterion twice, except where listed.

### Injected with `page.evaluate`

`addScriptTag` is blocked by a strict Content Security Policy on live sites. `page.evaluate` of the source string runs through the DevTools protocol and is not, which matters for the site audit.

### Text spacing through existing measurements

Rather than a new layout engine, the 1.4.12 check injects the four overrides as a style element, re-runs the existing overflow and overlap page scripts, and reports only findings that were not there before, as the large-text pass already does.

## Risks / Trade-offs

- **Cost.** axe-core takes 100 to 400 ms on a typical page. Running it once per page, not per viewport, keeps the check within its current time budget.
- **Noise on templates.** Upstream design templates may have structural problems of their own. The first run over all bundled examples lists them; real problems get fixed in the local overlay, not suppressed.
- **Image kinds.** Skipping axe on posters means a poster's HTML may be inaccessible. That is acceptable because posters are delivered as images or PDFs, and their alt text belongs to where they are posted.
