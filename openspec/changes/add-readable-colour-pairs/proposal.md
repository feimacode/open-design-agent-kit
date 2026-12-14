Roadmap area: Design systems, Design quality and steering

## Why

The check reports contrast failures after a design is built; the tokens could prevent most of them. Each bundled design system stores a flat list of colours with no guarantee about which pairs are readable. Measured on 9 November 2026 (Astryx study): `--accent-on` fails 4.5:1 on `--accent` in 62 of 198 systems, `--warn` used as text fails 4.5:1 on `--bg` in 136, and only 1 `tokens.css` has dark values although about 40 `DESIGN.md` files describe a dark look. `parseTokensCss` reads only the top-level `:root` block, so dark values a system does declare are never used.

Material 3, Fluent and Apple's system colours all solve this the same way: every fill colour has a paired "on" colour guaranteed readable on it, and every role has a light and a dark value. The chart-tokens change already derives colours at resolve time with contrast adjustment and is waiting on this change for its dark values (task 1.2 of `add-chart-tokens`).

## What Changes

- **Readable pairs, derived at resolve time.** `resolveDesignSystemTokens()` appends, before the chart vocabulary:
  - `--accent-on` kept when it reaches 4.5:1 on `--accent`; otherwise replaced by the declared value's hue adjusted in OKLCH lightness, or white or near-black, whichever reaches 4.5:1 closest to the declared colour. The original is kept as `--accent-on-declared` and the change is listed in the result's `adjusted` field.
  - `--success-on`, `--warn-on`, `--danger-on`: text on each status fill, at least 4.5:1.
  - `--accent-text`, `--success-text`, `--warn-text`, `--danger-text`: each colour adjusted in lightness until it reaches 4.5:1 on `--bg` and on `--surface`, for use as text or links.
  - A name the system declares keeps its value when it already meets the bar.
- **Dark values.** `parseTokensCss` also reads a dark block: `@media (prefers-color-scheme: dark) { :root { … } }`, `[data-theme="dark"]`, `[data-mode="dark"]` or `.dark`. A system with no dark block gets derived dark values for the colour roles only: background, surface and foreground mirrored in OKLCH lightness keeping their hue and chroma, accent and status colours adjusted to keep 3:1 against the dark background, and every pair above derived again against the dark values.
- **Dark only when asked.** The brief's token CSS gains a dark block only when the brief or the design system asks for dark mode or a theme switch, or the system's `DESIGN.md` describes a dark look. Otherwise designs stay light, as today.
- **In the brief and exports.** The brief's colour section says which pair to use where ("text on the accent: `--accent-on`; status text: `--warn-text`"). `export_feima_design_design_system`, the Claude Design builds and the design-system preview show the pairs and, when present, a dark swatch row.
- **A content check.** A unit test resolves all 198 bundled systems and asserts every pair reaches its bar in light and dark.

## Capabilities

### New Capabilities
- `readable-colour-pairs`: derived pairs and text-safe colours, the dark-block parsing and derivation, when dark values reach a design, and the all-systems test.

### Modified Capabilities
None. The chart-tokens change reuses the derived dark values through its own open task.

## Impact

- New `packages/core/src/generation/colourPairs.ts` using `colorMix.ts` (`contrastRatio`, OKLab conversion).
- `designSystemTokens.ts`: dark block parsing, `adjusted` and `derivedPairs` in the result, a `dark` token map.
- `composeInstructions.ts` (colour pair lines, dark block), `designSystemExport.ts`, `claudeDesignSystem.ts`, `designSystemPreview.ts`.
- `chartVocabulary.ts` derives dark values once this lands (closes task 1.2 of `add-chart-tokens`).
- Vendored `tokens.css` files and the token schema stay unchanged.
- Docs: design systems guide (a "Readable colour pairs and dark mode" section), the design quality guide, CHANGELOG, roadmap.
