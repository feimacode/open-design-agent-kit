// PowerPoint reader for the file import (openspec add-design-file-import):
// a .pptx (or .potx, or Canva's PowerPoint download) into layout pages. Every
// shape is placed from its own position and size, with group transforms,
// rotation and flips applied; text keeps its runs, fonts, sizes, colours,
// alignment, spacing and bullets, with placeholder positions and styles taken
// from the slide layout and master when the slide doesn't set them, and theme
// colours and fonts resolved. Pictures keep their crop, tables their grid,
// and speaker notes go with each slide. Shapes it can't draw become
// `flattened` elements, shown from the reference picture when there is one.
import * as path from 'node:path';
import JSZip from 'jszip';
import * as cheerio from 'cheerio';
import type { Finding } from '../poster/preflight';
import type { LayoutElement, LayoutPage, LayoutParagraph, LayoutRun, LayoutStroke } from './layoutModel';

/** EMU per CSS px (96 dpi). */
const EMU_PX = 9525;
const emu = (v: string | undefined, fallback = 0): number => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) / EMU_PX : fallback);
/** Hundredths of a point to px. */
const centiPt = (v: string | undefined): number | undefined => (v !== undefined && Number.isFinite(Number(v)) ? (Number(v) / 100) * (4 / 3) : undefined);

interface X {
  type: string;
  name: string;
  attribs: Record<string, string>;
  children: X[];
  data?: string;
}

const isTag = (n: X): boolean => n.type === 'tag';
const kids = (n: X | undefined, name?: string): X[] => (n?.children ?? []).filter((c) => isTag(c) && (!name || c.name === name));
const kid = (n: X | undefined, name: string): X | undefined => kids(n, name)[0];
function find(n: X | undefined, name: string): X | undefined {
  if (!n) return undefined;
  for (const c of kids(n)) {
    if (c.name === name) return c;
    const deep = find(c, name);
    if (deep) return deep;
  }
  return undefined;
}
function findAll(n: X | undefined, name: string, out: X[] = []): X[] {
  for (const c of kids(n)) {
    if (c.name === name) out.push(c);
    findAll(c, name, out);
  }
  return out;
}
const textOf = (n: X | undefined): string => (n ? n.children.map((c) => (c.type === 'text' ? (c.data ?? '') : isTag(c) ? textOf(c) : '')).join('') : '');

function parseXml(xml: string): X | undefined {
  if (!xml) return undefined;
  const $ = cheerio.load(xml, { xml: true });
  const root = $.root()[0] as unknown as X;
  return kids(root)[0];
}

// ── Colours ──────────────────────────────────────────────────────────────

type Theme = { colors: Record<string, string>; major?: string; minor?: string };

const hex2 = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

const PRESET_COLORS: Record<string, string> = { black: '000000', white: 'FFFFFF', red: 'FF0000', green: '008000', blue: '0000FF', yellow: 'FFFF00', gray: '808080', grey: '808080', orange: 'FFA500', purple: '800080' };

/** A colour element (srgbClr, schemeClr, sysClr, prstClr) with its modifiers, as CSS. */
function colorNode(n: X | undefined, theme: Theme, placeholderColor?: string): string | undefined {
  if (!n) return undefined;
  let base: string | undefined;
  if (n.name === 'a:srgbClr') base = n.attribs.val;
  else if (n.name === 'a:sysClr') base = n.attribs.lastClr ?? (n.attribs.val === 'window' ? 'FFFFFF' : '000000');
  else if (n.name === 'a:prstClr') base = PRESET_COLORS[n.attribs.val?.toLowerCase() ?? ''];
  else if (n.name === 'a:schemeClr') {
    const v = n.attribs.val;
    base = v === 'phClr' ? placeholderColor?.replace('#', '') : theme.colors[v === 'bg1' ? 'lt1' : v === 'tx1' ? 'dk1' : v === 'bg2' ? 'lt2' : v === 'tx2' ? 'dk2' : v];
  } else return undefined;
  if (!base || !/^[0-9a-f]{6}$/i.test(base)) return undefined;
  let r = parseInt(base.slice(0, 2), 16);
  let g = parseInt(base.slice(2, 4), 16);
  let b = parseInt(base.slice(4, 6), 16);
  let alpha = 1;
  for (const m of kids(n)) {
    const val = Number(m.attribs.val) / 100000;
    if (!Number.isFinite(val)) continue;
    if (m.name === 'a:alpha') alpha = val;
    else if (m.name === 'a:lumMod' || m.name === 'a:lumOff') {
      const [h, s, l] = rgbToHsl(r, g, b);
      const nl = m.name === 'a:lumMod' ? l * val : l + val;
      [r, g, b] = hslToRgb(h, s, Math.max(0, Math.min(1, nl)));
    } else if (m.name === 'a:tint') [r, g, b] = [r + (255 - r) * (1 - val), g + (255 - g) * (1 - val), b + (255 - b) * (1 - val)];
    else if (m.name === 'a:shade') [r, g, b] = [r * val, g * val, b * val];
  }
  return alpha < 1 ? `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Math.round(alpha * 1000) / 1000})` : `#${hex2(r)}${hex2(g)}${hex2(b)}`;
}

const COLOR_TAGS = ['a:srgbClr', 'a:schemeClr', 'a:sysClr', 'a:prstClr'];
const colorIn = (n: X | undefined, theme: Theme, ph?: string): string | undefined => colorNode(kids(n).find((c) => COLOR_TAGS.includes(c.name)), theme, ph);

