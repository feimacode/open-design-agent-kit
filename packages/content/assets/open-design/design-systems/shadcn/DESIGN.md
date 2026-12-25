---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Shadcn"
description: "Shadcn/ui-inspired design with minimal, clean components, monochrome palette, and utility-first patterns."
colors:
  primary: "#000000"
  on-primary: "#ffffff"
  background: "#ffffff"
  surface: "#ffffff"
  text: "#111827"
  text-secondary: "#111827"
  muted: "#64748b"
  border: "#e5e7eb"
  success: "#16a34a"
  warning: "#d97706"
  danger: "#dc2626"
typography:
  display:
    fontFamily: "Geist"
    fontSize: "48px"
    lineHeight: "1.2"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Geist"
    fontSize: "32px"
    lineHeight: "1.2"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Geist"
    fontSize: "24px"
  body:
    fontFamily: "Geist"
    fontSize: "16px"
    lineHeight: "1.5"
  label:
    fontFamily: "Geist"
    fontSize: "14px"
  code:
    fontFamily: "Fira Code"
    fontSize: "14px"
rounded:
  sm: "6px"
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

# Design System Inspired by Shadcn

> Category: Modern & Minimal
> Shadcn/ui-inspired design with minimal, clean components, monochrome palette, and utility-first patterns.

## 1. Visual Theme & Atmosphere

Shadcn/ui-inspired design with minimal, clean components, monochrome palette, and utility-first patterns.

- **Visual style:** minimal, clean
- **Color stance:** primary, secondary
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#000000` — Token from style foundations.
- **Secondary:** `#111111` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#111827` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- Favor Primary (#000000) for CTA emphasis.
- Use Surface (#FFFFFF) for large backgrounds and cards.
- Keep body copy on Text (#111827) for legibility.

## 3. Typography

- **Scale:** 12/14/16/20/24/32
- **Families:** primary=Geist, display=Geist, mono=Fira Code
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

- Buttons: primary action uses `#000000`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#000000) as the interaction signal.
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
