// Display fonts (openspec add-display-fonts): glyph parts to one clean outline
// with Skia PathKit (strokes outlined, overlaps merged), and the outline's
// geometry in font units (y up) for the builder and the checks.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { FontSpec, GlyphSource } from './fontGlyphs';

/* eslint-disable @typescript-eslint/no-explicit-any */
type PathKit = any;
let pathKit: Promise<PathKit> | undefined;

/** pathkit.wasm: bundled hosts copy it to <out>/preview/fontwasm/, dev runs read node_modules. */
async function pathKitWasm(): Promise<Buffer> {
  const candidates = [path.join(__dirname, 'preview', 'fontwasm', 'pathkit.wasm')];
  try {
    candidates.push(require.resolve('pathkit-wasm/bin/pathkit.wasm'));
  } catch {
    // Bundled: node_modules isn't there.
  }
  for (const file of candidates) {
    try {
      return await fs.readFile(file);
    } catch {
      // next
    }
  }
  throw new Error('pathkit.wasm is missing from this install (preview/fontwasm). Reinstall the package.');
}

/** Skia PathKit, loaded once. In Node its WebAssembly must come as wasmBinary (a file path makes it call fetch). */
export function loadPathKit(): Promise<PathKit> {
  pathKit ??= (async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const init = require('pathkit-wasm/bin/pathkit.js') as (opts: unknown) => Promise<PathKit>;
    return init({ wasmBinary: await pathKitWasm() });
  })();
  return pathKit;
}

export type Pt = [number, number];
/** One closed contour as commands in font units, y up. */
export type OutlineCmd = { type: 'M' | 'L'; x: number; y: number } | { type: 'Q'; x1: number; y1: number; x: number; y: number } | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number } | { type: 'Z' };

export interface GlyphOutline {
  name: string;
  unicode?: number;
  advance: number;
  cmds: OutlineCmd[];
  /** Flattened contours, for measuring. */
  polys: Pt[][];
  bounds?: { xMin: number; yMin: number; xMax: number; yMax: number };
  /** The merged outline as SVG path data in the glyph file's coordinates (y down). */
  svgPath: string;
  /** Whether any part was a stroke turned into an outline. */
  outlinedStroke: boolean;
}

/** Absolute M L H V Q C Z path data (PathKit's own output) to commands. */
function parseAbsolute(d: string): Array<[string, number[]]> {
  const out: Array<[string, number[]]> = [];
  for (const [, cmd, args] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/gi)) {
    out.push([cmd!.toUpperCase(), (args!.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number)]);
  }
  return out;
}

const r2 = (v: number): number => Math.round(v * 100) / 100;

/**
 * Merges a glyph's parts into one outline: each stroke outlined with its
 * width, cap and join, fills added, everything unioned and simplified so no
 * contours overlap and windings agree. Coordinates are rounded to whole font
 * units, y flipped (baseline at the ascender line in the SVG).
 */
