> Magazine-inspired editorial layout with refined serif typography, structured grids, and elegant reading experiences.

## 1. Visual Theme & Atmosphere

Magazine-inspired editorial layout with refined serif typography, structured grids, and elegant reading experiences.

- **Visual style:** modern, editorial
- **Color stance:** primary, secondary, neutral, success
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#9a5a2f` — Token from style foundations.
- **Secondary:** `#F1F1F1` — Token from style foundations.
- **Success:** `#4f8a4f` — Token from style foundations.
- **Warning:** `#c9822f` — Token from style foundations.
- **Danger:** `#b33a3a` — Token from style foundations.
- **Surface:** `#fffdf8` — Token from style foundations.
- **Text:** `#1f1a16` — Token from style foundations.
- **Neutral:** `#fffdf8` — Derived from the surface token for official format compatibility.

- Favor Primary (#9a5a2f) for CTA emphasis.
- Use Surface (#fffdf8) for large backgrounds and cards.
- Keep body copy on Text (#1f1a16) for legibility.

## 3. Typography

- **Scale:** 12/14/18/21/30/44/66/92
- **Families:** primary=Source Serif Pro, display=Georgia, mono=IBM Plex Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- Headings should carry the style personality; body text should optimize scanability and contrast.

## 4. Spacing & Grid

- **Spacing scale:** 8pt baseline grid
- Keep vertical rhythm consistent across sections and components.
- Align columns and modules to a predictable grid; avoid ad-hoc offsets.

## 5. Layout & Composition

- Prefer clear content blocks with consistent internal padding.
- Keep hierarchy obvious: headline → support text → primary action.
- Use whitespace to separate concerns before adding borders or shadows.

## 6. Components

- Buttons: primary action uses `#9a5a2f`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#9a5a2f) as the interaction signal.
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
| `--motion-fast` | `180ms` |
| `--motion-base` | `280ms` |
| `--ease-standard` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `--motion-instant` | `90ms` |
| `--motion-slow` | `560ms` |
| `--motion-scene` | `1120ms` |
| `--ease-enter` | `cubic-bezier(0.34, 1.12, 0.64, 1)` |
| `--ease-exit` | `cubic-bezier(0.7, 0, 0.84, 0)` |
| `--ease-spring` | a `linear()` spring |
| `--motion-stagger` | `80ms` |
| `--motion-distance` | `16px` |

## Charts

Chart colours derived from this system's accent, background and status colours. Use the series colours in order, the up and down colours for change only, and never show meaning by colour alone.

| Token | Value |
| --- | --- |
| `--chart-1` | `#9a5a2f` |
| `--chart-2` | `#007d86` |
| `--chart-3` | `#6e7222` |
| `--chart-4` | `#4c6ba7` |
| `--chart-5` | `#995272` |
| `--chart-6` | `#2e7e55` |
| `--chart-seq-1` | `#e8d6c8` |
| `--chart-seq-2` | `#d6b7a1` |
| `--chart-seq-3` | `#c2977b` |
| `--chart-seq-4` | `#ae7856` |
| `--chart-seq-5` | `#9a5a2f` |
| `--chart-pos` | `#4f8a4f` |
| `--chart-neg` | `#b33a3a` |
| `--chart-grid` | `#eee5da` |
| `--chart-axis` | `#776b62` |

## Not synced from Open Design

- Written as literal colours computed from color-mix(): --accent-hover, --accent-active. They won't follow later edits to the colours they mix.
- Motion tokens are not Claude tokens (there is no motion family); they are listed under Motion above as guidance.
- Fonts are named by family only (hosted faces); no font files were copied.
- Components are cut from Open Design's reference component sheet (Section1, Section2); no assets.
