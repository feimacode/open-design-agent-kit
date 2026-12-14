## 1. axe-core

- [x] 1.1 Add `axe-core` to `packages/core`, with its licence notice; load the source once per process
- [x] 1.2 `structuralChecks.ts`: run axe with the WCAG 2.2 A and AA tags, `color-contrast`, `target-size` and `meta-viewport` off, `image-alt` reported as `missing-alt`; map violations to one `a11y-<rule>` finding per rule with up to three selectors, count, WCAG criterion and plain message; impact to severity
- [x] 1.3 Call it from `checkArtifact.ts` (pages, app screens, sites, prototypes, dashboards), once per page at the first viewport; email runs only `image-alt`, `html-has-lang` and table rules; posters, social posts, print and slide images skip it
- [x] 1.4 `data-od-allow` suppression for `a11y-*` codes
- [x] 1.5 Test that no enabled axe rule covers a WCAG criterion the kit already checks, except listed exceptions

## 2. Kit checks

- [x] 2.1 `zoom-disabled` page script
- [x] 2.2 `text-spacing`: inject the 1.4.12 overrides, re-run overflow and overlap, report new findings only
- [x] 2.3 `non-text-contrast`: input borders, and focus rings from the existing focus pass, below 3:1
- [x] 2.4 Fixture pages for each check and each mapped axe rule; one clean bundled example with no findings

## 3. Site audit

- [x] 3.1 Run the structural checks in `audit_feima_design_site`; add the "Built for screen readers and keyboards" group and plain-words labels to the report
- [ ] 3.2 Live check on three sites, one with a strict Content Security Policy

## 4. Guidance and docs

- [x] 4.1 Check-step guidance: fix `a11y-*` errors, never suppress an error
- [x] 4.2 Design quality guide, site audit guide, check reference, CHANGELOG; move the roadmap item
- [ ] 4.3 Run the check over every bundled example and fix or record what it finds