/** A fill (solid or gradient) inside spPr / bgPr / tcPr; `none` for noFill. */
function fillOf(n: X | undefined, theme: Theme): { color?: string; gradient?: string; none?: boolean; blip?: X } | undefined {
  if (!n) return undefined;
  if (kid(n, 'a:noFill')) return { none: true };
  const solid = kid(n, 'a:solidFill');
  if (solid) return { color: colorIn(solid, theme) };
  const grad = kid(n, 'a:gradFill');
  if (grad) {
    const stops = kids(kid(grad, 'a:gsLst'), 'a:gs')
      .map((gs) => ({ pos: Number(gs.attribs.pos) / 1000, color: colorIn(gs, theme) }))
      .filter((s) => s.color)
      .sort((a, b) => a.pos - b.pos);
    if (stops.length >= 2) {
      const ang = Number(kid(grad, 'a:lin')?.attribs.ang ?? 0) / 60000;
      return { gradient: `linear-gradient(${Math.round(ang + 90)}deg, ${stops.map((s) => `${s.color} ${Math.round(s.pos)}%`).join(', ')})`, color: stops[0]!.color };
    }
    if (stops[0]) return { color: stops[0].color };
  }
  const blip = kid(n, 'a:blipFill');
  if (blip) return { blip };
  return undefined;
}

function strokeOf(spPr: X | undefined, theme: Theme, styleLine?: string): LayoutStroke | undefined {
  const ln = kid(spPr, 'a:ln');
  if (ln && kid(ln, 'a:noFill')) return undefined;
  const color = colorIn(kid(ln, 'a:solidFill'), theme) ?? (ln && !kid(ln, 'a:solidFill') ? styleLine : undefined) ?? (!ln ? styleLine : undefined);
  if (!color) return undefined;
  const width = ln?.attribs.w ? emu(ln.attribs.w) : 1;
  const dash = kid(ln, 'a:prstDash')?.attribs.val;
  return { color, width: Math.max(0.5, width), dash: !!dash && dash !== 'solid' };
}

// ── Geometry ─────────────────────────────────────────────────────────────

interface Xfrm {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
  chX?: number;
  chY?: number;
  chW?: number;
  chH?: number;
}

function xfrmOf(n: X | undefined): Xfrm | undefined {
  if (!n) return undefined;
  const off = kid(n, 'a:off');
  const ext = kid(n, 'a:ext');
  if (!off || !ext) return undefined;
  const chOff = kid(n, 'a:chOff');
  const chExt = kid(n, 'a:chExt');
  return {
    x: emu(off.attribs.x),
    y: emu(off.attribs.y),
    w: emu(ext.attribs.cx),
    h: emu(ext.attribs.cy),
    rot: Number(n.attribs.rot ?? 0) / 60000,
    flipH: n.attribs.flipH === '1',
    flipV: n.attribs.flipV === '1',
    ...(chOff && chExt ? { chX: emu(chOff.attribs.x), chY: emu(chOff.attribs.y), chW: emu(chExt.attribs.cx), chH: emu(chExt.attribs.cy) } : {}),
  };
}

/** Child space → the group's own box (relative to its top left). */
interface Space {
  ox: number;
  oy: number;
  sx: number;
  sy: number;
}
const IDENTITY: Space = { ox: 0, oy: 0, sx: 1, sy: 1 };
const place = (x: Xfrm, s: Space) => ({ x: (x.x - s.ox) * s.sx, y: (x.y - s.oy) * s.sy, w: x.w * s.sx, h: x.h * s.sy });

/** Polygons for common preset shapes, in a 0-100 box. */
const PRESET_POLYGONS: Record<string, string> = {
  triangle: '50,0 100,100 0,100',
  rtTriangle: '0,0 100,100 0,100',
  diamond: '50,0 100,50 50,100 0,50',
  parallelogram: '25,0 100,0 75,100 0,100',
  trapezoid: '25,0 75,0 100,100 0,100',
  pentagon: '50,0 100,38 81,100 19,100 0,38',
  hexagon: '25,0 75,0 100,50 75,100 25,100 0,50',
  octagon: '29,0 71,0 100,29 100,71 71,100 29,100 0,71 0,29',
  homePlate: '0,0 80,0 100,50 80,100 0,100',
  chevron: '0,0 80,0 100,50 80,100 0,100 20,50',
  rightArrow: '0,25 70,25 70,0 100,50 70,100 70,75 0,75',
  leftArrow: '100,25 30,25 30,0 0,50 30,100 30,75 100,75',
  upArrow: '25,100 25,30 0,30 50,0 100,30 75,30 75,100',
  downArrow: '25,0 25,70 0,70 50,100 100,70 75,70 75,0',
  plus: '35,0 65,0 65,35 100,35 100,65 65,65 65,100 35,100 35,65 0,65 0,35 35,35',
  star5: '50,0 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35',
};

