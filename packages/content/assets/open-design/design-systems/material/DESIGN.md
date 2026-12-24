---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Material"
description: "Google's Material Design with layered surfaces, dynamic theming, built-in motion, and responsive cross-platform patterns."
colors:
  primary: "#1a73e8"
  on-primary: "#ffffff"
  background: "#f8fafd"
  surface: "#ffffff"
  text: "#202124"
  text-secondary: "#3c4043"
  muted: "#5f6368"
  border: "#dadce0"
  success: "#188038"
  warning: "#f9ab00"
  danger: "#d93025"
typography:
  display:
    fontFamily: "Google Sans"
    fontSize: "64px"
    lineHeight: "1.12"
    letterSpacing: "0px"
  headline:
    fontFamily: "Google Sans"
    fontSize: "32px"
    lineHeight: "1.12"
    letterSpacing: "0px"
  title:
    fontFamily: "Google Sans"
    fontSize: "24px"
  body:
    fontFamily: "Roboto"
    fontSize: "16px"
    lineHeight: "1.5"
  label:
    fontFamily: "Roboto"
    fontSize: "14px"
  code:
    fontFamily: "Roboto Mono"
    fontSize: "14px"
rounded:
  sm: "4px"
  md: "12px"
  lg: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Material

> Category: Professional & Corporate
> Google's Material Design with layered surfaces, dynamic theming, built-in motion, and responsive cross-platform patterns.

## 1. Visual Theme & Atmosphere

Google's Material Design with layered surfaces, dynamic theming, built-in motion, and responsive cross-platform patterns.

- **Visual style:** modern, minimal, clean
- **Color stance:** primary, secondary, neutral, success, warning, danger
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#6442D6` — Token from style foundations.
- **Secondary:** `#C8B3FD` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#111827` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- Favor Primary (#6442D6) for CTA emphasis.
- Use Surface (#FFFFFF) for large backgrounds and cards.
- Keep body copy on Text (#111827) for legibility.

## 3. Typography

- **Scale:** 12/14/16/20/24/32
- **Families:** primary=Inter, display=Roboto, mono=Fira Code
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

- Buttons: primary action uses `#6442D6`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#6442D6) as the interaction signal.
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
