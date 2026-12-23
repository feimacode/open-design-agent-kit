// The import review (openspec add-import-diff-review): renders an imported
// design, measures each rebuilt element in the browser, and lists every
// difference from the source values (import-source.json) and the reference
// picture: element, property, original value, rebuilt value, drift and a
// fingerprint. The person decides each difference (accept, snap to the
// source value, fix as a comment, use the real font); decisions are kept on
// the design by fingerprint, and a fingerprint holds the rebuilt value, so a
// decision reopens when the element changes. Under the strict profile, print
// exports wait until nothing is open.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as cheerio from 'cheerio';
import { PNG } from 'pngjs';
import { findBrowser } from '../export/browserDiscovery';
import { openArtifactPage } from '../export/artifactPage';
import { getFormat } from '../poster/formats';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import { compareCells, comparePageImages, type CellGrid } from './importFidelity';
import { readImportSource, type SourceElement, type SourcePage, type SourceTextStyle } from './importSource';

type JsonRecord = Record<string, unknown>;

export type ImportReviewProfile = 'loose' | 'strict';

export interface ReviewThresholds {
  /** px */
  offset: number;
  /** px */
  size: number;
  /** px */
  fontSize: number;
  /** px */
  letterSpacing: number;
  /** A multiple of the font size. */
  lineHeight: number;
  /** Distance in RGB (0-441). */
  colour: number;
  /** Share of an element's cells that may differ from the picture. */
  pixels: number;
  /** A font stand-in counts as a difference. */
  standIn: boolean;
}

export const REVIEW_PROFILES: Record<ImportReviewProfile, ReviewThresholds> = {
  loose: { offset: 4, size: 4, fontSize: 1, letterSpacing: 0.5, lineHeight: 0.1, colour: 24, pixels: 0.5, standIn: false },
  strict: { offset: 1, size: 1, fontSize: 0.5, letterSpacing: 0.1, lineHeight: 0.02, colour: 6, pixels: 0.35, standIn: true },
};

export type DifferenceProperty = 'font' | 'position' | 'size' | 'font-size' | 'letter-spacing' | 'line-height' | 'alignment' | 'colour' | 'pixels' | 'missing';

/** Properties Snap can set back to the source value. */
export const SNAPPABLE: ReadonlySet<DifferenceProperty> = new Set(['position', 'size', 'font-size', 'letter-spacing', 'line-height', 'alignment', 'colour']);

export interface ImportDifference {
  /** Its number on the side-by-side picture, per design. */
  n: number;
  fingerprint: string;
  page: number;
  /** The page's position in its entry (a deck's slide), from 0. */
  index: number;
  element: string;
  selector: string;
  label: string;
  property: DifferenceProperty;
  original: string;
  rebuilt: string;
  drift: string;
  /** Page coordinates of the element as rebuilt (else as in the source). */
  box: { x: number; y: number; w: number; h: number };
  snap: boolean;
  /** The source value was read off a picture. */
  estimate?: boolean;
  /** The source value, for Snap. */
  to?: number | string | [number, number];
  /** The rebuilt value, for Snap. */
  from?: number | string | [number, number];
  decision?: 'accepted' | 'fix';
  note?: string;
  open: boolean;
}

export type ImportDecisionAction = 'accept' | 'snap' | 'fix' | 'use-font' | 'reopen';

export interface ImportDecision {
  fingerprint: string;
  action: ImportDecisionAction;
  /** fix: what to change; accept: why it is fine. */
  note?: string;
  /** use-font: the font file the person owns (.ttf, .otf, .woff, .woff2), workspace-relative or relative to the design. */
  fontFile?: string;
}

export interface ImportReviewRecord {
  profile: ImportReviewProfile;
  /** The person (or agent on their word) chose the profile, rather than the default. */
  chosen?: boolean;
  reviewedAt: string;
  /** Hash of the entry HTML the review measured. */
  revision: string;
  open: number;
  /** Decisions by fingerprint. */
  decisions: Record<string, { action: 'accepted' | 'fix'; at: string; note?: string }>;
  differences: ImportDifference[];
  pictures: Array<{ page: number; sideBySide: string; heatmap: string }>;
}

export interface ImportReviewResult {
  ok: true;
  entryPath: string;
  profile: ImportReviewProfile;
  differences: ImportDifference[];
  open: ImportDifference[];
  accepted: ImportDifference[];
  /** Below the profile's thresholds, so not listed: how many. */
  withinThresholds: number;
  pictures: ImportReviewRecord['pictures'];
  applied: string[];
  problems: string[];
  estimates: boolean;
  route: string;
  text: string;
}

export type ImportReviewOutcome = ImportReviewResult | { ok: false; code: string; error: string };

const isRecord = (v: unknown): v is JsonRecord => typeof v === 'object' && v !== null && !Array.isArray(v);
const round = (n: number, d = 2): number => Math.round(n * 10 ** d) / 10 ** d;

export function reviewRevision(html: string): string {
  return createHash('sha256').update(html).digest('hex').slice(0, 12);
}