/** custGeom paths as SVG path data in the shape's own path space. */
function custGeomSvg(geom: X): { d: string[]; w: number; h: number } | undefined {
  const out: string[] = [];
  let w = 0;
  let h = 0;
  for (const p of kids(kid(geom, 'a:pathLst'), 'a:path')) {
    w = Math.max(w, Number(p.attribs.w) || 0);
    h = Math.max(h, Number(p.attribs.h) || 0);
    let d = '';
    const pt = (n: X | undefined) => `${Number(n?.attribs.x) || 0} ${Number(n?.attribs.y) || 0}`;
    for (const c of kids(p)) {
      const pts = kids(c, 'a:pt');
      if (c.name === 'a:moveTo') d += `M${pt(pts[0])}`;
      else if (c.name === 'a:lnTo') d += `L${pt(pts[0])}`;
      else if (c.name === 'a:cubicBezTo') d += `C${pts.map(pt).join(' ')}`;
      else if (c.name === 'a:quadBezTo') d += `Q${pts.map(pt).join(' ')}`;
      else if (c.name === 'a:close') d += 'Z';
      else if (c.name === 'a:arcTo') return undefined;
    }
    if (d) out.push(d);
  }
  return out.length && w && h ? { d: out, w, h } : undefined;
}

// ── Text styles ──────────────────────────────────────────────────────────

/** Where a property is looked up, most specific first: lvlNpPr elements (or a:pPr). */
type Chain = X[];

const lvlName = (lvl: number) => `a:lvl${lvl + 1}pPr`;
function lvlOf(list: X | undefined, lvl: number): X | undefined {
  return kid(list, lvlName(lvl));
}

function firstAttr(chain: Chain, attr: string): string | undefined {
  for (const n of chain) if (n.attribs[attr] !== undefined) return n.attribs[attr];
  return undefined;
}
function firstChild(chain: Chain, name: string): X | undefined {
  for (const n of chain) {
    const c = kid(n, name);
    if (c) return c;
  }
  return undefined;
}

interface Placeholder {
  type: string;
  idx?: string;
}

interface Inherited {
  /** The matching placeholder shape on the layout and master. */
  layoutSp?: X;
  masterSp?: X;
}

interface Ctx {
  theme: Theme;
  zip: JSZip;
  rels: Map<string, string>;
  page: number;
  findings: Finding[];
  media: Map<string, { file: string; data: Buffer }>;
  /** Master text styles. */
  titleStyle?: X;
  bodyStyle?: X;
  otherStyle?: X;
  defaultStyle?: X;
  layoutTree?: X;
  masterTree?: X;
  counter: { n: number };
}

const phOf = (sp: X): Placeholder | undefined => {
  const ph = find(kid(sp, 'p:nvSpPr') ?? kid(sp, 'p:nvPicPr') ?? kid(sp, 'p:nvGraphicFramePr'), 'p:ph');
  return ph ? { type: ph.attribs.type ?? 'body', idx: ph.attribs.idx } : undefined;
};

function matchPlaceholder(tree: X | undefined, ph: Placeholder): X | undefined {
  if (!tree) return undefined;
  const shapes = findAll(tree, 'p:sp');
  const norm = (t: string) => (t === 'ctrTitle' ? 'title' : t === 'subTitle' || t === 'obj' ? 'body' : t);
  if (ph.idx !== undefined) {
    const byIdx = shapes.find((s) => phOf(s)?.idx === ph.idx);
    if (byIdx) return byIdx;
  }
  return shapes.find((s) => phOf(s)?.type === ph.type) ?? shapes.find((s) => norm(phOf(s)?.type ?? '') === norm(ph.type));
}

function textChain(sp: X, inh: Inherited, ph: Placeholder | undefined, lvl: number, ctx: Ctx): Chain {
  const chain: Chain = [];
  const push = (n: X | undefined) => n && chain.push(n);
  push(lvlOf(kid(kid(sp, 'p:txBody'), 'a:lstStyle'), lvl));
  if (inh.layoutSp) push(lvlOf(kid(kid(inh.layoutSp, 'p:txBody'), 'a:lstStyle'), lvl));
  if (inh.masterSp) push(lvlOf(kid(kid(inh.masterSp, 'p:txBody'), 'a:lstStyle'), lvl));
  const kind = ph ? (ph.type === 'title' || ph.type === 'ctrTitle' ? 'title' : ['body', 'subTitle', 'obj'].includes(ph.type) ? 'body' : 'other') : 'other';
  push(lvlOf(kind === 'title' ? ctx.titleStyle : kind === 'body' ? ctx.bodyStyle : ctx.otherStyle, lvl));
  push(lvlOf(ctx.defaultStyle, lvl));
  return chain;
}

function typefaceOf(latin: X | undefined, ctx: Ctx): string | undefined {
  const t = latin?.attribs.typeface;
  if (!t) return undefined;
  if (t === '+mj-lt') return ctx.theme.major;
  if (t === '+mn-lt') return ctx.theme.minor;
  if (t.startsWith('+')) return ctx.theme.minor;
  return t;
}

function runFrom(rPr: X | undefined, chain: Chain, ctx: Ctx, scale: number, styleColor?: string): Omit<LayoutRun, 'text'> {
  const defs = chain.map((n) => kid(n, 'a:defRPr')).filter((n): n is X => !!n);
  const all = rPr ? [rPr, ...defs] : defs;
  const size = centiPt(firstAttr(all, 'sz')) ?? 24;
  const fill = firstChild(all, 'a:solidFill');
  const color = colorIn(fill, ctx.theme) ?? styleColor ?? (ctx.theme.colors.dk1 ? `#${ctx.theme.colors.dk1}` : '#000000');
  const family = typefaceOf(firstChild(all, 'a:latin'), ctx) ?? ctx.theme.minor;
  const spc = firstAttr(all, 'spc');
  const u = firstAttr(all, 'u');
  const strike = firstAttr(all, 'strike');
  return {
    family,
    size: size * scale,
    weight: firstAttr(all, 'b') === '1' ? 700 : undefined,
    italic: firstAttr(all, 'i') === '1' || undefined,
    color,
    underline: !!u && u !== 'none' ? true : undefined,
    strike: !!strike && strike !== 'noStrike' ? true : undefined,
    letterSpacing: spc ? (Number(spc) / 100) * (4 / 3) : undefined,
  };
}

