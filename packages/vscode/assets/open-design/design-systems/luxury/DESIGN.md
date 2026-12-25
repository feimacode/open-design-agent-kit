---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Luxury"
description: "High-end dark aesthetic with bold headings, monochromatic palette, and premium feel for luxury brand experiences."
colors:
  primary: "#c6a15b"
  on-primary: "#080706"
  background: "#080706"
  surface: "#151310"
  text: "#fff8ea"
  text-secondary: "#d8cdb7"
  muted: "#9f927c"
  border: "#3a3020"
  success: "#5fa36a"
  warning: "#d8a94f"
  danger: "#d85a52"
typography:
  display:
    fontFamily: "Didot"
    fontSize: "96px"
    lineHeight: "0.98"
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Didot"
    fontSize: "44px"
    lineHeight: "0.98"
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Didot"
    fontSize: "28px"
  body:
    fontFamily: "Avenir Next"
    fontSize: "16px"
    lineHeight: "1.6"
  label:
    fontFamily: "Avenir Next"
    fontSize: "14px"
  code:
    fontFamily: "SF Mono"
    fontSize: "14px"
rounded:
  sm: "8px"
  md: "14px"
  lg: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Luxury

> Category: Professional & Corporate
> High-end dark aesthetic with bold headings, monochromatic palette, and premium feel for luxury brand experiences.

## 1. Visual Theme & Atmosphere

High-end dark aesthetic with bold headings, monochromatic palette, and premium feel for luxury brand experiences.

- **Visual style:** modern, bold, big headings
- **Color stance:** primary
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#FAFAFA` — Token from style foundations.
- **Secondary:** `#FAFAFA` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#000000` — Token from style foundations.
- **Text:** `#FFFFFF` — Token from style foundations.
- **Neutral:** `#000000` — Derived from the surface token for official format compatibility.

- Favor Primary (#FAFAFA) for CTA emphasis.
- Use Surface (#000000) for large backgrounds and cards.
- Keep body copy on Text (#FFFFFF) for legibility.

## 3. Typography

- **Scale:** desktop-first expressive scale
- **Families:** primary=Oswald, display=Oswald, mono=JetBrains Mono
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

- Buttons: primary action uses `#FAFAFA`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#FAFAFA) as the interaction signal.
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
