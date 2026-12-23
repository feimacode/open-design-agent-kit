// Source values for imported designs (openspec add-import-diff-review): what
// each rebuilt element was in the source file (its box, the font it asked
// for, the stand-in used, size, letter-spacing, line height, alignment and
// colour), kept in import-source.json beside the design so the import review
// can measure the rebuild against it. Values read off a picture are marked
// as estimates.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as cheerio from 'cheerio';
import type { LayoutElement, LayoutParagraph } from './layoutModel';
import { chooseFont, splitTypeface } from './importFonts';

export const IMPORT_SOURCE_FILE = 'import-source.json';

/** The import reply's review line (openspec add-import-diff-review). */
export const REVIEW_OFFER =
  'This is a reconstruction of the original, not the original file: say so in those words. Offer the import review (review_feima_design_import) before the structure pass: it measures every part against the original, lists each difference (font stand-in, size, letter-spacing, line height, alignment, offset, colour) and draws the original beside the rebuild; the person snaps, fixes, accepts each one or supplies the real font. Print and brand work use its strict profile, where print exports wait until nothing is open. Never accept a difference for the person.';

export interface SourceTextStyle {
  /** The family the source asked for. */
  family?: string;
  /** The family the kit used instead, when it couldn't use the source's. */
  standIn?: string;
  /** px */
  size?: number;
  weight?: number;
  /** px */
  letterSpacing?: number;
  /** A multiple of the font size. */
  lineHeight?: number;
  align?: 'left' | 'center' | 'right' | 'justify';
  /** #rrggbb */
  color?: string;
}

export interface SourceElement {
  id: string;
  /** CSS selector inside the page's root. */
  selector: string;
  /** A name a person knows it by: the file's name for it, or its first words. */
  label: string;
  /** Page coordinates in px. */
  box: { x: number; y: number; w: number; h: number };
  style?: SourceTextStyle;
  /** Read off a picture, not from the file. */
  estimate?: boolean;
}

export interface SourcePage {
  page: number;
  /** Workspace-relative entry of the design that holds this page. */
  entryPath: string;
  /** Position of the page in its entry (a deck's slide), from 0. */
  index: number;
  width: number;
  height: number;
  /** Workspace-relative reference picture. */
  reference?: string;
  /** Every value on the page was read off a picture. */
  estimate?: boolean;
  elements: SourceElement[];
}

export interface ImportSource {
  version: 1;
  /** canva, pptx, pdf, svg or picture. */
  route: string;
  writtenAt: string;
  pages: SourcePage[];
}

const round = (n: number): number => Math.round(n * 100) / 100;

/** #rgb, #rrggbb, #rrggbbaa or rgb()/rgba() as #rrggbb; undefined when not a colour. */
export function hexColor(c: string | undefined): string | undefined {
  if (!c) return undefined;
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return `#${m[1]!.split('').map((ch) => ch + ch).join('')}`;
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s);
  if (m) return `#${m[1]}`;
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (m) return `#${[m[1], m[2], m[3]].map((v) => Math.max(0, Math.min(255, Math.round(Number(v)))).toString(16).padStart(2, '0')).join('')}`;
  return undefined;
}

const words = (text: string, fallback: string): string => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t ? `"${t.length > 40 ? `${t.slice(0, 39)}…` : t}"` : fallback;
};

function standInFor(family: string | undefined): { family?: string; standIn?: string } {
  if (!family) return {};
  const asked = splitTypeface(family).family;
  const choice = chooseFont(asked);
  return choice.family.toLowerCase() !== asked.toLowerCase() ? { family: asked, standIn: choice.family } : { family: asked };
}

/** File names a person didn't give ("Text 0", "Rectangle 3"). */
const GENERIC_NAME = /^(?:text|text ?box|shape|rectangle|rect|oval|ellipse|picture|image|group|line|connector|freeform|title|subtitle|content placeholder|placeholder|graphic)\s*\d*$/i;
const named = (name: string | undefined): string | undefined => (name && !GENERIC_NAME.test(name.trim()) ? `"${name.trim()}"` : undefined);

function paragraphsText(ps: LayoutParagraph[]): string {
  return ps.map((p) => p.runs.map((r) => (r.br ? ' ' : r.text)).join('')).join(' ');
}