function paragraphsOf(txBody: X | undefined, sp: X, inh: Inherited, ph: Placeholder | undefined, ctx: Ctx, styleColor?: string): LayoutParagraph[] {
  const bodyPr = kid(txBody, 'a:bodyPr');
  const autofit = kid(bodyPr, 'a:normAutofit');
  const scale = autofit?.attribs.fontScale ? Number(autofit.attribs.fontScale) / 100000 : 1;
  const lnReduce = autofit?.attribs.lnSpcReduction ? Number(autofit.attribs.lnSpcReduction) / 100000 : 0;
  const out: LayoutParagraph[] = [];
  const counters = new Map<number, number>();
  for (const p of kids(txBody, 'a:p')) {
    const pPr = kid(p, 'a:pPr');
    const lvl = Number(pPr?.attribs.lvl ?? 0) || 0;
    const chain = [...(pPr ? [pPr] : []), ...textChain(sp, inh, ph, lvl, ctx)];
    const runs: LayoutRun[] = [];
    for (const r of kids(p)) {
      if (r.name === 'a:r' || r.name === 'a:fld') {
        const text = textOf(kid(r, 'a:t'));
        if (!text) continue;
        const rPr = kid(r, 'a:rPr');
        const link = kid(rPr, 'a:hlinkClick')?.attribs['r:id'];
        runs.push({ text, ...runFrom(rPr, chain, ctx, scale, styleColor), ...(link && ctx.rels.get(link) && /^(https?:|mailto:)/.test(ctx.rels.get(link)!) ? { link: ctx.rels.get(link) } : {}) });
      } else if (r.name === 'a:br') runs.push({ text: '', br: true });
    }
    if (!runs.length) runs.push({ text: '', ...runFrom(kid(p, 'a:endParaRPr'), chain, ctx, scale, styleColor) });
    const algn = firstAttr(chain, 'algn');
    const lnSpc = firstChild(chain, 'a:lnSpc');
    const pct = kid(lnSpc, 'a:spcPct')?.attribs.val;
    const pts = kid(lnSpc, 'a:spcPts')?.attribs.val;
    const firstSize = runs.find((r) => r.size)?.size ?? 24;
    const lineHeight = pct ? (Number(pct) / 100000) * 1.2 * (1 - lnReduce) : pts ? (centiPt(pts)! / firstSize) : 1.2 * (1 - lnReduce);
    const spcBef = centiPt(kid(firstChild(chain, 'a:spcBef'), 'a:spcPts')?.attribs.val);
    const spcAft = centiPt(kid(firstChild(chain, 'a:spcAft'), 'a:spcPts')?.attribs.val);
    const marL = firstAttr(chain, 'marL');
    let bullet: string | undefined;
    const bu = nearestBullet(chain);
    if (bu && runs.some((r) => r.text)) {
      if (bu.name === 'a:buAutoNum') {
        const n = (counters.get(lvl) ?? Number(bu.attribs.startAt ?? 1) - 1) + 1;
        counters.set(lvl, n);
        bullet = /alpha/i.test(bu.attribs.type ?? '') ? `${String.fromCharCode((/Uc/.test(bu.attribs.type ?? '') ? 64 : 96) + n)}.` : `${n}.`;
      } else if (bu.attribs.char) bullet = bu.attribs.char;
    }
    out.push({
      runs,
      align: algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : algn === 'just' || algn === 'dist' ? 'justify' : 'left',
      lineHeight: Math.round(lineHeight * 1000) / 1000,
      ...(bullet ? { bullet } : {}),
      ...(marL && Number(marL) > 0 ? { indent: emu(marL) } : {}),
      ...(spcBef ? { spaceBefore: spcBef } : {}),
      ...(spcAft ? { spaceAfter: spcAft } : {}),
    });
  }
  return out;
}

/** The nearest bullet setting in the chain (buChar or buAutoNum), or none when it is buNone. */
function nearestBullet(chain: Chain): X | undefined {
  for (const n of chain) {
    if (kid(n, 'a:buNone')) return undefined;
    const b = kid(n, 'a:buChar') ?? kid(n, 'a:buAutoNum');
    if (b) return b;
  }
  return undefined;
}

// ── Shapes ───────────────────────────────────────────────────────────────

const nameOf = (n: X): { name?: string; descr?: string; hidden: boolean; id?: string } => {
  const c = find(n, 'p:cNvPr');
  return { name: c?.attribs.name || undefined, descr: c?.attribs.descr || undefined, hidden: c?.attribs.hidden === '1', id: c?.attribs.id };
};

