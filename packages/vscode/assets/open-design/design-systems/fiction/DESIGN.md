---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Fiction"
description: "A playful storybook-inspired interface: warm cream surfaces, chunky black outlines on every card and control, and a confident violet accent."
colors:
  primary: "#7c5cfc"
  on-primary: "#0a0a0a"
  background: "#fce6c8"
  surface: "#fff8ec"
  text: "#1e1b18"
  text-secondary: "#322c26"
  muted: "#6b6259"
  border: "#1e1b18"
  success: "#16a34a"
  warning: "#d97706"
  danger: "#dc2626"
typography:
  display:
    fontFamily: "Cossette Texte"
    fontSize: "72px"
    lineHeight: "1.12"
    letterSpacing: "0em"
  headline:
    fontFamily: "Cossette Texte"
    fontSize: "38px"
    lineHeight: "1.12"
    letterSpacing: "0em"
  title:
    fontFamily: "Cossette Texte"
    fontSize: "26px"
  body:
    fontFamily: "Nunito"
    fontSize: "16px"
    lineHeight: "1.55"
  label:
    fontFamily: "Nunito"
    fontSize: "14px"
  code:
    fontFamily: "JetBrains Mono"
    fontSize: "14px"
rounded:
  sm: "12px"
  md: "20px"
  lg: "28px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Fiction

> Category: Bold & Expressive

A playful, storybook-inspired interface: warm cream surfaces, chunky black
outlines on every card and control, and a confident violet accent — built
for indie presses, classrooms, and anything that wants to feel hand-crafted
rather than corporate.

## Style Foundations

- **Visual style:** playful, illustrated, storybook
- **Canvas:** a warm cream/peach surface (`--bg`) — never white; this is a
  picture-book page, not a spreadsheet.
- **Ink:** near-black (`--fg`), used both for text and for the system's
  signature **chunky 2–3px outlines** on cards, buttons, and badges.
- **Accent:** a single confident violet (`--accent`) for primary actions.
  Content itself (illustration tiles, category cards) is free to use a
  playful multicolor palette, but the *interface* — buttons, links, focus
  states — stays to this one accent.
- **Borders:** always the near-black ink color, always visible, always
  2–3px — never a soft hairline. This is the single signature move: every
  card, button, and badge is outlined like a panel in a picture book.
- **Typography:** a big, expressive display face (`--font-display`) for
  headlines; body copy steps down to a warm, readable sans (`--font-body`)
  so long captions stay easy to read.
- **Shape:** generously rounded corners on cards and pills on buttons —
  soft shapes wrapped in a hard outline is the core visual joke of the
  system.

## Colors

- **Background (cream):** `#FCE6C8`
- **Surface (card face):** `#FFF8EC`
- **Foreground / ink & outline:** `#1E1B18`
- **Muted / captions:** `#6B6259`
- **Border (always ink, always 2–3px):** `#1E1B18`
- **Accent (violet):** `#7C5CFC`

## Typography

- Display (headlines): Cossette Texte
- Body & UI: a warm humanist sans (e.g. Nunito)
- Mono / labels: JetBrains Mono

## Craft notes

- Borders are thick (2–3px) and always ink-black, never a light gray
  hairline — a thin border on this system reads as a bug, not a variant.
- Reserve the violet accent for interface actions only; illustrated content
  tiles may use their own bright colors freely.
