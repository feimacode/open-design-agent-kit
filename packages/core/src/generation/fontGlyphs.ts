// Display fonts from SVG glyphs (openspec add-display-fonts): glyph names, the
// font source (font.json) and reading one glyph SVG into outline paths.
// Kept apart from the builder so checks and the stage can read sources too.
import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';

/** Glyph name -> code point for ASCII and common punctuation (Adobe Glyph List names). */
const AGL: Record<string, number> = (() => {
  const m: Record<string, number> = {};
  const ascii = [
    'space', 'exclam', 'quotedbl', 'numbersign', 'dollar', 'percent', 'ampersand', 'quotesingle', 'parenleft', 'parenright', 'asterisk', 'plus', 'comma', 'hyphen', 'period', 'slash',
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'colon', 'semicolon', 'less', 'equal', 'greater', 'question', 'at',
  ];
  ascii.forEach((n, i) => (m[n] = 0x20 + i));
  for (let c = 0x41; c <= 0x5a; c++) m[String.fromCharCode(c)] = c;
  ['bracketleft', 'backslash', 'bracketright', 'asciicircum', 'underscore', 'grave'].forEach((n, i) => (m[n] = 0x5b + i));
  for (let c = 0x61; c <= 0x7a; c++) m[String.fromCharCode(c)] = c;
  ['braceleft', 'bar', 'braceright', 'asciitilde'].forEach((n, i) => (m[n] = 0x7b + i));
  Object.assign(m, {
    exclamdown: 0xa1, cent: 0xa2, sterling: 0xa3, yen: 0xa5, section: 0xa7, copyright: 0xa9, guillemotleft: 0xab, registered: 0xae, degree: 0xb0,
    periodcentered: 0xb7, guillemotright: 0xbb, questiondown: 0xbf, multiply: 0xd7, divide: 0xf7, endash: 0x2013, emdash: 0x2014, quoteleft: 0x2018,
    quoteright: 0x2019, quotesinglbase: 0x201a, quotedblleft: 0x201c, quotedblright: 0x201d, quotedblbase: 0x201e, bullet: 0x2022, ellipsis: 0x2026,
    Euro: 0x20ac, trademark: 0x2122, arrowright: 0x2192, arrowleft: 0x2190,
  });
  return m;
})();
const AGL_BY_CODE = new Map(Object.entries(AGL).map(([n, c]) => [c, n]));

/** The code point a glyph file name stands for (`A`, `zero`, `uni00E9`, `u1F600`), or undefined. */
export function unicodeForGlyphName(name: string): number | undefined {
  if (name in AGL) return AGL[name];
  const uni = /^uni([0-9A-Fa-f]{4})$/.exec(name) ?? /^u([0-9A-Fa-f]{4,6})$/.exec(name);
  return uni ? parseInt(uni[1]!, 16) : undefined;
}

/** The glyph file name for a code point (`A` for A, `zero` for 0, `uni00E9` otherwise). */
export function glyphNameForCode(code: number): string {
  return AGL_BY_CODE.get(code) ?? (code <= 0xffff ? `uni${code.toString(16).toUpperCase().padStart(4, '0')}` : `u${code.toString(16).toUpperCase()}`);
}

export type FontLicence = 'all-rights-reserved' | 'OFL-1.1';

export interface FontSpec {
  family: string;
  style: string;
  weight: number;
  version: string;
  unitsPerEm: number;
  ascender: number;
  descender: number;
  capHeight: number;
  xHeight: number;
  /** How far round shapes may pass the baseline and cap height, in font units. */
  overshoot: number;
  /** Characters the font promises (default: whatever glyph files exist). */
  characters?: string;
  owner?: string;
  designer?: string;
  licence: FontLicence;
  /** Kerning pairs in font units: { "A V": -60 } (glyph names or characters, space-separated). */
  kerning: Record<string, number>;
  /** Code point overrides by glyph name. */
  unicodes: Record<string, number>;
  /** Sample lines for the specimen. */
  samples: string[];
}

export const FONT_DEFAULTS = { unitsPerEm: 1000, ascender: 800, descender: -200, capHeight: 700, xHeight: 500, overshoot: 12 } as const;