export async function outlineGlyph(source: GlyphSource, spec: FontSpec): Promise<GlyphOutline> {
  const PK = await loadPathKit();
  let acc: any;
  let outlinedStroke = false;
  const add = (p: any): void => {
    if (!acc) {
      acc = p;
      return;
    }
    const next = PK.MakeFromOp(acc, p, PK.PathOp.UNION);
    acc.delete();
    p.delete();
    acc = next;
  };
  for (const part of source.parts) {
    const base = PK.FromSVGString(part.d);
    if (!base) continue;
    const [a, b, c, d, e, f] = part.matrix;
    if (a !== 1 || b !== 0 || c !== 0 || d !== 1 || e !== 0 || f !== 0) base.transform(a, c, e, b, d, f, 0, 0, 1);
    if (part.stroke) {
      const s = base.copy();
      const cap = part.stroke.cap === 'round' ? PK.StrokeCap.ROUND : part.stroke.cap === 'square' ? PK.StrokeCap.SQUARE : PK.StrokeCap.BUTT;
      const join = part.stroke.join === 'round' ? PK.StrokeJoin.ROUND : part.stroke.join === 'bevel' ? PK.StrokeJoin.BEVEL : PK.StrokeJoin.MITER;
      // The stroke scales with the element's transform, as in the browser.
      const scale = Math.sqrt(Math.abs(a * d - b * c)) || 1;
      if (s.stroke({ width: part.stroke.width * scale, cap, join, miter_limit: part.stroke.miterLimit })) {
        s.simplify();
        add(s);
        outlinedStroke = true;
      } else s.delete();
    }
    if (part.fill) {
      if (part.evenOdd) base.setFillType(PK.FillType.EVENODD);
      base.simplify();
      add(base);
    } else base.delete();
  }
  let svgPath = '';
  if (acc) {
    acc.simplify();
    svgPath = acc.toSVGString();
    acc.delete();
  }
  // To font units: x as drawn, y = ascender - svgY, rounded to whole units.
  const fx = (x: number): number => Math.round(x);
  const fy = (y: number): number => Math.round(spec.ascender - y);
  const cmds: OutlineCmd[] = [];
  const polys: Pt[][] = [];
  let poly: Pt[] = [];
  let cur: Pt = [0, 0];
  const flush = (): void => {
    if (poly.length > 2) polys.push(poly);
    poly = [];
  };
  for (const [cmd, n] of parseAbsolute(svgPath)) {
    if (cmd === 'M') {
      flush();
      cur = [fx(n[0]!), fy(n[1]!)];
      cmds.push({ type: 'M', x: cur[0], y: cur[1] });
      poly.push(cur);
      for (let i = 2; i + 1 < n.length; i += 2) {
        cur = [fx(n[i]!), fy(n[i + 1]!)];
        cmds.push({ type: 'L', x: cur[0], y: cur[1] });
        poly.push(cur);
      }
    } else if (cmd === 'L') {
      for (let i = 0; i + 1 < n.length; i += 2) {
        cur = [fx(n[i]!), fy(n[i + 1]!)];
        cmds.push({ type: 'L', x: cur[0], y: cur[1] });
        poly.push(cur);
      }
    } else if (cmd === 'Q') {
      for (let i = 0; i + 3 < n.length; i += 4) {
        const [x1, y1, x, y] = [fx(n[i]!), fy(n[i + 1]!), fx(n[i + 2]!), fy(n[i + 3]!)];
        for (let k = 1; k <= 8; k++) {
          const t = k / 8;
          const u = 1 - t;
          poly.push([u * u * cur[0] + 2 * u * t * x1 + t * t * x, u * u * cur[1] + 2 * u * t * y1 + t * t * y]);
        }
        cmds.push({ type: 'Q', x1, y1, x, y });
        cur = [x, y];
      }
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < n.length; i += 6) {
        const [x1, y1, x2, y2, x, y] = [fx(n[i]!), fy(n[i + 1]!), fx(n[i + 2]!), fy(n[i + 3]!), fx(n[i + 4]!), fy(n[i + 5]!)];
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const u = 1 - t;
          poly.push([u * u * u * cur[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x, u * u * u * cur[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y]);
        }
        cmds.push({ type: 'C', x1, y1, x2, y2, x, y });
        cur = [x, y];
      }
    } else if (cmd === 'Z') {
      cmds.push({ type: 'Z' });
      flush();
    }
  }
  flush();
  orientContours(cmds);
  let bounds: GlyphOutline['bounds'];
  for (const p of polys)
    for (const [x, y] of p) {
      if (!bounds) bounds = { xMin: x, yMin: y, xMax: x, yMax: y };
      else {
        bounds.xMin = Math.min(bounds.xMin, x);
        bounds.yMin = Math.min(bounds.yMin, y);
        bounds.xMax = Math.max(bounds.xMax, x);
        bounds.yMax = Math.max(bounds.yMax, y);
      }
    }
  if (bounds) bounds = { xMin: r2(bounds.xMin), yMin: r2(bounds.yMin), xMax: r2(bounds.xMax), yMax: r2(bounds.yMax) };
  return { name: source.name, unicode: source.unicode, advance: Math.round(source.advance), cmds, polys, bounds, svgPath, outlinedStroke };
}

type Seg = Exclude<OutlineCmd, { type: 'M' } | { type: 'Z' }>;

/**
 * Sets each contour's direction by how deeply it is nested: outer contours counter-clockwise (y up, the
 * PostScript rule), holes clockwise. PathKit's simplify leaves directions as they fall, and fonts fill
 * by the non-zero rule, so a hole drawn the same way as its outline would fill in.
 */