function layoutStyle(ps: LayoutParagraph[]): SourceTextStyle | undefined {
  const p = ps.find((x) => x.runs.some((r) => !r.br && r.text.trim()));
  const run = p?.runs.find((r) => !r.br && r.text.trim());
  if (!p || !run) return undefined;
  const named = run.family ? splitTypeface(run.family) : undefined;
  const style: SourceTextStyle = { ...standInFor(run.family) };
  if (run.size) style.size = round(run.size);
  const weight = run.weight ?? named?.weight;
  if (weight) style.weight = weight;
  style.letterSpacing = round(run.letterSpacing ?? 0);
  if (p.lineHeight) style.lineHeight = round(p.lineHeight);
  style.align = p.align ?? 'left';
  const color = hexColor(run.color);
  if (color) style.color = color;
  return style;
}

/** Source values for the elements of a page read into the layout model (PowerPoint, PDF, SVG). */
export function layoutSourceElements(elements: LayoutElement[], origin = { x: 0, y: 0 }): SourceElement[] {
  const out: SourceElement[] = [];
  for (const el of elements) {
    const box = { x: round(origin.x + el.x), y: round(origin.y + el.y), w: round(el.w), h: round(el.h) };
    const selector = `[data-od-import-id="${el.id.replace(/"/g, '\\"')}"]`;
    if (el.type === 'group') {
      out.push(...layoutSourceElements(el.children, { x: origin.x + el.x, y: origin.y + el.y }));
      continue;
    }
    if (el.type === 'flattened') continue; // a crop of the reference: it matches by construction
    if (el.type === 'text') {
      const style = layoutStyle(el.paragraphs);
      out.push({ id: el.id, selector, label: words(paragraphsText(el.paragraphs), named(el.name) ?? `text ${el.id}`), box, ...(style ? { style } : {}) });
    } else {
      out.push({ id: el.id, selector, label: named(el.name) ?? `${el.type === 'picture' ? 'picture' : el.type === 'svg' ? 'drawing' : el.type} ${el.id}`, box });
    }
  }
  return out;
}

/** The subset of Canva's element shape the source values need. */
interface CanvaLike {
  id: string;
  type: string;
  top: number;
  left: number;
  width: number;
  height: number;
  textRegions?: Array<{ characters: string; formatting?: { fontSize?: number; fontWeight?: string | number; color?: string; textAlign?: string; lineHeight?: number; letterSpacing?: number; fontRef?: string } }>;
  elements?: unknown[];
}

const CANVA_ALIGN: Record<string, SourceTextStyle['align']> = { start: 'left', left: 'left', center: 'center', end: 'right', right: 'right', justify: 'justify' };

/** Source values for a Canva page's top-level elements; fonts maps Canva font refs to the face named and the family used. */
export function canvaSourceElements(elements: CanvaLike[], fonts: Map<string, { original?: string; family: string }>): SourceElement[] {
  return elements.map((el) => {
    const selector = `[data-canva-id="${el.id.replace(/"/g, '\\"')}"]`;
    const box = { x: round(el.left), y: round(el.top), w: round(el.width), h: round(el.height) };
    const regions = el.textRegions ?? [];
    if (el.type === 'text' && regions.length) {
      const first = regions.find((r) => r.characters.trim()) ?? regions[0]!;
      const f = first.formatting ?? {};
      const font = f.fontRef ? fonts.get(f.fontRef) : undefined;
      const style: SourceTextStyle = {};
      if (font) {
        style.family = font.original ?? font.family;
        if (font.original && font.original.toLowerCase() !== font.family.toLowerCase()) style.standIn = font.family;
      }
      if (typeof f.fontSize === 'number') style.size = round(f.fontSize);
      const w = typeof f.fontWeight === 'number' ? f.fontWeight : typeof f.fontWeight === 'string' && /^\d+$/.test(f.fontWeight) ? Number(f.fontWeight) : f.fontWeight === 'bold' ? 700 : undefined;
      if (w) style.weight = w;
      // Canva's letter spacing is a fraction of the font size.
      style.letterSpacing = typeof f.letterSpacing === 'number' && style.size ? round(f.letterSpacing * style.size) : 0;
      if (typeof f.lineHeight === 'number') style.lineHeight = round(f.lineHeight);
      style.align = CANVA_ALIGN[f.textAlign ?? 'start'] ?? 'left';
      const color = hexColor(f.color);
      if (color) style.color = color;
      return { id: el.id, selector, label: words(regions.map((r) => r.characters).join(''), `text ${el.id}`), box, style };
    }
    return { id: el.id, selector, label: `${el.type === 'rect' ? 'box' : el.type} ${el.id}`, box };
  });
}