/** The profile a design gets when none was chosen: strict for print and brand work, loose for the rest. */
export function defaultImportProfile(metadata: JsonRecord | undefined): ImportReviewProfile {
  const format = getFormat(typeof metadata?.format === 'string' ? metadata.format : undefined);
  if (format?.medium === 'print') return 'strict';
  if (metadata?.brand === true || (isRecord(metadata?.brand) && metadata.brand.work === true)) return 'strict';
  return 'loose';
}

export function readImportReview(metadata: unknown): ImportReviewRecord | undefined {
  const r = isRecord(metadata) ? metadata.importReview : undefined;
  if (!isRecord(r) || (r.profile !== 'loose' && r.profile !== 'strict')) return undefined;
  return {
    profile: r.profile,
    ...(r.chosen === true ? { chosen: true } : {}),
    reviewedAt: typeof r.reviewedAt === 'string' ? r.reviewedAt : '',
    revision: typeof r.revision === 'string' ? r.revision : '',
    open: typeof r.open === 'number' ? r.open : 0,
    decisions: isRecord(r.decisions) ? (r.decisions as ImportReviewRecord['decisions']) : {},
    differences: Array.isArray(r.differences) ? (r.differences as ImportDifference[]) : [],
    pictures: Array.isArray(r.pictures) ? (r.pictures as ImportReviewRecord['pictures']) : [],
  };
}

/** True when the design came from an import (Canva, a file or a picture). */
export function isImportedDesign(metadata: unknown): boolean {
  const o = isRecord(metadata) ? metadata.origin : undefined;
  return isRecord(o) && (o.kind === 'canva' || o.kind === 'file' || o.kind === 'canva-file');
}

/**
 * Whether a print export (print presets, proof PDF, shop hand-off) may run: under the strict
 * profile it waits for a review of this version with nothing open. Returns the reason it waits.
 */
export function importReviewGate(metadata: unknown, entryContent: string): string | undefined {
  if (!isImportedDesign(metadata)) return undefined;
  const meta = metadata as JsonRecord;
  const record = readImportReview(meta);
  const profile = record?.chosen ? record.profile : defaultImportProfile(meta);
  if (profile !== 'strict') return undefined;
  if (!record) return 'This is an imported design under the strict review profile (print or brand work), and it hasn\'t been reviewed against the original. Run review_feima_design_import and settle each difference with the person (snap, fix or accept) before a print export.';
  if (record.revision !== reviewRevision(entryContent)) return 'The design changed since its import review. Run review_feima_design_import again before a print export: a change can reopen a difference that was accepted.';
  const open = record.differences.filter((d) => d.open);
  if (open.length) return `The import review (strict) still has ${open.length} open difference${open.length === 1 ? '' : 's'}: ${open.slice(0, 6).map((d) => `#${d.n} ${d.label} ${d.property} (${d.original} → ${d.rebuilt})`).join('; ')}${open.length > 6 ? '; …' : ''}. Ask the person to snap, fix or accept each one (review_feima_design_import with decisions), then export again. Never accept one on their behalf.`;
  return undefined;
}

/** One line for hand-offs and history: the differences the person accepted. */
export function acceptedDifferencesLine(metadata: unknown): string | undefined {
  const record = readImportReview(metadata);
  if (!record) return undefined;
  const accepted = record.differences.filter((d) => d.decision === 'accepted');
  if (!accepted.length) return `Import review (${record.profile}, ${record.reviewedAt.slice(0, 10)}): no differences accepted${record.open ? `, ${record.open} still open` : ''}.`;
  return `Import review (${record.profile}, ${record.reviewedAt.slice(0, 10)}): the person accepted ${accepted.length} difference${accepted.length === 1 ? '' : 's'} from the original: ${accepted.slice(0, 8).map((d) => `${d.label} ${d.property} ${d.original} → ${d.rebuilt}`).join('; ')}${accepted.length > 8 ? '; …' : ''}${record.open ? `. ${record.open} still open` : ''}.`;
}

// ── Measuring ────────────────────────────────────────────────────────────

interface MeasuredStyle {
  family: string;
  size: number;
  weight: number;
  letterSpacing: number;
  lineHeight?: number;
  align: string;
  color: string;
}

interface Measured {
  id: string;
  found: boolean;
  box?: { x: number; y: number; w: number; h: number };
  style?: MeasuredStyle;
}

