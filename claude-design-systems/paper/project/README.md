> Paper-textured, print-inspired design with minimal colors, clean serif/sans typography, and tactile surface qualities.

## 1. Visual Theme & Atmosphere

Paper-textured, print-inspired design with minimal colors, clean serif/sans typography, and tactile surface qualities.

- **Visual style:** minimal, clean
- **Color stance:** primary, neutral, success, warning, danger
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#8f5d24` — Token from style foundations.
- **Secondary:** `#8B5CF6` — Token from style foundations.
- **Success:** `#5b8d42` — Token from style foundations.
- **Warning:** `#c27b22` — Token from style foundations.
- **Danger:** `#a64036` — Token from style foundations.
- **Surface:** `#fffaf0` — Token from style foundations.
- **Text:** `#211b12` — Token from style foundations.
- **Neutral:** `#fffaf0` — Derived from the surface token for official format compatibility.

- Favor Primary (#8f5d24) for CTA emphasis.
- Use Surface (#fffaf0) for large backgrounds and cards.
- Keep body copy on Text (#211b12) for legibility.

## 3. Typography

- **Scale:** 12/14/17/20/28/42/64/88
- **Families:** primary=Roboto, display=Montserrat, mono=PT Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- Headings should carry the style personality; body text should optimize scanability and contrast.

## 4. Spacing & Grid

- **Spacing scale:** 4/8/12/16/20/24/32/48
- Keep vertical rhythm consistent across sections and components.
- Align columns and modules to a predictable grid; avoid ad-hoc offsets.

## 5. Layout & Composition

- Prefer clear content blocks with consistent internal padding.
- Keep hierarchy obvious: headline → support text → primary action.
- Use whitespace to separate concerns before adding borders or shadows.

## 6. Components

- Buttons: primary action uses `#8f5d24`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#8f5d24) as the interaction signal.
- Default to short, purposeful transitions (150–250ms) with stable easing.
- Ensure hover, focus-visible, active, disabled, and loading states are explicit.

## 8. Voice & Brand

- Tone should reflect the visual style: concise, confident, and product-specific.
- Keep microcopy action-oriented and avoid generic filler language.
- Preserve the style identity in headlines while keeping UI labels literal and clear.

## 9. Anti-patterns

- Do not introduce off-palette colors when an existing token can solve the problem.
- Do not flatten hierarchy by using the same type size/weight for all text.
- Do not add decorative effects that reduce readability or accessibility.
- Do not mix unrelated visual metaphors in the same interface.

## Motion

Durations and easings for this system. Use these for every transition, animation delay and easing; don't invent others.

| Token | Value |
| --- | --- |
| `--motion-fast` | `150ms` |
| `--motion-base` | `240ms` |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` |
| `--motion-instant` | `80ms` |
| `--motion-slow` | `480ms` |
| `--motion-scene` | `960ms` |
| `--ease-enter` | `cubic-bezier(0.34, 1.12, 0.64, 1)` |
| `--ease-exit` | `cubic-bezier(0.7, 0, 0.84, 0)` |
| `--ease-spring` | a `linear()` spring |
| `--motion-stagger` | `70ms` |
| `--motion-distance` | `16px` |

## Charts

Chart colours derived from this system's accent, background and status colours. Use the series colours in order, the up and down colours for change only, and never show meaning by colour alone.

| Token | Value |
| --- | --- |
| `--chart-1` | `#8f5d24` |
| `--chart-2` | `#00778d` |
| `--chart-3` | `#5c7331` |
| `--chart-4` | `#5b64a1` |
| `--chart-5` | `#985061` |
| `--chart-6` | `#157b62` |
| `--chart-seq-1` | `#e5d4b9` |
| `--chart-seq-2` | `#cfb594` |
| `--chart-seq-3` | `#ba9770` |
| `--chart-seq-4` | `#a57a4b` |
| `--chart-seq-5` | `#8f5d24` |
| `--chart-pos` | `#5b8d42` |
| `--chart-neg` | `#a64036` |
| `--chart-grid` | `#eee3cd` |
| `--chart-axis` | `#766b5a` |

## Not synced from Open Design

- Written as literal colours computed from color-mix(): --accent-hover, --accent-active. They won't follow later edits to the colours they mix.
- Motion tokens are not Claude tokens (there is no motion family); they are listed under Motion above as guidance.
- Fonts are named by family only (hosted faces); no font files were copied.
- Components are cut from Open Design's reference component sheet (Section1, Section2); no assets.