async function mediaFor(rid: string | undefined, ctx: Ctx): Promise<string | undefined> {
  const target = rid ? ctx.rels.get(rid) : undefined;
  if (!target || /^[a-z]+:/i.test(target)) return undefined;
  const existing = ctx.media.get(target);
  if (existing) return existing.file;
  const data = await ctx.zip.file(target)?.async('nodebuffer');
  if (!data) return undefined;
  const ext = path.posix.extname(target).toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp'].includes(ext)) return undefined;
  const file = `assets/${path.posix.basename(target, ext).replace(/[^a-z0-9_-]+/gi, '-')}${ext}`;
  ctx.media.set(target, { file, data });
  return file;
}

function nextId(ctx: Ctx, prefix: string): string {
  ctx.counter.n += 1;
  return `${prefix}${ctx.counter.n}`;
}

async function shapeElements(sp: X, space: Space, ctx: Ctx, from: 'slide' | 'layout' | 'master'): Promise<LayoutElement[]> {
  const meta = nameOf(sp);
  if (meta.hidden) return [];
  const ph = phOf(sp);
  // Layout and master placeholders are prompts ("Click to add title"): only their own slide's copy shows.
  if (ph && from !== 'slide') return [];
  const inh: Inherited = ph ? { layoutSp: matchPlaceholder(ctx.layoutTree, ph), masterSp: matchPlaceholder(ctx.masterTree, ph) } : {};
  const spPr = kid(sp, 'p:spPr');
  const xf = xfrmOf(kid(spPr, 'a:xfrm')) ?? xfrmOf(kid(kid(inh.layoutSp, 'p:spPr'), 'a:xfrm')) ?? xfrmOf(kid(kid(inh.masterSp, 'p:spPr'), 'a:xfrm'));
  if (!xf) return [];
  const box = place(xf, space);
  const base = { x: box.x, y: box.y, w: box.w, h: box.h, ...(xf.rot ? { rotation: xf.rot } : {}), ...(xf.flipH ? { flipX: true } : {}), ...(xf.flipV ? { flipY: true } : {}), ...(meta.name ? { name: meta.name } : {}) };
  const style = kid(sp, 'p:style');
  const styleFill = colorIn(kid(style, 'a:fillRef'), ctx.theme);
  const styleLine = colorIn(kid(style, 'a:lnRef'), ctx.theme);
  const styleFont = colorIn(kid(style, 'a:fontRef'), ctx.theme);
  const fill = fillOf(spPr, ctx.theme) ?? (styleFill && Number(kid(style, 'a:fillRef')?.attribs.idx) > 0 ? { color: styleFill } : undefined);
  const stroke = strokeOf(spPr, ctx.theme, styleLine && Number(kid(style, 'a:lnRef')?.attribs.idx) > 0 ? styleLine : undefined);
  const prst = kid(spPr, 'a:prstGeom')?.attribs.prst ?? (kid(spPr, 'a:custGeom') ? 'custom' : 'rect');
  const out: LayoutElement[] = [];

  // The shape itself.
  const visible = (fill && !fill.none && (fill.color || fill.gradient || fill.blip)) || stroke;
  if (visible) {
    const id = nextId(ctx, 's');
    if (fill?.blip) {
      const src = await mediaFor(kid(fill.blip, 'a:blip')?.attribs['r:embed'], ctx);
      if (src) out.push({ type: 'picture', id, ...base, src, alt: meta.descr ?? '', crop: cropOf(fill.blip) });
    } else if (prst === 'rect' || prst === 'roundRect' || prst === 'ellipse' || prst === 'snip1Rect' || prst === 'flowChartProcess') {
      const adj = Number(find(kid(spPr, 'a:prstGeom'), 'a:gd')?.attribs.fmla?.replace(/^val\s+/, '') ?? 16667) / 100000;
      out.push({ type: 'box', id, ...base, fill: fill?.none ? undefined : fill?.color, gradient: fill?.gradient, stroke, ...(prst === 'roundRect' ? { radius: Math.min(box.w, box.h) * adj } : {}), ...(prst === 'ellipse' ? { ellipse: true } : {}) });
    } else if (prst === 'line' || prst === 'straightConnector1' || prst.startsWith('bentConnector') || prst.startsWith('curvedConnector')) {
      const c = stroke?.color ?? '#000000';
      const sw = stroke?.width ?? 1;
      out.push({ type: 'svg', id, ...base, w: Math.max(box.w, 1), h: Math.max(box.h, 1), viewBox: { w: Math.max(box.w, 1), h: Math.max(box.h, 1) }, markup: `<line x1="0" y1="0" x2="${Math.max(box.w, 1)}" y2="${Math.max(box.h, 1)}" stroke="${c}" stroke-width="${sw}"${stroke?.dash ? ' stroke-dasharray="6 4"' : ''}/>` });
    } else if (PRESET_POLYGONS[prst]) {
      const strokeAttr = stroke ? ` stroke="${stroke.color}" stroke-width="${stroke.width}" vector-effect="non-scaling-stroke"` : '';
      out.push({ type: 'svg', id, ...base, viewBox: { w: 100, h: 100 }, markup: `<polygon points="${PRESET_POLYGONS[prst]}" fill="${fill?.none ? 'none' : (fill?.color ?? 'none')}"${strokeAttr}/>` });
    } else if (prst === 'custom') {
      const geom = custGeomSvg(kid(spPr, 'a:custGeom')!);
      if (geom) {
        const strokeAttr = stroke ? ` stroke="${stroke.color}" stroke-width="${stroke.width}" vector-effect="non-scaling-stroke"` : '';
        out.push({ type: 'svg', id, ...base, viewBox: { w: geom.w, h: geom.h }, markup: geom.d.map((d) => `<path d="${d}" fill="${fill?.none ? 'none' : (fill?.color ?? 'none')}"${strokeAttr}/>`).join('') });
      } else out.push({ type: 'flattened', id, ...base, why: 'a drawn shape with arcs' });
    } else out.push({ type: 'flattened', id, ...base, why: `the "${prst}" shape` });
  }

  // Its text.
  const txBody = kid(sp, 'p:txBody');
  if (txBody && findAll(txBody, 'a:t').some((t) => textOf(t).trim())) {
    const bodyPr = kid(txBody, 'a:bodyPr');
    const inhBody = [bodyPr, kid(kid(inh.layoutSp, 'p:txBody'), 'a:bodyPr'), kid(kid(inh.masterSp, 'p:txBody'), 'a:bodyPr')].filter((n): n is X => !!n);
    const ins = (a: string, d: number) => emu(firstAttr(inhBody, a), d / EMU_PX);
    const anchor = firstAttr(inhBody, 'anchor');
    const paragraphs = paragraphsOf(txBody, sp, inh, ph, ctx, styleFont);
    const vert = firstAttr(inhBody, 'vert');
    out.push({
      type: 'text',
      id: nextId(ctx, 't'),
      ...base,
      // Text in a flipped shape still reads the right way round.
      flipX: undefined,
      flipY: undefined,
      ...(vert && vert !== 'horz' ? { rotation: (base.rotation ?? 0) + (vert === 'vert270' ? 270 : 90) } : {}),
      paragraphs,
      padding: [ins('tIns', 45720), ins('rIns', 91440), ins('bIns', 45720), ins('lIns', 91440)],
      valign: anchor === 'ctr' ? 'middle' : anchor === 'b' ? 'bottom' : 'top',
      wrap: firstAttr(inhBody, 'wrap') !== 'none',
    });
  }
  return out;
}