/** Runs in the page: measures each element of one page root. */
function measureInPage(input: { index: number; elements: Array<{ id: string; selector: string }> }): Measured[] {
  const roots = document.querySelectorAll('[data-canva-page], [data-od-import-page]');
  const root = (roots[input.index] ?? roots[0]) as HTMLElement | undefined;
  const hex = (c: string): string => {
    const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(c);
    return m ? `#${[m[1], m[2], m[3]].map((v) => Math.round(Number(v)).toString(16).padStart(2, '0')).join('')}` : c;
  };
  return input.elements.map(({ id, selector }) => {
    let el: Element | null = null;
    try {
      el = root ? root.querySelector(selector) : null;
    } catch {
      el = null;
    }
    if (!root || !el) return { id, found: false };
    let box: { x: number; y: number; w: number; h: number };
    // Offsets are whole pixels; the bounding box is exact but turns with a rotation, so it is used unless the element is transformed.
    const turned = (() => {
      for (let n: Element | null = el; n && n !== root; n = n.parentElement) if (getComputedStyle(n).transform !== 'none') return true;
      return false;
    })();
    if (el instanceof HTMLElement && turned) {
      let x = 0;
      let y = 0;
      let n: HTMLElement | null = el;
      while (n && n !== root) {
        x += n.offsetLeft;
        y += n.offsetTop;
        const parent = n.offsetParent as HTMLElement | null;
        if (parent && !root.contains(parent)) break;
        n = parent;
      }
      box = { x, y, w: el.offsetWidth, h: el.offsetHeight };
    } else {
      const r = el.getBoundingClientRect();
      const o = root.getBoundingClientRect();
      box = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    }
    let style: MeasuredStyle | undefined;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (t) => ((t.textContent ?? '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    const text = walker.nextNode();
    const holder = text?.parentElement;
    if (holder) {
      const cs = getComputedStyle(holder);
      const block = holder.closest('p, li, h1, h2, h3, h4, h5, h6, div') ?? holder;
      const align = getComputedStyle(block).textAlign;
      const size = parseFloat(cs.fontSize) || 0;
      const lh = cs.lineHeight === 'normal' ? undefined : parseFloat(cs.lineHeight) / (size || 1);
      style = {
        family: (cs.fontFamily.split(',')[0] ?? '').replace(/["']/g, '').trim(),
        size,
        weight: Number(cs.fontWeight) || 400,
        letterSpacing: cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0,
        ...(lh !== undefined && Number.isFinite(lh) ? { lineHeight: lh } : {}),
        align: align === 'start' ? 'left' : align === 'end' ? 'right' : align,
        color: hex(cs.color),
      };
    }
    return { id, found: true, box, ...(style ? { style } : {}) };
  });
}

function rgbDistance(a: string, b: string): number {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return 0;
  const [x, y] = [p(a), p(b)];
  return Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]!) ** 2, 0));
}

const fmtPx = (n: number): string => `${round(n, 1)} px`;
const emOf = (px: number, size: number | undefined): string => (size ? `${round(px / size, 3)}em (${fmtPx(px)})` : fmtPx(px));

function fingerprintOf(entryPath: string, index: number, element: string, property: string, original: string, rebuilt: string): string {
  return createHash('sha256').update([entryPath, index, element, property, original, rebuilt].join('|')).digest('hex').slice(0, 10);
}

type Draft = Omit<ImportDifference, 'n' | 'fingerprint' | 'open'>;

