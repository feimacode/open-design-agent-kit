// PDF reader for the file import (openspec add-design-file-import). pdf.js
// (Apache-2.0) runs in the kit's own browser, never in Node, on a page served
// from memory: for each page it renders the reference picture, reads the text
// items (font, size, position) and the pictures' boxes, and renders the page
// twice more with operations left out (no text; no text and no pictures), so
// the drawing becomes one layer beneath the pictures and the text. Text items
// are regrouped here into lines and paragraphs; their colour is read from the
// pixels the text adds to the page. A page with no text layer is a scan: it
// goes the picture route. Embedded font files are never extracted.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Finding } from '../poster/preflight';
import { IMPORT_ORIGIN, withImportPage } from './importBrowser';
import type { LayoutElement, LayoutPage, LayoutParagraph, LayoutRun } from './layoutModel';

/** Pages read in one call. */
export const MAX_PDF_PAGES = 20;
/** Device pixels per CSS px for the reference and picture renders. */
const RENDER_SCALE = 2;
/** Longest side of a render, in device pixels. */
const MAX_RENDER_SIDE = 4096;

/** pdf.js's two module files: bundled hosts copy them to <out>/preview/pdfjs/, dev runs read node_modules. */
export async function pdfjsFiles(): Promise<{ lib: string; worker: string }> {
  const candidates: string[] = [path.join(__dirname, 'preview', 'pdfjs')];
  try {
    candidates.push(path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'build'));
  } catch {
    // Bundled: node_modules isn't there.
  }
  for (const dir of candidates) {
    try {
      const [lib, worker] = await Promise.all([fs.readFile(path.join(dir, 'pdf.min.mjs'), 'utf8'), fs.readFile(path.join(dir, 'pdf.worker.min.mjs'), 'utf8')]);
      return { lib, worker };
    } catch {
      // next
    }
  }
  throw new Error('pdf.js is missing from this install (preview/pdfjs). Reinstall the package.');
}

