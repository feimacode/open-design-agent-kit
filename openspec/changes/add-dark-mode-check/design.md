## Context

`checkArtifact.ts` renders each page in headless Chromium at several viewports and collects findings. `reducedMotionPass()` shows the pattern for a second, emulated pass: open a new page, call `emulateMediaFeatures`, load, collect, close. Site extraction (`siteExtraction.ts`) already detects a dark theme by `prefers-color-scheme` emulation and then by toggling `data-theme`, `class="dark"` and similar, comparing a `bg|fg` signature. `add-readable-colour-pairs` writes dark blocks only when dark mode is asked for, so most designs will have none.

## Goals / Non-Goals

**Goals:** a design that ships a dark scheme is checked in it with the same rigour as light. The dark-specific failures that token checks can't see (hard-coded colours, assets) are caught.

**Non-Goals:** forcing dark mode on designs that don't ask for it, judging whether a dark palette is "good" (the critic's job), or checking print and PDF outputs in dark.

## Decisions

### Detect before rendering twice

The pass runs only when a stylesheet in the page has a dark rule that sets a colour property or a custom property. Detection reads `document.styleSheets` in the light render that already happens, so light-only designs pay nothing. As a final guard, the pass is skipped (with no finding) when the dark render's `bg|fg` signature equals the light one, the same test extraction uses.

### Trigger every common convention at once

Designs from the kit use `[data-theme="dark"]`, but imported or edited designs may use `.dark`, `data-mode` or the media query. Setting all three triggers in one render costs one page load and matches extraction, so a design that toggles any of them is covered.

### Two viewports, not all

Dark rarely changes layout. Desktop and the narrowest phone width catch colour problems. Tablet and device-frame renders stay light-only, which keeps the check's time and image budget roughly flat (one extra screenshot attached).

### Same codes, a scheme field

Reusing `contrast`, `state-contrast` and `chart-series-contrast` with `scheme: "dark"` means rule IDs, the scorecard and before/after grouping need no new cases. Only the two failures that can't happen in light get new codes.

### Heuristics for hard-coded surfaces and assets

`dark-hardcoded-surface`: an element at least 10% of the viewport area with an opaque background of luminance above 0.6, while `body`'s background luminance is below 0.2. `dark-invisible-asset`: for `<img>` and inline `<svg>` at least 24px, the dominant non-transparent colour from a downscaled canvas has under 1.5:1 against the colour behind it. Both are warnings, because a light card on dark can be deliberate.

### Dark-first designs are checked in light

A dark-first design system writes its other scheme as a light block (`add-readable-colour-pairs`). The same pass runs for it in light: the rendered scheme comes from the page background's luminance, and the pass checks the opposite one when the page declares it. Findings say "In light mode" and carry `scheme: "light"`; the two dark-only codes don't apply.

## Risks / Trade-offs

- **Check time.** Up to two extra renders for designs with a dark scheme, none for the rest.
- **False positives on deliberate light panels.** Warnings, not errors. The message names the element so the agent can confirm or ignore.
- **Order with readable pairs.** This change needs dark blocks in designs to be useful. Tasks 1.x can land first, since they are harmless with no dark designs. The brief-driven `dark-mode-missing` note waits for the readable-pairs brief work.