/** The differences for one page, from source values, measurements and (when there is a picture) the cell comparison. Pure. */
export function compareImportPage(page: SourcePage, measured: Measured[], t: ReviewThresholds, pixels?: { rendered: PNG; reference: PNG }): { drafts: Draft[]; within: number } {
  const drafts: Draft[] = [];
  let within = 0;
  const byId = new Map(measured.map((m) => [m.id, m]));
  const base = (el: SourceElement, box: Draft['box']) => ({ page: page.page, index: page.index, element: el.id, selector: el.selector, label: el.label, box, ...(el.estimate || page.estimate ? { estimate: true } : {}) });
  const listed = new Set<string>();
  const add = (d: Draft) => {
    drafts.push(d);
    listed.add(d.element);
  };
  for (const el of page.elements) {
    const m = byId.get(el.id);
    if (!m || !m.found || !m.box) {
      add({ ...base(el, el.box), property: 'missing', original: 'in the source', rebuilt: 'not in the design', drift: 'missing', snap: false });
      continue;
    }
    const box = { x: round(m.box.x), y: round(m.box.y), w: round(m.box.w), h: round(m.box.h) };
    const dx = round(box.x - el.box.x, 1) || 0;
    const dy = round(box.y - el.box.y, 1) || 0;
    const off = Math.max(Math.abs(dx), Math.abs(dy));
    if (off > t.offset) add({ ...base(el, box), property: 'position', original: `${fmtPx(el.box.x)}, ${fmtPx(el.box.y)}`, rebuilt: `${fmtPx(box.x)}, ${fmtPx(box.y)}`, drift: `${dx >= 0 ? '+' : ''}${round(dx, 1)}, ${dy >= 0 ? '+' : ''}${round(dy, 1)} px`, snap: true, to: [el.box.x, el.box.y], from: [box.x, box.y] });
    else if (off > 0.5) within++;
    const dw = round(box.w - el.box.w, 1) || 0;
    const dh = round(box.h - el.box.h, 1) || 0;
    // Text boxes grow and shrink with their words; only boxes of other elements are compared by size.
    if (!el.style && Math.max(Math.abs(dw), Math.abs(dh)) > t.size) add({ ...base(el, box), property: 'size', original: `${fmtPx(el.box.w)} × ${fmtPx(el.box.h)}`, rebuilt: `${fmtPx(box.w)} × ${fmtPx(box.h)}`, drift: `${dw >= 0 ? '+' : ''}${round(dw, 1)}, ${dh >= 0 ? '+' : ''}${round(dh, 1)} px`, snap: true, to: [el.box.w, el.box.h], from: [box.w, box.h] });
    const s: SourceTextStyle | undefined = el.style;
    const ms = m.style;
    if (s && ms) {
      if (s.family) {
        const used = ms.family;
        if (used.toLowerCase() !== s.family.toLowerCase()) {
          if (t.standIn) add({ ...base(el, box), property: 'font', original: s.family, rebuilt: used, drift: 'stand-in', snap: false });
          else within++;
        }
      }
      if (s.size !== undefined && Math.abs(ms.size - s.size) > t.fontSize) add({ ...base(el, box), property: 'font-size', original: fmtPx(s.size), rebuilt: fmtPx(ms.size), drift: `${ms.size - s.size >= 0 ? '+' : ''}${round(ms.size - s.size, 1)} px`, snap: true, to: s.size, from: ms.size });
      if (s.letterSpacing !== undefined) {
        const d = ms.letterSpacing - s.letterSpacing;
        if (Math.abs(d) > t.letterSpacing) add({ ...base(el, box), property: 'letter-spacing', original: emOf(s.letterSpacing, s.size), rebuilt: emOf(ms.letterSpacing, ms.size), drift: `${d >= 0 ? '+' : ''}${round(d, 2)} px`, snap: true, to: s.letterSpacing, from: ms.letterSpacing });
        else if (Math.abs(d) > 0.01) within++;
      }
      if (s.lineHeight !== undefined && ms.lineHeight !== undefined && Math.abs(ms.lineHeight - s.lineHeight) > t.lineHeight) add({ ...base(el, box), property: 'line-height', original: String(round(s.lineHeight, 3)), rebuilt: String(round(ms.lineHeight, 3)), drift: `${ms.lineHeight - s.lineHeight >= 0 ? '+' : ''}${round(ms.lineHeight - s.lineHeight, 3)}`, snap: true, to: s.lineHeight, from: round(ms.lineHeight, 3) });
      if (s.align && ms.align && s.align !== ms.align) add({ ...base(el, box), property: 'alignment', original: s.align, rebuilt: ms.align, drift: `${s.align} → ${ms.align}`, snap: true, to: s.align, from: ms.align });
      if (s.color) {
        const dist = rgbDistance(s.color, ms.color);
        if (dist > t.colour) add({ ...base(el, box), property: 'colour', original: s.color, rebuilt: ms.color, drift: `ΔRGB ${Math.round(dist)}`, snap: true, to: s.color, from: ms.color });
        else if (dist > 1) within++;
      }
    }
  }
  if (pixels) {
    const boxes = page.elements.filter((e) => !listed.has(e.id)).map((e) => ({ id: e.id, left: e.box.x, top: e.box.y, width: e.box.w, height: e.box.h }));
    const fid = comparePageImages(pixels.rendered, pixels.reference, { page: page.page, width: page.width, height: page.height, boxes }, { elementMax: t.pixels });
    for (const hit of fid.elements) {
      const el = page.elements.find((e) => e.id === hit.id);
      if (!el) continue;
      const m = byId.get(el.id);
      add({ ...base(el, m?.box ?? el.box), property: 'pixels', original: 'the reference picture', rebuilt: `${Math.round(hit.differing * 100)}% of it differs`, drift: `${Math.round(hit.differing * 100)}%`, snap: false });
    }
  }
  return { drafts, within };
}

// ── Decisions that edit the design ───────────────────────────────────────

const STYLE_PROP: Partial<Record<DifferenceProperty, string>> = { 'font-size': 'font-size', 'letter-spacing': 'letter-spacing', colour: 'color', 'line-height': 'line-height', alignment: 'text-align' };

function setStyle(style: string, prop: string, value: string): string {
  const re = new RegExp(`(^|;)\\s*${prop}\\s*:[^;]*`, 'i');
  const trimmed = style.trim().replace(/;+\s*$/, '');
  return re.test(trimmed) ? trimmed.replace(re, `$1${prop}:${value}`) : `${trimmed}${trimmed ? ';' : ''}${prop}:${value}`;
}

const pxIn = (style: string, prop: string): number | undefined => {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*(-?[\\d.]+)px`, 'i').exec(style);
  return m ? Number(m[1]) : undefined;
};

/** Snaps one difference back to its source value in the entry HTML. Returns the new HTML, or a reason it can't. */
export function snapDifference(html: string, d: ImportDifference): { html: string } | { error: string } {
  if (!SNAPPABLE.has(d.property) || d.to === undefined) return { error: `#${d.n} (${d.property}) can't be snapped: fix it as a comment or accept it.` };
  const $ = cheerio.load(html);
  const roots = $('[data-canva-page], [data-od-import-page]');
  const root = roots.eq(d.index).length ? roots.eq(d.index) : roots.first();
  const el = root.find(d.selector).first();
  if (!el.length) return { error: `#${d.n}: ${d.label} isn't in the design any more.` };
  const style = el.attr('style') ?? '';
  if (d.property === 'position' || d.property === 'size') {
    const [tx, ty] = d.to as [number, number];
    const [fx, fy] = d.from as [number, number];
    const [px1, px2] = d.property === 'position' ? ['left', 'top'] : ['width', 'height'];
    const a = pxIn(style, px1);
    const b = pxIn(style, px2);
    if (a === undefined || b === undefined) return { error: `#${d.n}: ${d.label} isn't placed with ${px1} and ${px2} in px, so it can't be snapped. Fix it as a comment.` };
    el.attr('style', setStyle(setStyle(style, px1, `${round(a + tx - fx)}px`), px2, `${round(b + ty - fy)}px`));
  } else {
    const prop = STYLE_PROP[d.property]!;
    const value = d.property === 'font-size' || d.property === 'letter-spacing' ? `${round(Number(d.to), 3)}px` : String(d.to);
    const blockProp = d.property === 'line-height' || d.property === 'alignment';
    const targets = blockProp ? el.find('p, li, h1, h2, h3, h4, h5, h6').toArray() : el.find('[style]').toArray().filter((n) => new RegExp(`(^|;)\\s*${prop}\\s*:`, 'i').test($(n).attr('style') ?? ''));
    el.attr('style', setStyle(style, prop, value));
    for (const n of targets) $(n).attr('style', setStyle($(n).attr('style') ?? '', prop, value));
  }
  return { html: $.html() };
}