/** The page script: loads pdf.js with its worker on the main thread and reads pages on request. */
const PAGE_SCRIPT = String.raw`
import * as pdfjsLib from '/pdf.min.mjs';
globalThis.pdfjsWorker = await import('/pdf.worker.min.mjs');
const OPS = pdfjsLib.OPS;
const TEXT_OPS = new Set([OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText]);
const IMAGE_OPS = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintInlineImageXObjectGroup, OPS.paintImageXObjectRepeat]);
let doc;
async function open() {
  if (doc) return doc;
  const data = new Uint8Array(await (await fetch('/file.pdf')).arrayBuffer());
  doc = await pdfjsLib.getDocument({ data, isEvalSupported: false, enableXfa: false, disableFontFace: false, useSystemFonts: false, standardFontDataUrl: undefined }).promise;
  return doc;
}
function canvasFor(vp, scale) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(vp.width * scale));
  c.height = Math.max(1, Math.round(vp.height * scale));
  return c;
}
async function render(page, vp, scale, filter, extra) {
  const canvas = canvasFor(vp, scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const task = page.render({ canvasContext: ctx, canvas, viewport: vp, transform: [scale, 0, 0, scale, 0, 0], operationsFilter: filter, ...extra });
  await task.promise;
  return { canvas, ctx, task };
}
function fontInfo(page, name) {
  try {
    if (page.commonObjs.has(name)) {
      const f = page.commonObjs.get(name);
      return { name: f.name || f.loadedName || '', bold: !!f.bold, black: !!f.black, italic: !!f.italic, fallback: f.fallbackName || '' };
    }
  } catch (e) {}
  return { name: '', bold: false, black: false, italic: false, fallback: '' };
}
function textColor(full, bare, x, y, w, h, scale) {
  const W = full.canvas.width, H = full.canvas.height;
  const x0 = Math.max(0, Math.floor(x * scale)), y0 = Math.max(0, Math.floor(y * scale));
  const x1 = Math.min(W, Math.ceil((x + w) * scale)), y1 = Math.min(H, Math.ceil((y + h) * scale));
  if (x1 <= x0 || y1 <= y0) return null;
  const a = full.ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  const b = bare.ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let max = 0;
  const diffs = new Float32Array(a.length / 4);
  for (let i = 0, j = 0; i < a.length; i += 4, j++) {
    const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    diffs[j] = d;
    if (d > max) max = d;
  }
  if (max < 30) return null;
  let r = 0, g = 0, bl = 0, n = 0;
  for (let i = 0, j = 0; i < a.length; i += 4, j++) {
    if (diffs[j] >= max * 0.8) { r += a[i]; g += a[i + 1]; bl += a[i + 2]; n++; }
  }
  const hx = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return '#' + hx(r) + hx(g) + hx(bl);
}
function blank(c) {
  const d = c.ctx.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
  for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 8) return false;
  return true;
}
function corners(c) {
  const W = c.canvas.width, H = c.canvas.height;
  const px = (x, y) => Array.from(c.ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
  return [px(2, 2), px(W - 3, 2), px(2, H - 3), px(W - 3, H - 3)];
}
globalThis.odReadPdf = async (numbers, maxSide) => {
  const d = await open();
  const meta = await d.getMetadata().catch(() => null);
  const out = { pageCount: d.numPages, info: meta && meta.info ? { Producer: meta.info.Producer || '', Creator: meta.info.Creator || '', Title: meta.info.Title || '' } : {}, pages: [] };
  for (const n of numbers) {
    if (n < 1 || n > d.numPages) continue;
    const page = await d.getPage(n);
    const vp = page.getViewport({ scale: 96 / 72 });
    const scale = Math.min(${RENDER_SCALE}, maxSide / Math.max(vp.width, vp.height));
    const ops = await page.getOperatorList();
    const fn = ops.fnArray;
    const full = await render(page, vp, scale, null, { recordImages: true });
    const coords = page.imageCoordinates ? Array.from(page.imageCoordinates) : [];
    const noText = await render(page, vp, scale, (i) => !TEXT_OPS.has(fn[i]));
    const drawing = await render(page, vp, scale, (i) => !TEXT_OPS.has(fn[i]) && !IMAGE_OPS.has(fn[i]), { background: 'rgba(0,0,0,0)' });
    const tc = await page.getTextContent({ includeMarkedContent: false, disableNormalization: false });
    const items = [];
    for (const it of tc.items) {
      if (typeof it.str !== 'string' || !it.str.length) continue;
      const t = pdfjsLib.Util.transform(vp.transform, it.transform);
      const size = Math.hypot(t[2], t[3]);
      if (!size) continue;
      const angle = Math.atan2(t[1], t[0]) * 180 / Math.PI;
      const style = tc.styles[it.fontName] || {};
      const ascent = typeof style.ascent === 'number' && style.ascent > 0 ? style.ascent : 0.8;
      const descent = typeof style.descent === 'number' ? Math.abs(style.descent) : 0.2;
      const width = it.width * vp.scale;
      const f = fontInfo(page, it.fontName);
      const top = t[5] - ascent * size;
      const color = Math.abs(angle) < 1 ? textColor(full, noText, t[4], top, Math.max(width, size * 0.3), size * (ascent + descent), scale) : null;
      items.push({ str: it.str, x: t[4], y: t[5], size, width, angle, ascent, descent, eol: !!it.hasEOL, font: f.name, bold: f.bold || f.black, italic: f.italic, generic: style.fontFamily || '', color });
    }
    const pictures = [];
    for (let i = 0; i + 5 < coords.length; i += 6) {
      const ax = coords[i], ay = coords[i + 1], bx = coords[i + 2], by = coords[i + 3], cx = coords[i + 4], cy = coords[i + 5];
      const xs = [ax, bx, cx, bx + cx - ax], ys = [ay, by, cy, by + cy - ay];
      const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys)), x1 = Math.min(1, Math.max(...xs)), y1 = Math.min(1, Math.max(...ys));
      const w = (x1 - x0) * vp.width, h = (y1 - y0) * vp.height;
      if (w < 8 || h < 8) continue;
      const crop = document.createElement('canvas');
      crop.width = Math.max(1, Math.round(w * scale));
      crop.height = Math.max(1, Math.round(h * scale));
      crop.getContext('2d').drawImage(noText.canvas, x0 * noText.canvas.width, y0 * noText.canvas.height, crop.width, crop.height, 0, 0, crop.width, crop.height);
      pictures.push({ x: x0 * vp.width, y: y0 * vp.height, w, h, png: crop.toDataURL('image/png') });
    }
    out.pages.push({
      number: n,
      width: vp.width,
      height: vp.height,
      items,
      pictures,
      corners: corners(full),
      reference: full.canvas.toDataURL('image/png'),
      drawing: blank(drawing) ? null : drawing.canvas.toDataURL('image/png'),
    });
    page.cleanup();
  }
  return out;
};
globalThis.odReady = true;
`;