export function orientContours(cmds: OutlineCmd[]): void {
  const contours: Array<{ start: Pt; segs: Seg[] }> = [];
  for (const c of cmds) {
    if (c.type === 'M') contours.push({ start: [c.x, c.y], segs: [] });
    else if (c.type !== 'Z' && contours.length) contours[contours.length - 1]!.segs.push(c);
  }
  const ring = (k: { start: Pt; segs: Seg[] }): Pt[] => {
    const pts: Pt[] = [k.start];
    let cur = k.start;
    for (const sg of k.segs) {
      if (sg.type === 'Q') for (let i = 1; i <= 4; i++) { const t = i / 4, u = 1 - t; pts.push([u * u * cur[0] + 2 * u * t * sg.x1 + t * t * sg.x, u * u * cur[1] + 2 * u * t * sg.y1 + t * t * sg.y]); }
      else if (sg.type === 'C') for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; pts.push([u * u * u * cur[0] + 3 * u * u * t * sg.x1 + 3 * u * t * t * sg.x2 + t * t * t * sg.x, u * u * u * cur[1] + 3 * u * u * t * sg.y1 + 3 * u * t * t * sg.y2 + t * t * t * sg.y]); }
      else pts.push([sg.x, sg.y]);
      cur = [sg.x, sg.y];
    }
    return pts;
  };
  const rings = contours.map(ring);
  const area = (r: Pt[]): number => r.reduce((a, [x1, y1], i) => { const [x2, y2] = r[(i + 1) % r.length]!; return a + x1 * y2 - x2 * y1; }, 0) / 2;
  const inside = ([px, py]: Pt, r: Pt[]): boolean => {
    let hit = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]!, [xj, yj] = r[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const out: OutlineCmd[] = [];
  contours.forEach((k, i) => {
    const r = rings[i]!;
    // A point just inside this contour's first edge decides the nesting, not a vertex that may touch another contour.
    const [x0, y0] = r[0]!, [x1, y1] = r[1] ?? r[0]!;
    const probe: Pt = [(x0 + x1) / 2, (y0 + y1) / 2];
    const depth = rings.reduce((n, other, j) => (j !== i && inside(probe, other) ? n + 1 : n), 0);
    const wantCcw = depth % 2 === 0;
    let segs = k.segs;
    let start = k.start;
    if (area(r) > 0 !== wantCcw && segs.length) {
      const last = segs[segs.length - 1]!;
      if (last.x !== start[0] || last.y !== start[1]) segs = [...segs, { type: 'L', x: start[0], y: start[1] }];
      const rev: Seg[] = [];
      for (let s = segs.length - 1; s >= 0; s--) {
        const sg = segs[s]!;
        const from = s === 0 ? start : ([segs[s - 1]!.x, segs[s - 1]!.y] as Pt);
        if (sg.type === 'Q') rev.push({ type: 'Q', x1: sg.x1, y1: sg.y1, x: from[0], y: from[1] });
        else if (sg.type === 'C') rev.push({ type: 'C', x1: sg.x2, y1: sg.y2, x2: sg.x1, y2: sg.y1, x: from[0], y: from[1] });
        else rev.push({ type: 'L', x: from[0], y: from[1] });
      }
      start = [segs[segs.length - 1]!.x, segs[segs.length - 1]!.y];
      segs = rev;
    }
    out.push({ type: 'M', x: start[0], y: start[1] }, ...segs, { type: 'Z' });
  });
  cmds.splice(0, cmds.length, ...out);
}

/** Filled runs [x0, x1] along a horizontal line at height y (even-odd; outlines are simplified). */
export function runsAt(polys: Pt[][], y: number): Array<[number, number]> {
  const xs: number[] = [];
  for (const p of polys) {
    for (let i = 0; i < p.length; i++) {
      const [x0, y0] = p[i]!;
      const [x1, y1] = p[(i + 1) % p.length]!;
      if (y0 === y1) continue;
      if ((y >= Math.min(y0, y1)) && (y < Math.max(y0, y1))) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
    }
  }
  xs.sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];
  for (let i = 0; i + 1 < xs.length; i += 2) runs.push([xs[i]!, xs[i + 1]!]);
  return runs;
}
