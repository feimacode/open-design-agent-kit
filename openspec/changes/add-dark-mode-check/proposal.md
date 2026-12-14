Roadmap area: Design quality and steering, Design systems

Depends on: `add-readable-colour-pairs` (dark values in the resolved tokens).

## Why

`add-readable-colour-pairs` gives every system dark values and writes a dark block into a design's tokens when dark mode is asked for. Nothing then checks that dark mode. `check_feima_design_artifact` renders every page in the light scheme only. It already has a second pass for `prefers-reduced-motion`, but none for `prefers-color-scheme: dark`. Contrast, state contrast and chart contrast are measured against light backgrounds only. A dark block with an unreadable muted grey, a hard-coded `#fff` card or a black logo on a now-dark header ships unseen. The critic only sees light screenshots too.

## What Changes

- **A dark pass in the check.** When a design declares a dark scheme (a `prefers-color-scheme: dark` media rule, or a `[data-theme="dark"]`, `[data-mode="dark"]` or `.dark` rule that changes colours), the check renders each page again in dark at the desktop and phone widths. It emulates `prefers-color-scheme: dark` and sets `data-theme="dark"` and `class="dark"` on `<html>`, the same triggers site extraction uses. It then runs the colour checks: text contrast, state contrast, non-text contrast where `add-structural-accessibility-checks` adds it, and chart series contrast. Findings carry `scheme: "dark"` and keep their usual codes, so rule IDs, the scorecard and before/after compare work unchanged.
- **Dark-only problems get their own codes.** `dark-hardcoded-surface` flags a large element whose background stays light (luminance above 0.6) in dark while the page background turned dark. `dark-invisible-asset` flags an image or SVG whose dominant colour has under 1.5:1 contrast with its dark background (the black-logo case). Both are warnings.
- **Screenshots.** The dark desktop screenshot is attached beside the light one, and the critic's input gets it when the design has a dark scheme.
- **A missing dark scheme is a note, never an error.** If the brief asked for dark mode or a theme switch and the design declares no dark scheme, the check adds an info finding, `dark-mode-missing`. Otherwise designs stay light-only without comment, matching "dark only when asked".
- **Site audit.** `audit_feima_design_site` runs the same dark pass on pages whose site has a dark theme (site extraction already detects one), so redesign pitches can cite dark-mode problems.

## Capabilities

### New Capabilities
- `dark-mode-check`: when the dark pass runs, how dark is triggered, which checks run in it, the dark-only finding codes, screenshots and critic input, and the site audit pass.

### Modified Capabilities
None. Existing light-scheme checks are unchanged.

## Impact

- `packages/core/src/export/checkArtifact.ts`: `darkSchemePass()` next to `reducedMotionPass()`, plus detection of a declared dark scheme from the page's stylesheets.
- `chartChecks.ts`: reads dark backgrounds when called in the dark pass.
- `siteAudit.ts`: the dark pass for pages with a detected dark theme.
- The critic input (`get_feima_design_artifact` with `critique: true`): dark screenshot path.
- Fixture pages: a correct dark block, a dark block with a failing muted colour, a hard-coded light card, a black SVG logo, and a light-only page (no pass).
- Docs: checks reference, design quality guide, CHANGELOG, roadmap.
