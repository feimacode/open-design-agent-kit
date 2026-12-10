## Context

The kit's design loop (write, register, preview, check, steer, export, library) assumes an `.html` entry. An SVG design keeps that loop by giving the preview and checks a stage page that holds the SVG, while the file on disk stays a plain SVG.

## Decisions

### A stage page, not a wrapper file

The preview server and the check build a page in memory: the SVG inline at its own size on a neutral ground, a dark ground copy, and small-size copies (16, 32, 128 px). Nothing is written next to the file. Comments pick SVG elements by `data-od-id` (added on registration to top-level groups and named shapes, the same rule the import uses).

### Logo pack layout

```
logo-<name>/
  logo-<name>.svg               primary lockup (the registered design)
  logo-<name>-stacked.svg
  logo-<name>-mark.svg
  logo-<name>-one-colour.svg
  logo-<name>-reversed.svg
  favicon.svg, favicon-16.png, favicon-32.png, apple-touch-icon-180.png, icon-512.png
  usage.html                    clear space, minimum size, colours, do and don't
```

Variants are separate SVG designs in one collection, so each is previewed, checked and versioned. The mark is drawn once and reused by `<use>` while editing; exports flatten it.

### Icon settings

```
--icon-set: lucide;        /* or custom */
--icon-stroke: 1.5;        /* in 24-unit grid units */
--icon-size: 24px;
--icon-radius: 2;          /* corner on rectangles */
--icon-cap: round;         /* round | square | butt */
```

`get_feima_design_icons({ names?, search?, size?, designSystem? })` returns markup with `stroke-width`, `stroke-linecap` and `stroke-linejoin` set from the settings and `stroke="currentColor"`, plus `aria-hidden="true"` (the caller labels the button). Lucide is stroke-based on a 24 grid, so the settings apply cleanly; a custom set is returned as drawn.

### Why Lucide

ISC licence (attribution in `notices/`), about 1,600 icons, stroke-based on a 24 grid, already the set the extraction prompt most often names. Other open sets (Tabler, Phosphor) can be added later as `--icon-set` values.

### Guardrails

The logo skill checks the brief for another company's name or mark ("like Nike's swoosh") and steers to an original direction. Explorations show directions as plain marks; brand names in the brief appear only in the user's own wordmark.

## Risks

- Models draw complex marks poorly (SVGenius: accuracy falls by half from easy to hard SVGs). Mitigation: primitives on a grid, the 16 px render shown to the agent each round, and the SVG checks in [add-svg-checks](../add-svg-checks/).
- Bundle size: Lucide adds about 1 MB to the content package; acceptable next to the design systems.