const FONT_FORMAT: Record<string, string> = { '.ttf': 'truetype', '.otf': 'opentype', '.woff': 'woff', '.woff2': 'woff2' };

/** Loads the person's own font file for a family that a stand-in replaced, and drops the stand-in from the design. */
export function useRealFont(html: string, input: { family: string; standIn: string; url: string; ext: string }): string {
  const fam = input.family.replace(/['"\\]/g, '');
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const standIn = new RegExp(`(['"])${esc(input.standIn)}\\1`, 'gi');
  let out = html.replace(/font-family\s*:[^;"']*(?:(['"])[^'"]*\1[^;"']*)*/gi, (decl) => decl.replace(standIn, `'${fam}'`));
  // The stand-in's Google Fonts request goes when nothing else uses it.
  if (!new RegExp(`['"]${esc(input.standIn)}['"]`, 'i').test(out.replace(/<link[^>]*>/gi, ''))) {
    out = out.replace(new RegExp(`family=${esc(input.standIn.replace(/ /g, '+'))}(?::[^&"']*)?&?`, 'gi'), '').replace(/<link[^>]*href="https:\/\/fonts\.googleapis\.com\/css2\?(?:&amp;)?display=swap"[^>]*>\s*/gi, '');
  }
  const face = `<style data-od-import-font="${fam}">@font-face{font-family:'${fam}';src:url('${input.url}') format('${FONT_FORMAT[input.ext] ?? 'truetype'}');font-display:block}</style>`;
  out = out.replace(new RegExp(`<style data-od-import-font="${esc(fam)}">[\\s\\S]*?</style>`, 'i'), '');
  return /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${face}\n</head>`) : `${face}\n${out}`;
}

// ── Pictures ─────────────────────────────────────────────────────────────

function heatmapHtml(page: { width: number; height: number }, grid: CellGrid | undefined, marks: ImportDifference[]): string {
  const cells: string[] = [];
  if (grid) {
    for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) if (grid.differing[r * grid.cols + c]) cells.push(`<i style="left:${round(c * grid.cw)}px;top:${round(r * grid.ch)}px;width:${round(grid.cw)}px;height:${round(grid.ch)}px"></i>`);
  }
  const seen = new Set<string>();
  const outlines: string[] = [];
  for (const d of marks) {
    const key = `${d.element}`;
    const first = !seen.has(key);
    seen.add(key);
    const b = d.box;
    if (first) outlines.push(`<b style="left:${round(b.x)}px;top:${round(b.y)}px;width:${round(Math.max(4, b.w))}px;height:${round(Math.max(4, b.h))}px;border-color:${d.open ? '#e0245e' : '#1f9d55'}"></b>`);
  }
  const labels = new Map<string, number[]>();
  for (const d of marks) labels.set(d.element, [...(labels.get(d.element) ?? []), d.n]);
  const tags = [...labels.entries()].map(([id, ns]) => {
    const d = marks.find((m) => m.element === id)!;
    const s = Math.max(18, Math.round(Math.max(page.width, page.height) / 45));
    return `<em style="left:${round(Math.max(0, d.box.x - s / 3))}px;top:${round(Math.max(0, d.box.y - s / 3))}px;font-size:${Math.round(s * 0.6)}px;min-width:${s}px;height:${s}px;line-height:${s}px;border-radius:${s}px;background:${marks.some((m) => m.element === id && m.open) ? '#e0245e' : '#1f9d55'}">${ns.join(',')}</em>`;
  });
  return `<!doctype html><html><head><style>html,body{margin:0;background:transparent}#h{position:relative;width:${page.width}px;height:${page.height}px;overflow:hidden}i{position:absolute;background:rgba(224,36,94,.32)}b{position:absolute;border:2px solid;box-sizing:border-box}em{position:absolute;color:#fff;font:700 12px system-ui,sans-serif;font-style:normal;text-align:center;padding:0 4px;box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.4)}</style></head><body><div id="h">${cells.join('')}${outlines.join('')}${tags.join('')}</div></body></html>`;
}

