## Context

SVG in the kit lives inside HTML pages. The browser already holds the final geometry and colours, so the export reads from the rendered page rather than re-parsing source files. The board export stays separate: a board is drawn from `board.json`, not a page.

## Decisions

### Parts, not pages

An export picks drawings: an `<svg>` element, or an element whose only visible content is one `<svg>` (a `figure` around a chart, a `div` around a logo). The check is on the rendered page: the element's box minus the SVG's box leaves no visible text, image or background. A page-level HTML-to-SVG converter was rejected: it either uses `foreignObject` (unreadable by Figma, Office, Canva and cutters) or re-implements text layout. A PDF already gives a vector copy of a whole page.

### Diagrams get their own serializer

Diagram nodes are HTML boxes on a CSS grid. After the runtime runs, `diagramSvg` reads each node's box, fill, border, radius and label lines (from `Range.getClientRects` per line) and writes `rect` and `text`, then appends the connector SVG the runtime already drew. Icons inside nodes that are inline SVG are nested as `<g>`; pictures are refused with a finding.

### One pipeline

```
pick element(s) -> render in kit browser -> clone SVG
  -> inline computed paint (fill, stroke, stroke-width, opacity, font) as attributes
  -> resolve var()/currentColor (unless profile keeps them)
  -> outline text (profiles canva, print)
  -> strip unsafe and unused -> unique ids -> svgo (fixed preset)
  -> profile limits -> write file + findings
```

### Profiles as data

```ts
interface SvgProfile {
  id: 'web' | 'office' | 'figma' | 'canva' | 'print';
  keepCurrentColor: boolean;
  text: 'live' | 'outline';
  styleElement: boolean;       // false: presentation attributes only
  svgVersion?: '1.1';
  maxBytes?: number;           // canva: 3 MiB
  report: string[];            // features to report: gradients, masks, filters, clip paths
}
```

Cut profiles (Cricut, laser) join this table in a later change.

### Text outlining

`opentype.js` reads the font files the design already loads (Google Fonts URLs or files under the design folder), shaped per text run with the computed size, letter spacing and anchor. Kerning comes from the font's `kern`/`GPOS` as opentype.js supports it; complex scripts (Arabic, Indic) keep live text and are reported, because opentype.js does not shape them.

## Risks

- Fonts the kit can't download in a locked-down network keep live text; the reply says so.
- `svgo` presets change between versions; the preset is pinned in code and tests compare output.