function cropOf(blipFill: X): { l: number; t: number; r: number; b: number } | undefined {
  const src = kid(blipFill, 'a:srcRect');
  if (!src) return undefined;
  const f = (v: string | undefined) => (Number(v) || 0) / 100000;
  const c = { l: f(src.attribs.l), t: f(src.attribs.t), r: f(src.attribs.r), b: f(src.attribs.b) };
  return c.l || c.t || c.r || c.b ? c : undefined;
}

async function picElements(pic: X, space: Space, ctx: Ctx, from: 'slide' | 'layout' | 'master'): Promise<LayoutElement[]> {
  const meta = nameOf(pic);
  if (meta.hidden) return [];
  if (phOf(pic) && from !== 'slide') return [];
  const xf = xfrmOf(kid(kid(pic, 'p:spPr'), 'a:xfrm'));
  if (!xf) return [];
  const box = place(xf, space);
  const blipFill = kid(pic, 'p:blipFill');
  const blip = kid(blipFill, 'a:blip');
  const id = nextId(ctx, 'p');
  const base = { id, x: box.x, y: box.y, w: box.w, h: box.h, ...(xf.rot ? { rotation: xf.rot } : {}), ...(xf.flipH ? { flipX: true } : {}), ...(xf.flipV ? { flipY: true } : {}), ...(meta.name ? { name: meta.name } : {}) };
  if (find(pic, 'a:videoFile') || find(pic, 'p14:media')) return [{ type: 'flattened', ...base, why: 'a video' }];
  const src = await mediaFor(blip?.attribs['r:embed'], ctx);
  if (!src) return [{ type: 'flattened', ...base, why: 'a picture the file links to rather than holds' }];
  const prst = kid(kid(pic, 'p:spPr'), 'a:prstGeom')?.attribs.prst;
  const el: LayoutElement = { type: 'picture', ...base, src, alt: meta.descr ?? '', crop: blipFill ? cropOf(blipFill) : undefined };
  // A picture cut to a circle: the circle is a box that clips it.
  if (prst === 'ellipse') return [{ type: 'group', id: nextId(ctx, 'g'), x: box.x, y: box.y, w: box.w, h: box.h, clip: 'ellipse', children: [{ ...el, x: 0, y: 0, rotation: undefined }] }];
  return [el];
}

function tableElement(frame: X, space: Space, ctx: Ctx): LayoutElement | undefined {
  const xf = xfrmOf(kid(frame, 'p:xfrm'));
  const tbl = find(frame, 'a:tbl');
  if (!xf || !tbl) return undefined;
  const box = place(xf, space);
  const columns = kids(kid(tbl, 'a:tblGrid'), 'a:gridCol').map((c) => emu(c.attribs.w) * space.sx);
  const rows = kids(tbl, 'a:tr').map((tr) => ({
    height: emu(tr.attribs.h) * space.sy,
    cells: kids(tr, 'a:tc')
      .filter((tc) => tc.attribs.hMerge !== '1' && tc.attribs.vMerge !== '1')
      .map((tc) => ({
        paragraphs: paragraphsOf(kid(tc, 'a:txBody'), tc, {}, undefined, ctx),
        fill: fillOf(kid(tc, 'a:tcPr'), ctx.theme)?.color,
        ...(Number(tc.attribs.gridSpan) > 1 ? { span: Number(tc.attribs.gridSpan) } : {}),
      })),
  }));
  return { type: 'table', id: nextId(ctx, 'tbl'), x: box.x, y: box.y, w: box.w, h: box.h, columns, rows, name: nameOf(frame).name };
}