function sideBySideHtml(input: { title: string; page: number; width: number; height: number; original?: string; rendered: string; heatmap: string; open: number; total: number }): string {
  const scale = Math.min(1, 640 / input.width, 900 / input.height);
  const w = Math.round(input.width * scale);
  const h = Math.round(input.height * scale);
  const panel = (label: string, inner: string) => `<figure><figcaption>${label}</figcaption><div class="p" style="width:${w}px;height:${h}px">${inner}</div></figure>`;
  const img = (src: string, extra = '') => `<img src="${src}" style="width:${w}px;height:${h}px${extra}">`;
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  return `<!doctype html><html><head><style>body{margin:0;padding:20px;background:#f1f1f4;font:14px system-ui,sans-serif;color:#1d1d1f;display:inline-block}h1{font-size:16px;margin:0 0 12px}.row{display:flex;gap:16px}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}.p{position:relative;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);overflow:hidden}.p img{position:absolute;left:0;top:0;display:block}</style></head><body><h1>${esc(input.title)} · page ${input.page}: ${input.open} open of ${input.total} difference${input.total === 1 ? '' : 's'}</h1><div class="row">${panel('Original', input.original ? img(input.original) : '<p style="padding:12px">No reference picture.</p>')}${panel('Rebuild', img(input.rendered))}${panel('Differences', `${img(input.rendered, ';filter:grayscale(1);opacity:.55')}${img(input.heatmap)}`)}</div></body></html>`;
}

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;

// ── The review ───────────────────────────────────────────────────────────