export interface PdfTextItem {
  str: string;
  /** Baseline start, CSS px. */
  x: number;
  y: number;
  size: number;
  width: number;
  angle: number;
  ascent: number;
  descent: number;
  eol: boolean;
  font: string;
  bold: boolean;
  italic: boolean;
  generic: string;
  color: string | null;
}

interface RawPage {
  number: number;
  width: number;
  height: number;
  items: PdfTextItem[];
  pictures: Array<{ x: number; y: number; w: number; h: number; png: string }>;
  corners: number[][];
  reference: string;
  drawing: string | null;
}

export interface PdfPageRead {
  number: number;
  width: number;
  height: number;
  /** No text layer: the picture route. */
  scan: boolean;
  layout: LayoutPage;
  /** The page's own render (PNG). */
  reference: Buffer;
  /** Files the layout refers to, relative to the design (assets/...). */
  files: Array<{ file: string; data: Buffer }>;
}

export interface PdfLayoutRead {
  pageCount: number;
  info: { Producer?: string; Creator?: string; Title?: string };
  pages: PdfPageRead[];
  findings: Finding[];
}

const dataUrl = (u: string): Buffer => Buffer.from(u.replace(/^data:[^,]*,/, ''), 'base64');

/** A PDF font name as a family the stand-ins know: "ABCDEF+OpenSans-Bold" → "Open Sans Bold". */
export function pdfFontFamily(name: string): string {
  let n = name.replace(/^[A-Z]{6}\+/, '').replace(/,/g, '-');
  n = n.replace(/(MT|PS|PSMT|Std|Pro)(?=$|-)/g, '').replace(/-/g, ' ');
  n = n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  return n;
}

/** Colours read from anti-aliased pixels: channels near black or white snap to them. */
export function snapColor(hex: string | null): string {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return '#000000';
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).map((v) => (v <= 10 ? 0 : v >= 245 ? 255 : v));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const colorDistance = (a: string | undefined, b: string | undefined): number => {
  if (!a || !b) return a === b ? 0 : 999;
  return [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);
};

function runOf(item: PdfTextItem, text: string): LayoutRun {
  const fam = item.font ? pdfFontFamily(item.font) : item.generic === 'serif' ? 'Times' : item.generic === 'monospace' ? 'Courier' : 'Helvetica';
  return { text, family: fam, size: Math.round(item.size * 100) / 100, ...(item.bold && !/bold|black|heavy/i.test(fam) ? { weight: 700 } : {}), ...(item.italic && !/italic|oblique/i.test(fam) ? { italic: true } : {}), color: snapColor(item.color) };
}

const sameStyle = (a: LayoutRun, b: LayoutRun): boolean => a.family === b.family && a.size === b.size && a.weight === b.weight && a.italic === b.italic && colorDistance(a.color, b.color) < 30;

interface Line {
  x: number;
  right: number;
  baseline: number;
  size: number;
  ascent: number;
  descent: number;
  runs: LayoutRun[];
  family: string;
}

/** Text items into lines: same baseline, close together. */
export function groupLines(items: PdfTextItem[]): Line[] {
  const flat = items.filter((i) => Math.abs(i.angle) < 1).sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: Line[] = [];
  let cur: Line | undefined;
  let prev: PdfTextItem | undefined;
  for (const it of flat) {
    const sameLine = cur && prev && Math.abs(it.y - cur.baseline) < Math.max(cur.size, it.size) * 0.35 && it.x >= cur.right - cur.size * 0.5 && it.x - cur.right < Math.max(cur.size, it.size) * 1.6 && !prev.eol;
    if (!sameLine || !cur) {
      if (!it.str.trim()) {
        prev = it;
        continue;
      }
      cur = { x: it.x, right: it.x + it.width, baseline: it.y, size: it.size, ascent: it.ascent, descent: it.descent, runs: [runOf(it, it.str.replace(/^\s+/, ''))], family: runOf(it, '').family! };
      lines.push(cur);
    } else {
      const gap = it.x - cur.right;
      const last = cur.runs[cur.runs.length - 1]!;
      const space = gap > Math.min(cur.size, it.size) * 0.12 && !/\s$/.test(last.text) && !/^\s/.test(it.str) ? ' ' : '';
      const run = runOf(it, space + it.str);
      if (sameStyle(last, run)) last.text += run.text;
      else cur.runs.push(run);
      cur.right = Math.max(cur.right, it.x + it.width);
      if (it.size > cur.size) {
        cur.size = it.size;
        cur.ascent = it.ascent;
        cur.descent = it.descent;
      }
    }
    prev = it;
  }
  for (const l of lines) {
    const last = l.runs[l.runs.length - 1]!;
    last.text = last.text.replace(/\s+$/, '');
    l.runs = l.runs.filter((r) => r.text);
  }
  return lines.filter((l) => l.runs.length);
}