/** Reads font.json, filling defaults; throws with the field at fault. */
export function readFontSpec(json: unknown): FontSpec {
  if (!json || typeof json !== 'object') throw new Error('font.json must be an object with at least "family".');
  const o = json as Record<string, unknown>;
  const family = typeof o.family === 'string' ? o.family.trim() : '';
  if (!family) throw new Error('font.json needs "family" (the font\'s name, e.g. "Kiln Display").');
  if (!/^[A-Za-z0-9 ]{1,31}$/.test(family)) throw new Error('font.json "family" may hold only letters, digits and spaces, at most 31 characters.');
  const num = (k: string, def: number, min: number, max: number): number => {
    const v = o[k];
    if (v === undefined) return def;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`font.json "${k}" must be a number from ${min} to ${max}.`);
    return Math.round(v);
  };
  const unitsPerEm = num('unitsPerEm', FONT_DEFAULTS.unitsPerEm, 16, 16384);
  const licence = o.licence ?? o.license;
  if (licence !== undefined && licence !== 'all-rights-reserved' && licence !== 'OFL-1.1') throw new Error('font.json "licence" is "all-rights-reserved" (default) or "OFL-1.1".');
  const kerning: Record<string, number> = {};
  if (o.kerning && typeof o.kerning === 'object' && !Array.isArray(o.kerning)) {
    for (const [pair, v] of Object.entries(o.kerning as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v)) kerning[pair] = Math.round(v);
  } else if (Array.isArray(o.kerning)) {
    for (const k of o.kerning) {
      const r = k as Record<string, unknown>;
      if (typeof r?.left === 'string' && typeof r.right === 'string' && typeof r.value === 'number') kerning[`${r.left} ${r.right}`] = Math.round(r.value);
    }
  }
  const unicodes: Record<string, number> = {};
  if (o.unicodes && typeof o.unicodes === 'object') for (const [n, v] of Object.entries(o.unicodes as Record<string, unknown>)) if (typeof v === 'number') unicodes[n] = v;
  const style = typeof o.style === 'string' && o.style.trim() ? o.style.trim() : 'Regular';
  if (!/^[A-Za-z0-9 ]{1,31}$/.test(style)) throw new Error('font.json "style" may hold only letters, digits and spaces.');
  return {
    family,
    style,
    weight: num('weight', 400, 100, 900),
    version: typeof o.version === 'string' && /^\d+\.\d{1,3}$/.test(o.version) ? o.version : '1.000',
    unitsPerEm,
    ascender: num('ascender', Math.round(unitsPerEm * 0.8), 0, unitsPerEm * 2),
    descender: -Math.abs(num('descender', Math.round(unitsPerEm * -0.2), -unitsPerEm * 2, unitsPerEm * 2)),
    capHeight: num('capHeight', Math.round(unitsPerEm * 0.7), 1, unitsPerEm * 2),
    xHeight: num('xHeight', Math.round(unitsPerEm * 0.5), 1, unitsPerEm * 2),
    overshoot: num('overshoot', Math.round(unitsPerEm * 0.012), 0, unitsPerEm / 10),
    characters: typeof o.characters === 'string' ? o.characters : undefined,
    owner: typeof o.owner === 'string' && o.owner.trim() ? o.owner.trim() : undefined,
    designer: typeof o.designer === 'string' && o.designer.trim() ? o.designer.trim() : undefined,
    licence: (licence as FontLicence | undefined) ?? 'all-rights-reserved',
    kerning,
    unicodes,
    samples: Array.isArray(o.samples) ? o.samples.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 6) : [],
  };
}

/** One drawing element of a glyph, as an SVG path with its paint (in SVG coordinates, y down). */
export interface GlyphPart {
  d: string;
  /** 2D affine matrix [a, b, c, d, e, f] from transforms on the element and its groups. */
  matrix: [number, number, number, number, number, number];
  fill: boolean;
  evenOdd: boolean;
  stroke?: { width: number; cap: 'butt' | 'round' | 'square'; join: 'miter' | 'round' | 'bevel'; miterLimit: number };
}

export interface GlyphSource {
  name: string;
  unicode?: number;
  advance: number;
  parts: GlyphPart[];
  /** Elements that draw nothing (no fill and no stroke), by tag. */
  invisible: string[];
  /** Problems reading the file (viewBox, units). */
  problems: string[];
}

type Matrix = GlyphPart['matrix'];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