export async function reviewImport(input: {
  workspaceRoot: string;
  entryPath: string;
  profile?: ImportReviewProfile;
  decisions?: ImportDecision[];
  browserPath?: string;
  now?: Date;
}): Promise<ImportReviewOutcome> {
  const now = (input.now ?? new Date()).toISOString();
  const artifact = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  if (!artifact) return { ok: false, code: 'not-found', error: `No design at ${input.entryPath}.` };
  if (!artifact.manifest) return { ok: false, code: 'not-registered', error: `${input.entryPath} isn't registered.` };
  const manifest = artifact.manifest as JsonRecord;
  const metadata = (isRecord(manifest.metadata) ? manifest.metadata : {}) as JsonRecord;
  if (!isImportedDesign(metadata)) return { ok: false, code: 'not-imported', error: `${input.entryPath} wasn't imported (no metadata.origin from a Canva or file import), so there is no original to review it against.` };
  const source = await readImportSource(input.workspaceRoot, input.entryPath);
  const pages = source?.pages.filter((p) => p.entryPath === input.entryPath) ?? [];
  if (!source || !pages.length) return { ok: false, code: 'no-source', error: `${input.entryPath} was imported before the kit kept source values (import-source.json). Import the same file or Canva design again (same name: the pages are updated in place), then review.` };
  const previous = readImportReview(metadata);
  const profile: ImportReviewProfile = input.profile ?? (previous?.chosen ? previous.profile : defaultImportProfile(metadata));
  const chosen = input.profile !== undefined || previous?.chosen === true;
  const t = REVIEW_PROFILES[profile];

  // Decisions: snaps and fonts edit the design first; accept, fix and reopen are kept by fingerprint.
  const applied: string[] = [];
  const problems: string[] = [];
  const decisions: ImportReviewRecord['decisions'] = { ...(previous?.decisions ?? {}) };
  let html = artifact.entryContent;
  const prevByFp = new Map((previous?.differences ?? []).map((d) => [d.fingerprint, d]));
  let fontsDropped: string[] = [];
  for (const dec of input.decisions ?? []) {
    const d = prevByFp.get(dec.fingerprint);
    if (!d) {
      problems.push(`No difference has fingerprint ${dec.fingerprint} in the last review (the design may have changed): review again and use the new fingerprints.`);
      continue;
    }
    if (dec.action === 'accept') {
      decisions[d.fingerprint] = { action: 'accepted', at: now, ...(dec.note ? { note: dec.note.slice(0, 300) } : {}) };
      applied.push(`#${d.n} accepted`);
    } else if (dec.action === 'fix') {
      decisions[d.fingerprint] = { action: 'fix', at: now, ...(dec.note ? { note: dec.note.slice(0, 300) } : {}) };
      applied.push(`#${d.n} to fix${dec.note ? `: ${dec.note.slice(0, 120)}` : ''}`);
    } else if (dec.action === 'reopen') {
      delete decisions[d.fingerprint];
      applied.push(`#${d.n} reopened`);
    } else if (dec.action === 'snap') {
      const snapped = snapDifference(html, d);
      if ('error' in snapped) problems.push(snapped.error);
      else {
        html = snapped.html;
        applied.push(`#${d.n} snapped: ${d.label} ${d.property} back to ${d.original}`);
      }
    } else if (dec.action === 'use-font') {
      if (d.property !== 'font') {
        problems.push(`#${d.n} isn't a font stand-in, so use-font doesn't apply.`);
        continue;
      }
      const file = dec.fontFile?.trim();
      const ext = file ? path.extname(file).toLowerCase() : '';
      if (!file || !FONT_FORMAT[ext]) {
        problems.push(`#${d.n}: pass fontFile, the person's own .ttf, .otf, .woff or .woff2 for ${d.original} (save it into the design's folder first, e.g. assets/fonts/).`);
        continue;
      }
      const entryDir = path.posix.dirname(input.entryPath);
      const candidates = [path.posix.normalize(path.posix.join(entryDir, file)), path.posix.normalize(file)];
      let rel: string | undefined;
      for (const c of candidates) {
        if (c.startsWith('..')) continue;
        if (await fs.stat(path.join(input.workspaceRoot, c)).then((s) => s.isFile()).catch(() => false)) {
          rel = c;
          break;
        }
      }
      if (!rel) {
        problems.push(`#${d.n}: ${file} isn't in the workspace. Save the font file into the design's folder first.`);
        continue;
      }
      const url = path.posix.relative(entryDir, rel);
      html = useRealFont(html, { family: d.original, standIn: d.rebuilt, url, ext });
      fontsDropped.push(d.original);
      applied.push(`#${d.n} uses the real font: ${d.original} from ${url}, ${d.rebuilt} removed`);
    }
  }
  fontsDropped = [...new Set(fontsDropped)];
  if (html !== artifact.entryContent) await fs.writeFile(path.join(input.workspaceRoot, input.entryPath), html);

  // Measure.
  const browser = await findBrowser({ explicitPath: input.browserPath });
  if (!browser.ok) return { ok: false, code: 'no-browser', error: `No browser was found, so the design couldn't be measured against the original.${applied.length ? ` Applied first: ${applied.join('; ')}.` : ''}` };
  const drafts: Draft[] = [];
  let within = 0;
  const shots = new Map<number, { rendered: Buffer; reference?: Buffer; grid?: CellGrid }>();
  const session = await openArtifactPage({ workspaceRoot: input.workspaceRoot, relEntry: input.entryPath, executablePath: browser.executablePath });
  const pictures: ImportReviewRecord['pictures'] = [];
  const designDir = path.posix.dirname(input.entryPath);
  const base = path.posix.basename(input.entryPath).replace(/\.[^.]+$/, '');
  try {
    const { page } = session;
    const widest = Math.max(...pages.map((p) => p.width));
    await page.setViewport({ width: Math.ceil(widest), height: Math.ceil(pages[0]!.height), deviceScaleFactor: 1 });
    await page.goto(session.url, { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => undefined);
    await page.evaluate('document.fonts ? document.fonts.ready : null').catch(() => undefined);
    const handles = await page.$$('[data-canva-page], [data-od-import-page]');
    for (const p of pages) {
      const measured = (await page.evaluate(measureInPage, { index: p.index, elements: p.elements.map((e) => ({ id: e.id, selector: e.selector })) })) as Measured[];
      const handle = handles[p.index] ?? handles[0];
      let rendered: Buffer | undefined;
      if (handle) rendered = Buffer.from(await handle.screenshot({ type: 'png', captureBeyondViewport: true }));
      const reference = p.reference ? await fs.readFile(path.join(input.workspaceRoot, p.reference)).catch(() => undefined) : undefined;
      const pix = rendered && reference ? { rendered: PNG.sync.read(rendered), reference: PNG.sync.read(reference) } : undefined;
      const cmp = compareImportPage(p, measured, t, pix);
      drafts.push(...cmp.drafts);
      within += cmp.within;
      if (rendered) shots.set(p.page, { rendered, ...(reference ? { reference } : {}), ...(pix ? { grid: compareCells(pix.rendered, pix.reference, p) } : {}) });
    }
  } catch (err) {
    await session.close();
    return { ok: false, code: 'measure-failed', error: `The design couldn't be measured (${err instanceof Error ? err.message : String(err)}).` };
  }

  // Number, fingerprint, decide.
  const differences: ImportDifference[] = drafts.map((d, i) => {
    const fingerprint = fingerprintOf(input.entryPath, d.index, d.element, d.property, d.original, d.rebuilt);
    const dec = decisions[fingerprint];
    return { n: i + 1, fingerprint, ...d, ...(dec ? { decision: dec.action, ...(dec.note ? { note: dec.note } : {}) } : {}), open: dec?.action !== 'accepted' };
  });
  // Decisions on fingerprints no longer found have reopened: their element changed, or the difference is gone.
  for (const fp of Object.keys(decisions)) if (!differences.some((d) => d.fingerprint === fp)) delete decisions[fp];

  // Pictures: the side-by-side and the heatmap overlay, per page.
  try {
    const checksDir = path.posix.join(designDir, '.checks');
    await fs.mkdir(path.join(input.workspaceRoot, checksDir), { recursive: true });
    const tab = await session.browser.newPage();
    for (const p of pages) {
      const shot = shots.get(p.page);
      if (!shot) continue;
      const marks = differences.filter((d) => d.page === p.page && d.index === p.index);
      await tab.setViewport({ width: Math.ceil(p.width), height: Math.ceil(p.height), deviceScaleFactor: 1 });
      await tab.setContent(heatmapHtml(p, shot.grid, marks), { waitUntil: 'load' });
      const heat = Buffer.from(await (await tab.$('#h'))!.screenshot({ type: 'png', omitBackground: true }));
      const heatRel = path.posix.join(checksDir, `${base}-import-heatmap-p${p.page}.png`);
      await fs.writeFile(path.join(input.workspaceRoot, heatRel), heat);
      await tab.setViewport({ width: 2200, height: 1100, deviceScaleFactor: 1 });
      await tab.setContent(sideBySideHtml({ title: typeof manifest.title === 'string' ? manifest.title : base, page: p.page, width: p.width, height: p.height, ...(shot.reference ? { original: dataUrl(shot.reference) } : {}), rendered: dataUrl(shot.rendered), heatmap: dataUrl(heat), open: marks.filter((m) => m.open).length, total: marks.length }), { waitUntil: 'load' });
      const sideRel = path.posix.join(checksDir, `${base}-import-review-p${p.page}.png`);
      await fs.writeFile(path.join(input.workspaceRoot, sideRel), Buffer.from(await (await tab.$('body'))!.screenshot({ type: 'png' })));
      pictures.push({ page: p.page, sideBySide: sideRel, heatmap: heatRel });
    }
  } catch (err) {
    problems.push(`The side-by-side pictures couldn't be drawn (${err instanceof Error ? err.message : String(err)}).`);
  } finally {
    await session.close();
  }

  const open = differences.filter((d) => d.open);
  const accepted = differences.filter((d) => d.decision === 'accepted');
  const record: ImportReviewRecord = { profile, ...(chosen ? { chosen: true } : {}), reviewedAt: now, revision: reviewRevision(html), open: open.length, decisions, differences: differences.slice(0, 300), pictures };
  const fonts = Array.isArray(metadata.fonts) ? (metadata.fonts as unknown[]).filter((f): f is string => typeof f === 'string' && !fontsDropped.includes(f)) : undefined;
  const fresh = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  const freshManifest = (fresh?.manifest ?? manifest) as JsonRecord;
  const freshMeta = (isRecord(freshManifest.metadata) ? freshManifest.metadata : metadata) as JsonRecord;
  await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, artifactManifest: { ...freshManifest, metadata: { ...freshMeta, ...(fonts ? { fonts } : {}), importReview: record } } as never });

  const estimates = differences.some((d) => d.estimate) || pages.some((p) => p.estimate);
  const result: ImportReviewResult = { ok: true, entryPath: input.entryPath, profile, differences, open, accepted, withinThresholds: within, pictures, applied, problems, estimates, route: source.route, text: '' };
  result.text = formatImportReview(result);
  return result;
}