interface Block {
  lines: Line[];
  align: 'left' | 'center' | 'right';
}

/** Lines into paragraphs: same size and family, evenly spaced, sharing an edge or a centre. */
export function groupParagraphs(lines: Line[]): Block[] {
  const sorted = [...lines].sort((a, b) => a.baseline - b.baseline || a.x - b.x);
  const used = new Set<Line>();
  const blocks: Block[] = [];
  for (const first of sorted) {
    if (used.has(first)) continue;
    used.add(first);
    const block: Line[] = [first];
    let gap: number | undefined;
    for (const next of sorted) {
      if (used.has(next)) continue;
      const last = block[block.length - 1]!;
      const d = next.baseline - last.baseline;
      if (d <= 0) continue;
      if (d > last.size * 2) break;
      const sizeOk = Math.abs(next.size - first.size) <= first.size * 0.12 && next.family === first.family;
      const tol = first.size * 0.6;
      const lefts = Math.abs(next.x - first.x) <= tol;
      const centres = Math.abs((next.x + next.right) / 2 - (first.x + first.right) / 2) <= tol;
      const rights = Math.abs(next.right - first.right) <= tol;
      const overlap = Math.min(next.right, Math.max(...block.map((l) => l.right))) - Math.max(next.x, Math.min(...block.map((l) => l.x))) > 0;
      const evenly = gap === undefined || Math.abs(d - gap) <= gap * 0.25;
      if (sizeOk && overlap && evenly && (lefts || centres || rights)) {
        block.push(next);
        used.add(next);
        gap ??= d;
      }
    }
    const tol = first.size * 0.6;
    const allLeft = block.every((l) => Math.abs(l.x - first.x) <= tol);
    const allCentre = block.every((l) => Math.abs((l.x + l.right) / 2 - (first.x + first.right) / 2) <= tol);
    const allRight = block.every((l) => Math.abs(l.right - first.right) <= tol);
    blocks.push({ lines: block, align: block.length > 1 && !allLeft && allCentre ? 'center' : block.length > 1 && !allLeft && allRight ? 'right' : 'left' });
  }
  return blocks;
}

function blockElement(b: Block, id: string): LayoutElement {
  const first = b.lines[0]!;
  const lineGap = b.lines.length > 1 ? (b.lines[b.lines.length - 1]!.baseline - first.baseline) / (b.lines.length - 1) : first.size * 1.2;
  const lineHeight = Math.max(0.8, lineGap / first.size);
  // The first baseline sits where the PDF puts it: CSS centres the font's own box in the line.
  const top = first.baseline - ((lineHeight - (first.ascent + first.descent)) / 2 + first.ascent) * first.size;
  const left = Math.min(...b.lines.map((l) => l.x));
  const right = Math.max(...b.lines.map((l) => l.right));
  const runs: LayoutRun[] = [];
  b.lines.forEach((l, i) => {
    if (i > 0) runs.push({ text: '', br: true });
    runs.push(...l.runs);
  });
  const para: LayoutParagraph = { runs, align: b.align, lineHeight: Math.round(lineHeight * 1000) / 1000 };
  return { type: 'text', id, x: left, y: top, w: Math.max(1, right - left), h: lineGap * b.lines.length, paragraphs: [para], wrap: false };
}

function rotatedElement(it: PdfTextItem, id: string): LayoutElement {
  const h = it.size * (it.ascent + it.descent);
  const th = (it.angle * Math.PI) / 180;
  // Centre of the box in the item's own frame (baseline start at 0,0), turned with it.
  const lx = it.width / 2;
  const ly = -it.ascent * it.size + h / 2;
  const cx = it.x + lx * Math.cos(th) - ly * Math.sin(th);
  const cy = it.y + lx * Math.sin(th) + ly * Math.cos(th);
  return { type: 'text', id, x: cx - it.width / 2, y: cy - h / 2, w: Math.max(1, it.width), h, rotation: it.angle, paragraphs: [{ runs: [runOf(it, it.str)], lineHeight: it.ascent + it.descent }], wrap: false };
}

