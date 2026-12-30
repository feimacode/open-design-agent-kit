---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Publication"
description: "Print-inspired visual language for books, magazines, and reports with editorial grids and expressive typography."
colors:
  primary: "#c1121f"
  on-primary: "#ffffff"
  background: "#ffffff"
  surface: "#f6f6f6"
  text: "#0b0b0b"
  text-secondary: "#333333"
  muted: "#666666"
  border: "#d6d6d6"
  success: "#0f8a3b"
  warning: "#d99a00"
  danger: "#b00020"
typography:
  display:
    fontFamily: "Franklin Gothic"
    fontSize: "88px"
    lineHeight: "0.98"
    letterSpacing: "-0.018em"
  headline:
    fontFamily: "Franklin Gothic"
    fontSize: "42px"
    lineHeight: "0.98"
    letterSpacing: "-0.018em"
  title:
    fontFamily: "Franklin Gothic"
    fontSize: "28px"
  body:
    fontFamily: "Georgia"
    fontSize: "17px"
    lineHeight: "1.58"
  label:
    fontFamily: "Georgia"
    fontSize: "14px"
  code:
    fontFamily: "IBM Plex Mono"
    fontSize: "14px"
rounded:
  sm: "0px"
  md: "0px"
  lg: "0px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Publication

> Category: Creative & Artistic
> Print-inspired visual language for books, magazines, and reports with editorial grids and expressive typography.

## 1. Visual Theme & Atmosphere

Print-inspired visual language for books, magazines, and reports with editorial grids and expressive typography.

- **Visual style:** modern, editorial
- **Color stance:** primary, neutral, success, warning, danger
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#A855F7` — Token from style foundations.
- **Secondary:** `#0A1829` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#0A1829` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- Favor Primary (#A855F7) for CTA emphasis.
- Use Surface (#FFFFFF) for large backgrounds and cards.
- Keep body copy on Text (#0A1829) for legibility.

## 3. Typography

- **Scale:** desktop-first expressive scale
- **Families:** primary=Nunito, display=Oswald, mono=JetBrains Mono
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

- Buttons: primary action uses `#A855F7`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#A855F7) as the interaction signal.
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
