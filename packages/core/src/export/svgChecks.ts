// SVG checks (openspec add-svg-checks): what an SVG file must be to work where
// it goes. File checks read the markup (cheerio, no browser): unsafe content,
// viewBox, title, embedded pictures, size, nodes, precision, and the target
// profile's limits. Rendered checks (small-size legibility, logo pack and
// icon set consistency) run in the kit's browser: see svgRenderChecks.ts.
import * as cheerio from 'cheerio';
import type { Finding } from '../poster/preflight';

/** Over this, a web SVG is heavy (a typical logo is under 20 KB). */
export const SVG_WEB_BYTES = 200 * 1024;
/** Canva's upload limit for SVG. */
export const SVG_CANVA_BYTES = 3 * 1024 * 1024;
export const SVG_MAX_NODES = 5000;

export interface SvgFileCheckOptions {
  /** The export profile, when the file is an export. */
  profile?: 'web' | 'office' | 'figma' | 'canva' | 'print';
  /** File name for messages. */
  file?: string;
}

const UNSAFE_TAGS = new Set(['script', 'foreignobject', 'iframe', 'embed', 'object', 'audio', 'video', 'handler', 'listener']);

export function svgFileFindings(svg: string, opts: SvgFileCheckOptions = {}): Finding[] {
  const out: Finding[] = [];
  const name = opts.file ? `${opts.file}: ` : '';
  let $: cheerio.CheerioAPI;
  try {
    $ = cheerio.load(svg.replace(/^\uFEFF/, ''), { xml: true });
  } catch (err) {
    return [{ check: 'svg-unsafe', severity: 'error', message: `${name}the SVG can't be read (${err instanceof Error ? err.message : String(err)}).` }];
  }
  const root = $('svg').first();
  if (!root.length) return [{ check: 'svg-no-viewbox', severity: 'error', message: `${name}there is no <svg> element.` }];

  // Unsafe content.
  const unsafe = new Set<string>();
  $('*').each((_, node) => {
    if (node.type !== 'tag') return;
    const tag = node.tagName.toLowerCase();
    if (UNSAFE_TAGS.has(tag)) unsafe.add(tag === 'script' ? 'a script' : `a <${node.tagName}> element`);
    for (const [k, v] of Object.entries(node.attribs)) {
      const lk = k.toLowerCase();
      if (/^on/.test(lk)) unsafe.add('event handlers');
      if (/(^|:)href$/.test(lk) && v && !/^(#|data:image\/)/i.test(v.trim())) unsafe.add(/^javascript:/i.test(v.trim()) ? 'a javascript: link' : `a link to an outside file (${v.slice(0, 60)})`);
    }
  });
  $('style').each((_, node) => {
    const css = $(node).text();
    if (/@import/i.test(css)) unsafe.add('a stylesheet @import');
    if (/url\(\s*['"]?(?!#|data:)/i.test(css)) unsafe.add('a link to an outside file in a style');
  });
  if (unsafe.size) out.push({ check: 'svg-unsafe', severity: 'error', message: `${name}the SVG holds ${[...unsafe].join(', ')}. Remove them: other apps block or ignore them, and they can run code.` });

  // Structure.
  const vb = (root.attr('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  if (!(vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0)) out.push({ check: 'svg-no-viewbox', severity: 'error', message: `${name}there is no viewBox, so the drawing won't scale: add viewBox="0 0 <width> <height>".` });
  const title = root.children('title').first().text().trim() || (root.attr('aria-label') ?? '').trim();
  if (!title) out.push({ check: 'svg-no-title', severity: 'warning', message: `${name}there is no <title>: screen readers and file browsers have no name for it. Add <title> as the first child.` });

  // Weight.
  const pictures = $('image').filter((_, el) => /^data:image\//i.test($(el).attr('href') ?? $(el).attr('xlink:href') ?? '')).length;
  if (pictures) out.push({ check: 'svg-raster-embedded', severity: 'warning', message: `${name}${pictures} embedded picture(s): they don't scale like vectors and add weight. Redraw them as shapes, or ship a PNG if the art is photographic.` });
  const bytes = Buffer.byteLength(svg, 'utf8');
  if (opts.profile === 'canva' && bytes > SVG_CANVA_BYTES) out.push({ check: 'svg-size', severity: 'error', message: `${name}${(bytes / 1048576).toFixed(1)} MB; Canva takes SVG files under 3 MB.` });
  else if ((opts.profile === undefined || opts.profile === 'web') && bytes > SVG_WEB_BYTES) out.push({ check: 'svg-size', severity: 'warning', message: `${name}${Math.round(bytes / 1024)} KB; keep web SVGs under 200 KB (a logo is usually under 20 KB). Simplify paths or drop hidden detail.` });
  const nodes = $('*').length;
  if (nodes > SVG_MAX_NODES) out.push({ check: 'svg-nodes', severity: 'warning', message: `${name}${nodes} elements; over ${SVG_MAX_NODES} makes it slow to open and edit. Merge shapes or simplify.` });
  const long = (svg.match(/\d\.\d{4,}/g) ?? []).length;
  if (long > 20) out.push({ check: 'svg-precision', severity: 'info', message: `${name}${long} coordinates with more than 3 decimals; SVG export rounds them to 2.` });

  // Target profile.
  if (opts.profile) {
    const texts = $('text').length;
    if ((opts.profile === 'canva' || opts.profile === 'print') && texts) out.push({ check: 'svg-profile-text', severity: 'warning', message: `${name}${texts} text element(s) are live text; ${opts.profile === 'canva' ? 'Canva' : 'printers'} need text as outlines or the font may be swapped.` });
    if (opts.profile === 'office' && $('style').length) out.push({ check: 'svg-profile-style', severity: 'warning', message: `${name}a <style> element: Office reads presentation attributes more reliably than CSS.` });
    if (opts.profile === 'canva' && root.attr('version') !== '1.1') out.push({ check: 'svg-profile-style', severity: 'info', message: `${name}Canva asks for SVG 1.1 (version="1.1").` });
  }
  return out;
}

/** What a design's metadata says an SVG design is, for the logo and icon checks. */
export type SvgRole = 'logo' | 'logo-one-colour' | 'logo-reversed' | 'mark' | 'favicon' | 'icon' | 'drawing';

export function svgRoleOf(metadata: unknown): SvgRole {
  const m = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : {};
  const svg = m.svg && typeof m.svg === 'object' ? (m.svg as Record<string, unknown>) : {};
  const role = typeof svg.role === 'string' ? svg.role : undefined;
  return role && ['logo', 'logo-one-colour', 'logo-reversed', 'mark', 'favicon', 'icon'].includes(role) ? (role as SvgRole) : 'drawing';
}

/** Distinct paint colours in an SVG (fill, stroke, stop-color; attributes and inline styles), lower-case. */
export function svgColours(svg: string): string[] {
  const $ = cheerio.load(svg, { xml: true });
  const out = new Set<string>();
  const add = (v: string | undefined) => {
    if (!v) return;
    const t = v.trim().toLowerCase();
    if (!t || t === 'none' || t.startsWith('url(') || t === 'transparent' || t === 'inherit') return;
    out.add(t === 'currentcolor' ? 'currentcolor' : normaliseHex(t));
  };
  $('*').each((_, node) => {
    if (node.type !== 'tag' || $(node).closest('title, desc, metadata').length) return;
    const a = node.attribs;
    add(a.fill);
    add(a.stroke);
    add(a['stop-color']);
    for (const m of (a.style ?? '').matchAll(/(?:^|;)\s*(fill|stroke|stop-color)\s*:\s*([^;]+)/gi)) add(m[2]);
  });
  return [...out];
}

function normaliseHex(c: string): string {
  const m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return `#${m[1]!.split('').map((x) => x + x).join('')}`;
  if (/^(black)$/.test(c)) return '#000000';
  if (/^(white)$/.test(c)) return '#ffffff';
  return c;
}

/** Logo pack checks on one file: one-colour versions use one colour. Contrast and shape need the rendered checks. */
export function logoFileFindings(svg: string, role: SvgRole, file?: string): Finding[] {
  const name = file ? `${file}: ` : '';
  if (role !== 'logo-one-colour') return [];
  const colours = svgColours(svg);
  return colours.length > 1 ? [{ check: 'logo-one-colour', severity: 'error', message: `${name}the one-colour version uses ${colours.length} colours (${colours.slice(0, 5).join(', ')}). Use one colour (or currentColor) everywhere.` }] : [];
}

export interface IconStroke {
  file: string;
  width?: number;
  cap?: string;
  join?: string;
  offGrid: number;
}

/** Stroke width, cap and off-grid coordinates of one icon (stroke icons on a 24-unit grid). */
export function iconStrokeOf(svg: string, file: string): IconStroke {
  const $ = cheerio.load(svg, { xml: true });
  const root = $('svg').first();
  const pick = (attr: string): string | undefined => {
    const own = root.attr(attr);
    if (own) return own;
    const found = $(`[${attr}]`).first().attr(attr);
    return found ?? undefined;
  };
  const w = pick('stroke-width');
  // Straight edges off the half-unit grid (scaled to a 24 grid): only horizontal and vertical lines blur
  // when they fall between pixels, so curves, arcs and diagonals are not counted.
  const vb = (root.attr('viewBox') ?? '0 0 24 24').split(/[\s,]+/).map(Number);
  const scale = vb[2] && vb[2] > 0 ? 24 / vb[2] : 1;
  let offGrid = 0;
  const check = (n: number) => {
    const v = n * scale * 2;
    if (Math.abs(v - Math.round(v)) > 0.02) offGrid += 1;
  };
  const num = (el: Parameters<typeof $>[0], a: string) => Number($(el).attr(a) ?? 0);
  $('line').each((_, el) => {
    const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((a) => num(el, a)) as [number, number, number, number];
    if (x1 === x2) check(x1);
    if (y1 === y2) check(y1);
  });
  $('rect').each((_, el) => {
    for (const a of ['x', 'y', 'width', 'height']) check(num(el, a));
  });
  $('path').each((_, el) => {
    for (const c of axisSegments($(el).attr('d') ?? '')) check(c);
  });
  $('polyline, polygon').each((_, el) => {
    const n = ($(el).attr('points') ?? '').split(/[\s,]+/).filter(Boolean).map(Number);
    for (let i = 2; i + 1 < n.length; i += 2) {
      if (n[i] === n[i - 2]) check(n[i]!);
      if (n[i + 1] === n[i - 1]) check(n[i + 1]!);
    }
  });
  return { file, width: w !== undefined ? Number(w) : undefined, cap: pick('stroke-linecap'), join: pick('stroke-linejoin'), offGrid };
}

/** The fixed coordinate of every horizontal or vertical straight segment in path data (absolute units). */
export function axisSegments(d: string): number[] {
  const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  const out: number[] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  for (const m of d.matchAll(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g)) {
    const cmd = m[1]!;
    const lower = cmd.toLowerCase();
    const rel = cmd === lower;
    const nums = (m[2]!.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    if (lower === 'z') {
      if (x === sx) out.push(x);
      if (y === sy) out.push(y);
      x = sx;
      y = sy;
      continue;
    }
    const k = ARGS[lower]!;
    for (let i = 0; k > 0 && i + k <= nums.length; i += k) {
      const a = nums.slice(i, i + k);
      // A moveto's later pairs are linetos.
      const op = lower === 'm' && i > 0 ? 'l' : lower;
      let nx = x;
      let ny = y;
      if (op === 'h') nx = rel ? x + a[0]! : a[0]!;
      else if (op === 'v') ny = rel ? y + a[0]! : a[0]!;
      else {
        nx = rel ? x + a[k - 2]! : a[k - 2]!;
        ny = rel ? y + a[k - 1]! : a[k - 1]!;
      }
      if (op === 'h' || (op === 'l' && ny === y)) out.push(ny);
      if (op === 'v' || (op === 'l' && nx === x)) out.push(nx);
      x = nx;
      y = ny;
      if (op === 'm') {
        sx = x;
        sy = y;
      }
    }
  }
  return out;
}

/** Icon set checks across files: one stroke width and cap, coordinates on the half-unit grid. */
export function iconSetFindings(icons: Array<{ file: string; svg: string }>, expected?: { stroke?: number; cap?: string }): Finding[] {
  const out: Finding[] = [];
  const strokes = icons.map((i) => iconStrokeOf(i.svg, i.file));
  const mode = <T>(xs: T[]): T | undefined => {
    const counts = new Map<T, number>();
    for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const wantW = expected?.stroke ?? mode(strokes.map((s) => s.width).filter((w): w is number => w !== undefined));
  const wantCap = expected?.cap ?? mode(strokes.map((s) => s.cap).filter((c): c is string => !!c));
  for (const s of strokes) {
    const wrong: string[] = [];
    if (wantW !== undefined && s.width !== undefined && Math.abs(s.width - wantW) > 0.01) wrong.push(`stroke ${s.width} (set: ${wantW})`);
    if (wantCap && s.cap && s.cap !== wantCap) wrong.push(`cap ${s.cap} (set: ${wantCap})`);
    if (wrong.length) out.push({ check: 'icon-stroke-mismatch', severity: 'warning', message: `${s.file}: ${wrong.join(', ')}. Every icon in a set uses one stroke width and cap.` });
    if (s.offGrid > 2) out.push({ check: 'icon-off-grid', severity: 'warning', message: `${s.file}: ${s.offGrid} coordinates off the half-unit grid; snap lines and corners to 0.5 steps so they stay crisp at 24 px.` });
  }
  return out;
}