/** One page's read into a layout page (pure; exported for tests). */
export function pdfPageLayout(raw: Omit<RawPage, 'reference' | 'pictures' | 'drawing'> & { pictures: Array<{ x: number; y: number; w: number; h: number; file: string }>; drawing?: string }): LayoutPage {
  const elements: LayoutElement[] = [];
  if (raw.drawing) elements.push({ type: 'picture', id: 'drawing', name: 'drawing', x: 0, y: 0, w: raw.width, h: raw.height, src: raw.drawing, alt: '' });
  raw.pictures.forEach((p, i) => elements.push({ type: 'picture', id: `picture-${i + 1}`, x: p.x, y: p.y, w: p.w, h: p.h, src: p.file, alt: '' }));
  const blocks = groupParagraphs(groupLines(raw.items));
  blocks.forEach((b, i) => elements.push(blockElement(b, `text-${i + 1}`)));
  raw.items.filter((it) => Math.abs(it.angle) >= 1 && it.str.trim()).forEach((it, i) => elements.push(rotatedElement(it, `rotated-${i + 1}`)));
  const [a, b2, c, d] = raw.corners;
  const same = a && b2 && c && d && [b2, c, d].every((p) => p.every((v, k) => Math.abs(v - a[k]!) < 6));
  const bg = same ? `#${a!.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}` : '#ffffff';
  return { number: raw.number, width: raw.width, height: raw.height, background: { color: bg }, elements };
}

/** Reads a PDF's pages (1-based, default the first MAX_PDF_PAGES) in the kit's browser. */
export async function readPdfLayout(data: Buffer, options: { pages?: number[]; browserPath?: string } = {}): Promise<PdfLayoutRead> {
  const { lib, worker } = await pdfjsFiles();
  const js = (body: string) => ({ contentType: 'text/javascript', body });
  const files = {
    '/': { contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><script type="module" src="/run.mjs"></script>' },
    '/run.mjs': js(PAGE_SCRIPT),
    '/pdf.min.mjs': js(lib),
    '/pdf.worker.min.mjs': js(worker),
    '/file.pdf': { contentType: 'application/pdf', body: data },
  };
  return withImportPage(files, async (page) => {
    await page.goto(`${IMPORT_ORIGIN}/`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction('globalThis.odReady === true', { timeout: 30000 });
    const wanted = options.pages?.length ? options.pages.slice(0, MAX_PDF_PAGES) : Array.from({ length: MAX_PDF_PAGES }, (_, i) => i + 1);
    const raw = (await page.evaluate(`globalThis.odReadPdf(${JSON.stringify(wanted)}, ${MAX_RENDER_SIDE})`)) as { pageCount: number; info: PdfLayoutRead['info']; pages: RawPage[] };
    const findings: Finding[] = [];
    if (!options.pages?.length && raw.pageCount > MAX_PDF_PAGES) findings.push({ check: 'import-pages', severity: 'warning', message: `The PDF has ${raw.pageCount} pages; the first ${MAX_PDF_PAGES} were imported. Pass pages to pick others.` });
    const pages: PdfPageRead[] = raw.pages.map((p) => {
      const files: Array<{ file: string; data: Buffer }> = [];
      const pictures = p.pictures.map((pic, i) => {
        const file = `assets/page-${p.number}-picture-${i + 1}.png`;
        files.push({ file, data: dataUrl(pic.png) });
        return { x: pic.x, y: pic.y, w: pic.w, h: pic.h, file };
      });
      let drawing: string | undefined;
      if (p.drawing) {
        drawing = `assets/page-${p.number}-drawing.png`;
        files.push({ file: drawing, data: dataUrl(p.drawing) });
      }
      const scan = !p.items.some((i) => i.str.trim());
      const layout = pdfPageLayout({ ...p, pictures, drawing });
      return { number: p.number, width: p.width, height: p.height, scan, layout, reference: dataUrl(p.reference), files };
    });
    return { pageCount: raw.pageCount, info: raw.info ?? {}, pages, findings };
  }, { browserPath: options.browserPath, purpose: 'Reading a PDF' });
}
