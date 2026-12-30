---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Immersive"
description: "An exhibit-style, game-like interface: a continuous deep-green canvas, chunky comic-panel outlines, and a bright magenta pop reserved for highlights."
colors:
  primary: "#f062b0"
  on-primary: "#1a0d15"
  background: "#0b5c34"
  surface: "#14713f"
  text: "#f5faf6"
  text-secondary: "#dcefe0"
  muted: "#b9d6c2"
  border: "#f5faf6"
  success: "#4ade80"
  warning: "#fbbf24"
  danger: "#f87171"
typography:
  display:
    fontFamily: "Oswald"
    fontSize: "76px"
    lineHeight: "1.05"
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Oswald"
    fontSize: "40px"
    lineHeight: "1.05"
    letterSpacing: "0.01em"
  title:
    fontFamily: "Oswald"
    fontSize: "27px"
  body:
    fontFamily: "Inter"
    fontSize: "16px"
    lineHeight: "1.5"
  label:
    fontFamily: "Inter"
    fontSize: "14px"
  code:
    fontFamily: "JetBrains Mono"
    fontSize: "14px"
rounded:
  sm: "10px"
  md: "16px"
  lg: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Immersive

> Category: Bold & Expressive

An exhibit-style interface that blends storytelling and game-like
interaction: a continuous deep-green canvas throughout (not a white system
with green accents), chunky comic-panel outlines on every card, and a
bright magenta pop reserved for badges and highlights.

## Style Foundations

- **Visual style:** bold, high-contrast, exhibit/game-like
- **Canvas:** a deep forest green (`--bg`) runs the whole page. Card
  surfaces (`--surface`) stay in the same dark-green family, just a touch
  lighter — this is a unified dark system, not a light-panel-on-dark-canvas
  mashup, so text stays legible everywhere without a separate "on-card"
  color.
- **Ink:** near-white (`--fg`) for headlines and body text throughout, on
  both the canvas and card surfaces.
- **Accent:** a bright magenta/pink (`--accent`) reserved for badges and key
  highlights — the single "pop" color against the green base.
- **Borders / outline:** a light, near-white outline (`--border`) traces
  every card, button, and badge at a visible 2px weight — the system's
  comic-panel signature, translated to read on a dark surface (a black
  outline, as a print reference might use, would vanish against this
  canvas — the outline has to be light here).
- **Typography:** a bold condensed display face (`--font-display`) for
  oversized headlines; body copy in a clean, readable sans (`--font-body`).

## Colors

- **Background (deep green canvas):** `#0B5C34`
- **Surface (card, same family, lighter):** `#14713F`
- **Foreground / ink:** `#F5FAF6`
- **Muted:** `#B9D6C2`
- **Border (light outline, 2px):** `#F5FAF6`
- **Accent (magenta pop):** `#F062B0`

## Typography

- Display (headlines): Oswald
- Body & UI: a clean sans (e.g. Inter)
- Mono / labels: JetBrains Mono

## Craft notes

- Keep the magenta accent rare (badges, a single key highlight) so it reads
  as a pop, not a second base color.
- The signature outline is always light-on-dark here, at a visible 2px+
  weight, never a soft 1px hairline.