async function treeElements(tree: X | undefined, space: Space, ctx: Ctx, from: 'slide' | 'layout' | 'master'): Promise<LayoutElement[]> {
  const out: LayoutElement[] = [];
  for (const n of kids(tree)) {
    if (n.name === 'p:sp' || n.name === 'p:cxnSp') out.push(...(await shapeElements(n, space, ctx, from)));
    else if (n.name === 'p:pic') out.push(...(await picElements(n, space, ctx, from)));
    else if (n.name === 'p:grpSp') {
      const meta = nameOf(n);
      if (meta.hidden) continue;
      const xf = xfrmOf(kid(kid(n, 'p:grpSpPr'), 'a:xfrm'));
      if (!xf) {
        out.push(...(await treeElements(n, space, ctx, from)));
        continue;
      }
      const box = place(xf, space);
      const inner: Space = { ox: xf.chX ?? xf.x, oy: xf.chY ?? xf.y, sx: xf.chW ? box.w / xf.chW : space.sx, sy: xf.chH ? box.h / xf.chH : space.sy };
      const children = await treeElements(n, inner, ctx, from);
      if (children.length) out.push({ type: 'group', id: nextId(ctx, 'g'), x: box.x, y: box.y, w: box.w, h: box.h, ...(xf.rot ? { rotation: xf.rot } : {}), ...(xf.flipH ? { flipX: true } : {}), ...(xf.flipV ? { flipY: true } : {}), ...(meta.name ? { name: meta.name } : {}), children });
    } else if (n.name === 'p:graphicFrame') {
      if (nameOf(n).hidden) continue;
      if (phOf(n) && from !== 'slide') continue;
      const table = tableElement(n, space, ctx);
      if (table) {
        out.push(table);
        continue;
      }
      const xf = xfrmOf(kid(n, 'p:xfrm'));
      if (!xf) continue;
      const box = place(xf, space);
      const uri = find(n, 'a:graphicData')?.attribs.uri ?? '';
      const why = /chart/.test(uri) ? 'a chart' : /diagram/.test(uri) ? 'a SmartArt diagram' : 'an embedded object';
      out.push({ type: 'flattened', id: nextId(ctx, 'f'), x: box.x, y: box.y, w: box.w, h: box.h, why, ...(nameOf(n).name ? { name: nameOf(n).name } : {}) });
    } else if (n.name === 'mc:AlternateContent') {
      const fallback = kid(n, 'mc:Fallback') ?? kid(n, 'mc:Choice');
      if (fallback) out.push(...(await treeElements(fallback, space, ctx, from)));
    }
  }
  return out;
}

// ── Package ──────────────────────────────────────────────────────────────

async function readRels(zip: JSZip, file: string): Promise<Map<string, string>> {
  const relsPath = path.posix.join(path.posix.dirname(file), '_rels', `${path.posix.basename(file)}.rels`);
  const xml = await zip.file(relsPath)?.async('string');
  const out = new Map<string, string>();
  const root = parseXml(xml ?? '');
  for (const r of kids(root, 'Relationship')) {
    const target = r.attribs.Target;
    if (!r.attribs.Id || !target) continue;
    out.set(r.attribs.Id, r.attribs.TargetMode === 'External' ? target : path.posix.normalize(path.posix.join(path.posix.dirname(file), target)));
    out.set(`type:${r.attribs.Type?.split('/').pop()}`, out.get(`type:${r.attribs.Type?.split('/').pop()}`) ?? (r.attribs.TargetMode === 'External' ? target : path.posix.normalize(path.posix.join(path.posix.dirname(file), target))));
  }
  return out;
}

const xmlOf = async (zip: JSZip, file: string | undefined): Promise<X | undefined> => (file ? parseXml((await zip.file(file)?.async('string')) ?? '') : undefined);

function themeOf(root: X | undefined): Theme {
  const colors: Record<string, string> = {};
  const scheme = find(root, 'a:clrScheme');
  for (const c of kids(scheme)) {
    const v = kid(c, 'a:srgbClr')?.attribs.val ?? kid(c, 'a:sysClr')?.attribs.lastClr;
    if (v) colors[c.name.replace(/^a:/, '')] = v;
  }
  const fonts = find(root, 'a:fontScheme');
  return { colors, major: kid(kid(fonts, 'a:majorFont'), 'a:latin')?.attribs.typeface, minor: kid(kid(fonts, 'a:minorFont'), 'a:latin')?.attribs.typeface };
}

function backgroundOf(cSld: X | undefined, theme: Theme): { color?: string; gradient?: string; blip?: X } | undefined {
  const bg = kid(cSld, 'p:bg');
  if (!bg) return undefined;
  const bgPr = kid(bg, 'p:bgPr');
  if (bgPr) {
    const f = fillOf(bgPr, theme);
    if (f && !f.none) return f;
  }
  const ref = kid(bg, 'p:bgRef');
  if (ref) return { color: colorIn(ref, theme) };
  return undefined;
}

export interface PptxLayoutRead {
  /** Slide size in px. */
  width: number;
  height: number;
  pages: LayoutPage[];
  /** Pictures to write beside the design: name relative to it (assets/...) and bytes. */
  media: Array<{ file: string; data: Buffer }>;
  findings: Finding[];
  /** docProps/app.xml Application (Canva's download says "Canva"). */
  application?: string;
  title?: string;
  slideCount: number;
}