/** Parses an SVG transform list into one matrix. */
export function parseTransform(value: string | undefined): Matrix {
  let m: Matrix = IDENTITY;
  if (!value) return m;
  for (const [, fn, args] of value.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const a = (args ?? '').split(/[\s,]+/).filter(Boolean).map(Number);
    let t: Matrix = IDENTITY;
    if (fn === 'matrix' && a.length === 6) t = a as Matrix;
    else if (fn === 'translate') t = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0];
    else if (fn === 'scale') t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0];
    else if (fn === 'rotate') {
      const r = ((a[0] ?? 0) * Math.PI) / 180;
      const [cx, cy] = [a[1] ?? 0, a[2] ?? 0];
      t = mul(mul([1, 0, 0, 1, cx, cy], [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    } else if (fn === 'skewX') t = [1, 0, Math.tan(((a[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
    else if (fn === 'skewY') t = [1, Math.tan(((a[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
    m = mul(m, t);
  }
  return m;
}

function styleMap(el: Element): Record<string, string> {
  const out: Record<string, string> = {};
  for (const decl of (el.attribs.style ?? '').split(';')) {
    const i = decl.indexOf(':');
    if (i > 0) out[decl.slice(0, i).trim().toLowerCase()] = decl.slice(i + 1).trim();
  }
  return out;
}

const num = (v: string | undefined, def = 0): number => {
  const n = parseFloat(v ?? '');
  return Number.isFinite(n) ? n : def;
};

function shapeToPath(el: Element): string | undefined {
  const a = el.attribs;
  switch (el.name) {
    case 'path':
      return a.d?.trim() || undefined;
    case 'rect': {
      const [x, y, w, h] = [num(a.x), num(a.y), num(a.width), num(a.height)];
      if (w <= 0 || h <= 0) return undefined;
      let rx = a.rx !== undefined ? num(a.rx) : a.ry !== undefined ? num(a.ry) : 0;
      let ry = a.ry !== undefined ? num(a.ry) : rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    case 'circle':
    case 'ellipse': {
      const [cx, cy] = [num(a.cx), num(a.cy)];
      const rx = el.name === 'circle' ? num(a.r) : num(a.rx);
      const ry = el.name === 'circle' ? num(a.r) : num(a.ry);
      if (rx <= 0 || ry <= 0) return undefined;
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
    }
    case 'line':
      return `M${num(a.x1)} ${num(a.y1)}L${num(a.x2)} ${num(a.y2)}`;
    case 'polyline':
    case 'polygon': {
      const pts = (a.points ?? '').trim().split(/[\s,]+/).map(Number);
      if (pts.length < 4) return undefined;
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) d += `L${pts[i]} ${pts[i + 1]}`;
      return el.name === 'polygon' ? `${d}Z` : d;
    }
    default:
      return undefined;
  }
}

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const SKIP = new Set(['defs', 'title', 'desc', 'metadata', 'style', 'clipPath', 'mask', 'symbol', 'marker', 'pattern', 'linearGradient', 'radialGradient']);

interface Paint {
  fill?: string;
  fillRule?: string;
  stroke?: string;
  strokeWidth?: string;
  cap?: string;
  join?: string;
  miter?: string;
}

function paintOf(el: Element, inherited: Paint): Paint {
  const s = styleMap(el);
  const a = el.attribs;
  const pick = (k: string): string | undefined => s[k] ?? a[k];
  return {
    fill: pick('fill') ?? inherited.fill,
    fillRule: pick('fill-rule') ?? inherited.fillRule,
    stroke: pick('stroke') ?? inherited.stroke,
    strokeWidth: pick('stroke-width') ?? inherited.strokeWidth,
    cap: pick('stroke-linecap') ?? inherited.cap,
    join: pick('stroke-linejoin') ?? inherited.join,
    miter: pick('stroke-miterlimit') ?? inherited.miter,
  };
}

/**
 * Reads one glyph SVG. The viewBox is `0 0 <advance> <unitsPerEm>` in font
 * units, y down, with the baseline at y = ascender. Elements marked
 * `data-od-guide` (metric lines drawn for reference) are skipped.
 */
export function readGlyphSvg(name: string, svg: string, spec: FontSpec): GlyphSource {
  const $ = cheerio.load(svg, { xml: true });
  const root = $('svg').first();
  const problems: string[] = [];
  const vb = (root.attr('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  let advance = 0;
  if (vb.length === 4 && vb.every(Number.isFinite)) {
    advance = vb[2]!;
    if (vb[0] !== 0 || vb[1] !== 0) problems.push(`viewBox starts at ${vb[0]} ${vb[1]}; it must start at 0 0 (the advance width is its width).`);
    if (Math.abs(vb[3]! - spec.unitsPerEm) > 0.5) problems.push(`viewBox height is ${vb[3]}; it must be the font's ${spec.unitsPerEm} units per em.`);
  } else {
    problems.push('no viewBox: give it viewBox="0 0 <advance width> <units per em>".');
  }
  const parts: GlyphPart[] = [];
  const invisible: string[] = [];
  const visit = (node: AnyNode, m: Matrix, paint: Paint): void => {
    if (node.type !== 'tag') return;
    const el = node as Element;
    if (SKIP.has(el.name) || el.attribs['data-od-guide'] !== undefined) return;
    const here = mul(m, parseTransform(el.attribs.transform));
    const p = paintOf(el, paint);
    if (SHAPES.has(el.name)) {
      const d = shapeToPath(el);
      if (!d) return;
      const fill = !(p.fill === 'none' || p.fill === 'transparent') && el.name !== 'line' && el.name !== 'polyline';
      const strokeOn = !!p.stroke && p.stroke !== 'none' && p.stroke !== 'transparent' && num(p.strokeWidth, 1) > 0;
      if (!fill && !strokeOn) {
        invisible.push(el.name);
        return;
      }
      const cap = p.cap === 'round' || p.cap === 'square' ? p.cap : 'butt';
      const join = p.join === 'round' || p.join === 'bevel' ? p.join : 'miter';
      parts.push({
        d,
        matrix: here,
        fill,
        evenOdd: p.fillRule === 'evenodd',
        stroke: strokeOn ? { width: num(p.strokeWidth, 1), cap, join, miterLimit: num(p.miter, 4) } : undefined,
      });
      return;
    }
    for (const child of el.children ?? []) visit(child, here, p);
  };
  for (const child of root.get(0)?.children ?? []) visit(child, IDENTITY, paintOf(root.get(0) as Element, {}));
  const unicode = spec.unicodes[name] ?? unicodeForGlyphName(name);
  return { name, unicode, advance, parts, invisible, problems };
}
