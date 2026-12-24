---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Gradient"
description: "Smooth color transitions and gradient-rich surfaces for modern, playful interfaces with visual depth."
colors:
  primary: "#7c3aed"
  on-primary: "#ffffff"
  background: "#f7f3ff"
  surface: "#ffffff"
  text: "#191225"
  text-secondary: "#443856"
  muted: "#746985"
  border: "#ddd2f2"
  success: "#10b981"
  warning: "#f59e0b"
  danger: "#ef4444"
typography:
  display:
    fontFamily: "Space Grotesk"
    fontSize: "86px"
    lineHeight: "1.02"
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Space Grotesk"
    fontSize: "40px"
    lineHeight: "1.02"
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Space Grotesk"
    fontSize: "26px"
  body:
    fontFamily: "Montserrat"
    fontSize: "16px"
    lineHeight: "1.52"
  label:
    fontFamily: "Montserrat"
    fontSize: "14px"
  code:
    fontFamily: "JetBrains Mono"
    fontSize: "14px"
rounded:
  sm: "12px"
  md: "20px"
  lg: "32px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Design System Inspired by Gradient

> Category: Morphism & Effects
> Smooth color transitions and gradient-rich surfaces for modern, playful interfaces with visual depth.

## 1. Visual Theme & Atmosphere

Smooth color transitions and gradient-rich surfaces for modern, playful interfaces with visual depth.

- **Visual style:** modern, playful
- **Color stance:** primary, secondary, neutral, success, warning, danger
- **Design intent:** Keep outputs recognizable to this style family while preserving usability and readability.

## 2. Color

- **Primary:** `#990FFA` — Token from style foundations.
- **Secondary:** `#E60076` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#111827` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- Favor Primary (#990FFA) for CTA emphasis.
- Use Surface (#FFFFFF) for large backgrounds and cards.
- Keep body copy on Text (#111827) for legibility.

## 3. Typography

- **Scale:** 12/14/16/18/24/30/36
- **Families:** primary=Montserrat, display=Space Grotesk, mono=JetBrains Mono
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

- Buttons: primary action uses `#990FFA`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#990FFA) as the interaction signal.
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