export function formatImportReview(r: Omit<ImportReviewResult, 'text'>): string {
  const lines: string[] = [];
  const fonts = r.differences.filter((d) => d.property === 'font');
  lines.push(`Import review of ${r.entryPath} (${r.profile} profile): ${r.differences.length ? `${r.differences.length} difference${r.differences.length === 1 ? '' : 's'} from the original, ${r.open.length} open, ${r.accepted.length} accepted` : 'no differences above the thresholds'}${r.withinThresholds ? `; ${r.withinThresholds} smaller one${r.withinThresholds === 1 ? '' : 's'} within the ${r.profile} thresholds, not listed` : ''}.`);
  if (r.applied.length) lines.push(`Applied: ${r.applied.join('; ')}.`);
  for (const p of r.problems) lines.push(`Not applied: ${p}`);
  if (fonts.length) lines.push(`Font stand-ins first: ${[...new Set(fonts.map((f) => `${f.original} → ${f.rebuilt}`))].join(', ')}. If the person owns the font, save its file into the design's folder and pass use-font with fontFile.`);
  if (r.estimates) lines.push(r.profile === 'strict' ? 'The source values were read off a picture, so they are estimates: say so, and that the original file (PDF, PowerPoint, SVG or the Canva design) is a better start for exact work.' : 'The source values were read off a picture, so they are estimates.');
  for (const d of r.differences) {
    lines.push(`- #${d.n} [${d.fingerprint}] page ${d.page} · ${d.label} · ${d.property}: original ${d.original}, rebuilt ${d.rebuilt} (${d.drift})${d.estimate ? ', estimate' : ''} · ${d.decision === 'accepted' ? 'accepted' : d.decision === 'fix' ? `open, to fix${d.note ? `: ${d.note}` : ''}` : 'open'} · ${d.property === 'font' ? 'use-font, fix or accept' : d.snap ? 'snap, fix or accept' : 'fix or accept'}`);
  }
  if (r.pictures.length) lines.push(`Side by side (original, rebuild, differences with numbered marks): ${r.pictures.map((p) => p.sideBySide).join(', ')}. Show it to the person; the preview's Original view (side by side, onion skin, swipe, heatmap) shows the same.`);
  if (r.open.length) {
    lines.push('Ask the person about each open difference: snap it to the original, fix it (you change it, then review again), use the real font, or accept it as it is. Call again with decisions: [{ fingerprint, action: "snap" | "fix" | "accept" | "use-font", note?, fontFile? }]. Never accept a difference on the person\'s behalf.');
    if (r.profile === 'strict') lines.push('Strict profile: print exports (print presets, the proof PDF, the shop hand-off) wait until every open difference is snapped, fixed or accepted.');
  } else if (r.differences.length || r.withinThresholds) {
    lines.push(`Nothing open: ${r.profile === 'strict' ? 'print exports can run.' : 'the rebuild is within the thresholds.'}`);
  }
  return lines.join('\n');
}
