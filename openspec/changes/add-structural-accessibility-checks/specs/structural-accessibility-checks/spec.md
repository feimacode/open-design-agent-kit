## ADDED Requirements

### Requirement: Structural Accessibility Findings

`check_feima_design_artifact` SHALL run axe-core once per checked web page, app screen, prototype, site page and dashboard, at the first checked viewport, limited to the WCAG 2.0, 2.1 and 2.2 Level A and AA tags, with the `color-contrast`, `target-size` and `image-alt` rules disabled.

#### Scenario: Missing page language
- **WHEN** a page's `<html>` element has no `lang` attribute
- **THEN** the check SHALL report an `a11y-html-has-lang` finding

#### Scenario: No duplicate with the kit's contrast check
- **WHEN** a page has body text at 3:1 contrast
- **THEN** the check SHALL report a `contrast` finding and no `a11y-color-contrast` finding

### Requirement: One Finding Per Rule

Each violated axe rule SHALL produce one finding with check code `a11y-<rule id>`, the WCAG criterion, the number of elements and at most three selectors. Impact `serious` or `critical` SHALL map to severity `error`; `moderate` or `minor` to `warning`.

#### Scenario: Unlabeled inputs
- **WHEN** a page has twelve inputs with no label or accessible name
- **THEN** the check SHALL report one `a11y-label` error naming 12 elements and listing three selectors

### Requirement: Kinds That Skip Structural Checks

Posters, social posts, print designs and slide images SHALL NOT run axe-core. HTML email SHALL run only the `html-has-lang` rule and the table rules, in addition to the existing `missing-alt` and email checks.

#### Scenario: Poster
- **WHEN** a poster is checked
- **THEN** no `a11y-*` finding SHALL be reported

### Requirement: Zoom And Text Spacing

The check SHALL report `zoom-disabled` as an error when the viewport meta sets `user-scalable=no` or a `maximum-scale` below 2. It SHALL apply the WCAG 1.4.12 text-spacing overrides (line height 1.5 times the font size, paragraph spacing 2 times, letter spacing 0.12 times, word spacing 0.16 times), re-run the overflow and overlap measurements, and report each new clipping or overlap as a `text-spacing` error.

#### Scenario: Fixed-height card
- **WHEN** a card has a fixed height and its text overflows only with the overrides applied
- **THEN** the check SHALL report a `text-spacing` error naming the card

### Requirement: Non-Text Contrast

The check SHALL report `non-text-contrast` as a warning when the border of a visible input, select or textarea, or a focus indicator measured by the interactive states pass, has less than 3:1 contrast against the colour behind it.

#### Scenario: Faint input border
- **WHEN** a text input has a 1.5:1 border on its background and no fill difference
- **THEN** the check SHALL report a `non-text-contrast` warning naming the input

### Requirement: Structural Checks On Live Sites

`audit_feima_design_site` SHALL run the structural accessibility findings, `zoom-disabled`, `text-spacing` and `non-text-contrast` on each audited page, injecting axe-core so that the page's Content Security Policy does not block it, and its report SHALL list them under a group named for screen readers and keyboards in plain words.

#### Scenario: Site with a strict CSP
- **WHEN** a site's Content Security Policy forbids inline scripts
- **THEN** the audit SHALL still report its structural findings

### Requirement: Structural Finding Suppression

A `data-od-allow` attribute listing an `a11y-*` code SHALL suppress that finding for the element and its descendants. The check-step guidance SHALL tell the agent to fix every `a11y-*` error and never to suppress one.

#### Scenario: Decorative region allowed
- **WHEN** a decorative section carries `data-od-allow="a11y-region"`
- **THEN** no `a11y-region` finding SHALL be reported for content inside it
