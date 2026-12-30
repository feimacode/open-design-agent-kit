---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Bold"
description: "Strong visual presence with heavyweight typography, high-contrast colors, and commanding layouts."
colors:
  primary: "#111111"
  on-primary: "#ffffff"
  background: "#ffffff"
  surface: "#f7f7f7"
  text: "#111111"
  text-secondary: "#3a3a3a"
  muted: "#707070"
  border: "#d9d9d9"
  success: "#168a46"
  warning: "#b7791f"
  danger: "#c53030"
typography:
  display:
    fontFamily: "Archivo Black"
    fontSize: "76px"
    lineHeight: "1.06"
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Archivo Black"
    fontSize: "36px"
    lineHeight: "1.06"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Archivo Black"
    fontSize: "24px"
  body:
    fontFamily: "Archivo Black"
    fontSize: "16px"
    lineHeight: "1.52"
  label:
    fontFamily: "Archivo Black"
    fontSize: "14px"
  code:
    fontFamily: "JetBrains Mono"
    fontSize: "14px"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Bold

> Category: Bold & Expressive
> Strong visual presence with heavyweight typography, high-contrast colors, and commanding layouts.

## 1. Visual Theme & Atmosphere

Strong visual presence with heavyweight typography, high-contrast colors, and commanding layouts.

- **Visual style:** bold
- **Color stance:** primary, secondary
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#0077BC` — Token from style foundations.
- **Secondary:** `#009866` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#111111` — Token from style foundations.
- **Text:** `#111827` — Token from style foundations.
- **Neutral:** `#111111` — Derived from the surface token for official format compatibility.

- Favor Primary (#0077BC) for CTA emphasis.
- Use Surface (#111111) for large backgrounds and cards.
- Keep body copy on Text (#111827) for legibility.

## 3. Typography

- **Scale:** desktop-first expressive scale
- **Families:** primary=Archivo Black, display=Archivo Black, mono=JetBrains Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- Headings should carry the style personality; body text should optimize scanability and contrast.

## 4. Spacing & Grid

- **Spacing scale:** 4/8/12/16/24/32
- Keep vertical rhythm consistent across sections and components.
- Align columns and modules to a predictable grid; avoid ad-hoc offsets.

## 5. Layout & Composition

- Prefer clear content blocks with consistent internal padding.
- Keep hierarchy obvious: headline → support text → primary action.
- Use whitespace to separate concerns before adding borders or shadows.

## 6. Components

- Buttons: primary action uses `#0077BC`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#0077BC) as the interaction signal.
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
