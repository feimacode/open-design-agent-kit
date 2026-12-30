---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Doodle"
description: "Hand-drawn, sketch-like style with doodles, handwritten fonts, and imperfect lines for a playful, informal feel."
colors:
  primary: "#ff6b00"
  on-primary: "#303030"
  background: "#fff8d7"
  surface: "#ffffff"
  text: "#1d1836"
  text-secondary: "#4c426c"
  muted: "#796f91"
  border: "#eadfba"
  success: "#2e9d57"
  warning: "#ffb020"
  danger: "#e5484d"
typography:
  display:
    fontFamily: "Comic Sans MS"
    fontSize: "76px"
    lineHeight: "1.06"
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Comic Sans MS"
    fontSize: "36px"
    lineHeight: "1.06"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Comic Sans MS"
    fontSize: "24px"
  body:
    fontFamily: "Comic Sans MS"
    fontSize: "16px"
    lineHeight: "1.52"
  label:
    fontFamily: "Comic Sans MS"
    fontSize: "14px"
  code:
    fontFamily: "SF Mono"
    fontSize: "14px"
rounded:
  sm: "10px"
  md: "16px"
  lg: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Doodle

> Category: Creative & Artistic
> Hand-drawn, sketch-like style with doodles, handwritten fonts, and imperfect lines for a playful, informal feel.

## 1. Visual Theme & Atmosphere

Hand-drawn, sketch-like style with doodles, handwritten fonts, and imperfect lines for a playful, informal feel.

- **Visual style:** playful
- **Color stance:** primary, secondary, neutral, success, warning, danger
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#49B6E5` — Token from style foundations.
- **Secondary:** `#263D5B` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#111827` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- Favor Primary (#49B6E5) for CTA emphasis.
- Use Surface (#FFFFFF) for large backgrounds and cards.
- Keep body copy on Text (#111827) for legibility.

## 3. Typography

- **Scale:** 14/16/18/24/32/40
- **Families:** primary=Delius Swash Caps, display=Delius Swash Caps, mono=JetBrains Mono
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

- Buttons: primary action uses `#49B6E5`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#49B6E5) as the interaction signal.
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