const pxOf = (style: string, prop: string): number | undefined => {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*(-?[\\d.]+)px`, 'i').exec(style);
  return m ? Number(m[1]) : undefined;
};
const valOf = (style: string, prop: string): string | undefined => new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i').exec(style)?.[1]?.trim();

/**
 * Estimates for a page the agent rebuilt from a picture: each element with a
 * data-od-id (or data-od-import-id) placed with left/top/width/height in px,
 * with the text style written on it or its first styled child.
 */
export function pictureSourceElements(html: string): SourceElement[] {
  const $ = cheerio.load(html);
  const root = $('[data-od-import-page]').first();
  const out: SourceElement[] = [];
  root.find('[data-od-id], [data-od-import-id]').each((_, node) => {
    const el = $(node);
    const style = el.attr('style') ?? '';
    const x = pxOf(style, 'left');
    const y = pxOf(style, 'top');
    const w = pxOf(style, 'width');
    const h = pxOf(style, 'height');
    if (x === undefined || y === undefined || w === undefined || h === undefined) return;
    // Only elements placed on the page itself: nested ones are relative to their parent.
    if (el.parents('[data-od-id], [data-od-import-id]').filter((__, p) => root.find(p).length > 0).length) return;
    const odId = el.attr('data-od-id');
    const importId = el.attr('data-od-import-id');
    const id = importId ?? odId!;
    const selector = importId ? `[data-od-import-id="${importId.replace(/"/g, '\\"')}"]` : `[data-od-id="${odId!.replace(/"/g, '\\"')}"]`;
    const text = el.text();
    const styled = [el, ...el.find('[style]').toArray().map((n) => $(n))];
    const pick = (prop: string): string | undefined => {
      for (const s of styled) {
        const v = valOf(s.attr('style') ?? '', prop);
        if (v) return v;
      }
      return undefined;
    };
    const st: SourceTextStyle = {};
    if (text.trim()) {
      const family = pick('font-family')?.split(',')[0]?.replace(/['"]/g, '').trim();
      if (family) st.family = family;
      const size = pick('font-size');
      if (size && /px$/.test(size)) st.size = round(parseFloat(size));
      const ls = pick('letter-spacing');
      st.letterSpacing = ls && /px$/.test(ls) ? round(parseFloat(ls)) : ls && /em$/.test(ls) && st.size ? round(parseFloat(ls) * st.size) : 0;
      const lh = pick('line-height');
      if (lh && /^[\d.]+$/.test(lh)) st.lineHeight = round(Number(lh));
      const align = pick('text-align');
      if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') st.align = align;
      const color = hexColor(pick('color'));
      if (color) st.color = color;
    }
    out.push({ id, selector, label: words(text, named(el.attr('data-od-name')) ?? `element ${id}`), box: { x: round(x), y: round(y), w: round(w), h: round(h) }, ...(Object.keys(st).length ? { style: st } : {}), estimate: true });
  });
  return out;
}

/** Writes import-source.json in the import folder. */
export async function writeImportSource(workspaceRoot: string, dirRel: string, source: Omit<ImportSource, 'version'>): Promise<string> {
  const rel = path.posix.join(dirRel, IMPORT_SOURCE_FILE);
  await fs.writeFile(path.join(workspaceRoot, rel), `${JSON.stringify({ version: 1, ...source }, null, 2)}\n`);
  return rel;
}

/** import-source.json for a design's folder, or undefined. */
export async function readImportSource(workspaceRoot: string, entryPath: string): Promise<ImportSource | undefined> {
  const file = path.join(workspaceRoot, path.posix.dirname(entryPath), IMPORT_SOURCE_FILE);
  try {
    const raw = JSON.parse(await fs.readFile(file, 'utf8')) as ImportSource;
    return raw && raw.version === 1 && Array.isArray(raw.pages) ? raw : undefined;
  } catch {
    return undefined;
  }
}
