---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Premium"
description: "Apple-inspired premium aesthetic with precise spacing, modern typography, and a refined, polished visual language."
colors:
  primary: "#a06a3b"
  on-primary: "#ffffff"
  background: "#faf8f4"
  surface: "#ffffff"
  text: "#1c1b19"
  text-secondary: "#4b4740"
  muted: "#746d63"
  border: "#ded6c9"
  success: "#3f8f5f"
  warning: "#c4872c"
  danger: "#b84a4a"
typography:
  display:
    fontFamily: "Canela"
    fontSize: "84px"
    lineHeight: "1.02"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Canela"
    fontSize: "40px"
    lineHeight: "1.02"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Canela"
    fontSize: "26px"
  body:
    fontFamily: "Inter"
    fontSize: "16px"
    lineHeight: "1.58"
  label:
    fontFamily: "Inter"
    fontSize: "14px"
  code:
    fontFamily: "IBM Plex Mono"
    fontSize: "14px"
rounded:
  sm: "10px"
  md: "16px"
  lg: "28px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Premium

> Category: Professional & Corporate
> Apple-inspired premium aesthetic with precise spacing, modern typography, and a refined, polished visual language.

## 1. Visual Theme & Atmosphere

Apple-inspired premium aesthetic with precise spacing, modern typography, and a refined, polished visual language.

- **Visual style:** modern
- **Color stance:** primary, neutral, success, warning, danger
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#3B82F6` — Token from style foundations.
- **Secondary:** `#8B5CF6` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#111827` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- Favor Primary (#3B82F6) for CTA emphasis.
- Use Surface (#FFFFFF) for large backgrounds and cards.
- Keep body copy on Text (#111827) for legibility.

## 3. Typography

- **Scale:** 12/14/16/18/24/30/36
- **Families:** primary=Inter, display=Inter, mono=JetBrains Mono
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

- Buttons: primary action uses `#3B82F6`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#3B82F6) as the interaction signal.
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
