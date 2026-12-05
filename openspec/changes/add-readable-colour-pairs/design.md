## Context

`resolveDesignSystemTokens()` builds the token map from `tokens.css`, `tokens.override.css`, `DESIGN.md` identity picks and schema fallbacks, then appends the derived motion and chart vocabularies. `colorMix.ts` has parsing for every CSS colour format, OKLab conversion and `contrastRatio`. The token schema and `packages/content/assets/` are synced from upstream and never edited by hand.

## Goals / Non-Goals

**Goals:** a design built only from the kit's tokens cannot fail text contrast because of the tokens; every system can produce a credible dark mode on request.

**Non-Goals:** hand-tuning 198 dark palettes; APCA as the bar (WCAG 3 has not chosen an algorithm); changing upstream files. An upstream proposal for paired roles in the schema can follow once this has been used.

## Decisions

### Adjust lightness, keep hue

Brands care most about hue. Changing only OKLCH lightness (and chroma only when the colour leaves sRGB) keeps "our blue" recognisably blue while reaching 4.5:1. White or near-black is used when it is closer to the declared colour than any adjusted tint.

### Replace a failing `--accent-on`, keep the original

Silently keeping a failing pair means every button built from it fails the check. Replacing it is what the check would ask the agent to do anyway. The declared value stays available as `--accent-on-declared`, and the preview page marks the swatch "adjusted for contrast" so the change is visible.

### Separate `-text` colours

A status colour that works as a badge fill (`--warn`, a yellow) rarely works as text on white. Material's "on" and "container" roles separate these. A separate `--warn-text` lets the fill keep its brand value.

### Derived dark values are a starting point

Mirroring lightness in OKLCH gives a usable dark theme for most systems, not a designed one. It is used only when dark mode is asked for, and a system's own dark block always wins. The preview page shows both, so a person can judge and override.

## Risks / Trade-offs

- **Brand drift.** An adjusted `--accent-text` can look darker than the brand's own link colour. The `adjusted` list and the preview make this visible; a system can declare its own.
- **Overlapping derivation with chart colours.** Both use the same helpers in `colorMix.ts`; chart colours derive after pairs so they see the final values.
- **Existing designs.** A design already built with a failing `--accent-on` gets the new value the next time its tokens are written. The CHANGELOG says so.