/** Reads a .pptx/.potx into layout pages; `pages` picks slides (1-based), default all. */
export async function readPptxLayout(data: Buffer, options: { pages?: number[] } = {}): Promise<PptxLayoutRead> {
  const zip = await JSZip.loadAsync(data);
  const presentation = await xmlOf(zip, 'ppt/presentation.xml');
  if (!presentation) throw new Error('this file has no ppt/presentation.xml, so it is not a PowerPoint presentation');
  const sz = kid(presentation, 'p:sldSz');
  const width = emu(sz?.attribs.cx, 960);
  const height = emu(sz?.attribs.cy, 540);
  const presRels = await readRels(zip, 'ppt/presentation.xml');
  const slideFiles = kids(kid(presentation, 'p:sldIdLst'), 'p:sldId')
    .map((s) => presRels.get(s.attribs['r:id'] ?? ''))
    .filter((f): f is string => !!f && !!zip.file(f));
  const defaultStyle = kid(presentation, 'p:defaultTextStyle');
  const app = await zip.file('docProps/app.xml')?.async('string');
  const core = await zip.file('docProps/core.xml')?.async('string');
  const application = /<Application>([^<]*)<\/Application>/.exec(app ?? '')?.[1];
  const title = /<dc:title>([^<]*)<\/dc:title>/.exec(core ?? '')?.[1];
  const wanted = options.pages?.length ? new Set(options.pages) : undefined;
  const findings: Finding[] = [];
  const media = new Map<string, { file: string; data: Buffer }>();
  const pages: LayoutPage[] = [];
  for (const [i, file] of slideFiles.entries()) {
    const number = i + 1;
    if (wanted && !wanted.has(number)) continue;
    const slide = await xmlOf(zip, file);
    const rels = await readRels(zip, file);
    const layoutFile = rels.get('type:slideLayout');
    const layout = await xmlOf(zip, layoutFile);
    const layoutRels = layoutFile ? await readRels(zip, layoutFile) : new Map<string, string>();
    const masterFile = layoutRels.get('type:slideMaster');
    const master = await xmlOf(zip, masterFile);
    const masterRels = masterFile ? await readRels(zip, masterFile) : new Map<string, string>();
    const theme = themeOf(await xmlOf(zip, masterRels.get('type:theme')));
    const txStyles = kid(master, 'p:txStyles');
    const ctx: Ctx = {
      theme,
      zip,
      rels,
      page: number,
      findings,
      media,
      titleStyle: kid(txStyles, 'p:titleStyle'),
      bodyStyle: kid(txStyles, 'p:bodyStyle'),
      otherStyle: kid(txStyles, 'p:otherStyle'),
      defaultStyle,
      layoutTree: find(kid(layout, 'p:cSld'), 'p:spTree'),
      masterTree: find(kid(master, 'p:cSld'), 'p:spTree'),
      counter: { n: 0 },
    };
    const elements: LayoutElement[] = [];
    const showMaster = slide?.attribs.showMasterSp !== '0' && layout?.attribs.showMasterSp !== '0';
    if (showMaster && ctx.masterTree) elements.push(...(await treeElements(ctx.masterTree, IDENTITY, { ...ctx, rels: masterRels }, 'master')));
    if (slide?.attribs.showMasterSp !== '0' && ctx.layoutTree) elements.push(...(await treeElements(ctx.layoutTree, IDENTITY, { ...ctx, rels: layoutRels }, 'layout')));
    elements.push(...(await treeElements(find(kid(slide, 'p:cSld'), 'p:spTree'), IDENTITY, ctx, 'slide')));
    const bg = backgroundOf(kid(slide, 'p:cSld'), theme) ?? backgroundOf(kid(layout, 'p:cSld'), theme) ?? backgroundOf(kid(master, 'p:cSld'), theme);
    let picture: string | undefined;
    if (bg?.blip) {
      const owner = backgroundOf(kid(slide, 'p:cSld'), theme)?.blip ? { ...ctx } : backgroundOf(kid(layout, 'p:cSld'), theme)?.blip ? { ...ctx, rels: layoutRels } : { ...ctx, rels: masterRels };
      picture = await mediaFor(kid(bg.blip, 'a:blip')?.attribs['r:embed'], owner);
    }
    // Speaker notes: the notes page's body placeholder.
    const notesFile = rels.get('type:notesSlide');
    const notesXml = await xmlOf(zip, notesFile);
    const notesBody = findAll(notesXml, 'p:sp').find((s) => phOf(s)?.type === 'body');
    const notes = notesBody ? kids(kid(notesBody, 'p:txBody'), 'a:p').map((p) => findAll(p, 'a:t').map(textOf).join('')).join('\n').trim() : '';
    pages.push({
      number,
      width,
      height,
      background: { ...(bg?.color ? { color: bg.color } : theme.colors.lt1 ? { color: `#${theme.colors.lt1}` } : {}), ...(bg?.gradient ? { gradient: bg.gradient } : {}), ...(picture ? { picture } : {}) },
      elements,
      ...(notes ? { notes } : {}),
    });
  }
  return { width, height, pages, media: [...media.values()], findings, application, title: title || undefined, slideCount: slideFiles.length };
}
