---
x-generated-by: "Feima Design, from tokens.css; edit tokens.css or the overlay, not this block"
version: alpha
name: "Matrix"
description: "A dark cyber-terminal visual language: mono typography everywhere, dense data layouts, and one terminal-green interaction accent."
colors:
  primary: "#2db58a"
  on-primary: "#06120d"
  background: "#0b0c14"
  surface: "#12141f"
  text: "#e8ecef"
  text-secondary: "#c4cad2"
  muted: "#6e7681"
  border: "#232734"
  success: "#2db58a"
  warning: "#eab308"
  danger: "#f87171"
typography:
  display:
    fontFamily: "Space Mono"
    fontSize: "60px"
    lineHeight: "1.15"
    letterSpacing: "0em"
  headline:
    fontFamily: "Space Mono"
    fontSize: "32px"
    lineHeight: "1.15"
    letterSpacing: "0em"
  title:
    fontFamily: "Space Mono"
    fontSize: "22px"
  body:
    fontFamily: "Space Mono"
    fontSize: "15px"
    lineHeight: "1.6"
  label:
    fontFamily: "Space Mono"
    fontSize: "13px"
  code:
    fontFamily: "Space Mono"
    fontSize: "13px"
rounded:
  sm: "4px"
  md: "6px"
  lg: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
---

# Matrix

> Category: Developer Tools

A dark cyber-terminal visual language: mono typography throughout, dense
data layouts, and one green interaction accent against a near-black canvas.

## Style Foundations

- **Visual style:** high-contrast, technical, terminal-inspired
- **Canvas:** near-black navy (`--bg`), with a slightly lighter dark panel
  tone (`--surface`) for cards and terminal windows.
- **Ink:** off-white (`--fg`) for headlines and primary text; a cool
  desaturated gray (`--muted`) for secondary/meta text — the terminal's
  "dimmed" text tier.
- **Accent:** a single terminal green (`--accent`), used for the logo mark,
  live-status badges, key numerals, and primary actions.
- **Typography:** monospace *everywhere* — display, body, and labels all
  share one mono face (`--font-display` / `--font-body` / `--font-mono`
  are the same family). This is the system's core identity: no humanist
  sans anywhere.
- **Shape:** small, precise radii — sharp and technical, not soft.
- **Layout:** dense, data-forward — favors compact stat panels and tight
  grids over generous whitespace.

## Colors

- **Background (near-black):** `#0B0C14`
- **Surface (panel):** `#12141F`
- **Foreground / ink:** `#E8ECEF`
- **Muted:** `#6E7681`
- **Border:** `#232734`
- **Accent (terminal green):** `#2DB58A`

## Typography

- Display, body, and mono: Space Mono (one face throughout)

## Craft notes

- Don't introduce a humanist sans anywhere in this system — the all-mono
  typography is the point, not a stylistic accent.
