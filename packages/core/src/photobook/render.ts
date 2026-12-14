// Builds a photo book's HTML from its plan (openspec add-photo-book-layout).
// Every page is a window onto its unit (a spread or a single page) at trim
// plus bleed, so a photo across the fold continues exactly from one page to
// the next. On screen, facing pages sit side by side at trim size with the
// fold shaded; in print, each page is one PDF page at its bleed box.
import * as path from 'node:path';
import { resolveDesignSystemTokens } from '../generation/designSystemTokens';
import type { PhotoSet } from '../photos/photoSet';
import { BOOK_VIEW_CSS, BOOK_VIEW_JS } from './bookView';
import { photoPath } from '../photos/photoSet';
import { bleedBox, type CanvasFormat } from '../poster/formats';
import { placePhoto, slotRect, unitTrim, visibleRect } from './geometry';
import type { SlotDef, TextRole } from './layouts';
import { isPhotoFill, type AlbumPlan, type BookUnit, type PhotoFill } from './plan';

export const PHOTOBOOK_DATA_ID = 'od-photobook';

/** Font size of each text role, as a share of the page height. */
export const ROLE_SIZE: Record<TextRole, number> = { title: 0.068, kicker: 0.02, body: 0.019, caption: 0.017, quote: 0.04, date: 0.05 };
const ROLE_LINE: Record<TextRole, number> = { title: 1.08, kicker: 1.3, body: 1.45, caption: 1.35, quote: 1.2, date: 1.1 };

const DEFAULT_TOKENS: Record<string, string> = {
  '--bg': '#faf8f4',
  '--surface': '#ffffff',
  '--fg': '#1d1b18',
  '--muted': '#6b665e',
  '--border': '#d9d4ca',
  '--accent': '#9a5b2e',
  '--font-display': 'Georgia, "Times New Roman", serif',
  '--font-body': 'system-ui, -apple-system, "Segoe UI", sans-serif',
};

export interface BookStyle {
  /** `:root { … }` with the design system's tokens. */
  rootCss: string;
  /** @import lines for web fonts from the design system's tokens.css. */
  imports: string[];
  designSystemId?: string;
}

/** The style a book takes from a design system, or a quiet default with none. */
export function bookStyle(designSystem?: { id: string; body: string; tokensCss?: string; tokensOverrideCss?: string }): BookStyle {
  const tokens = new Map(Object.entries(DEFAULT_TOKENS));
  const imports: string[] = [];
  if (designSystem) {
    const resolved = resolveDesignSystemTokens({ designMd: designSystem.body, tokensCss: designSystem.tokensCss, overrideCss: designSystem.tokensOverrideCss });
    for (const name of Object.keys(DEFAULT_TOKENS)) {
      const v = resolved.tokens.get(name);
      if (v && !/url\(|expression\(|[<>{}]/i.test(v)) tokens.set(name, v);
    }
    // Keep other variables the tokens refer to (var(--x)), minus anything unsafe.
    for (const [name, v] of resolved.tokens) if (!tokens.has(name) && !/url\(|expression\(|[<>{}]/i.test(v)) tokens.set(name, v);
    for (const m of (designSystem.tokensCss ?? '').matchAll(/@import\s+url\((['"]?)(https:\/\/fonts\.(?:googleapis|bunny)\.net\/[^'")]+)\1\)\s*;/g)) imports.push(`@import url("${m[2]}");`);
  }
  return { rootCss: `:root{${[...tokens].map(([k, v]) => `${k}:${v}`).join(';')}}`, imports, designSystemId: designSystem?.id };
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const mm = (n: number): string => `${Math.round(n * 1000) / 1000}mm`;

export interface RenderInput {
  plan: AlbumPlan;
  set: PhotoSet;
  outputDir: string;
  /** Workspace-relative entry file, to make photo paths relative to it. */
  entryPath: string;
  style: BookStyle;
}

export interface PlacedPhoto {
  unit: BookUnit;
  slot: SlotDef;
  fill: PhotoFill;
  page: number;
}

function relFromEntry(input: RenderInput, setRel: string): string {
  const from = path.posix.dirname(input.entryPath.split(path.sep).join('/'));
  return path.posix.relative(from, photoPath(input.outputDir, input.set.id, setRel)).split('/').map(encodeURIComponent).join('/');
}

/** The image attributes for photo n: the screen copy on screen when there is one, and the original for print. */
function photoSrc(input: RenderInput, n: number): string {
  const p = input.set.photos.find((x) => x.n === n)!;
  const original = relFromEntry(input, p.file);
  if (!p.screen) return `src="${original}"`;
  return `src="${relFromEntry(input, p.screen)}" data-od-print-src="${original}"`;
}

function slotHtml(input: RenderInput, unit: BookUnit, slot: SlotDef): string {
  const f = input.plan.format;
  const fill = unit.fills[slot.id];
  const box = slotRect(f, unit.layout, slot);
  const pos = `left:${mm(box.x)};top:${mm(box.y)};width:${mm(box.w)};height:${mm(box.h)}`;
  if (slot.type === 'photo') {
    if (!isPhotoFill(fill)) return '';
    const p = input.set.photos.find((x) => x.n === fill.photo)!;
    const place = placePhoto(box, visibleRect(f, unit.layout, slot), p.width, p.height, fill.focus);
    return `<div class="slot photo" data-od-slot="${esc(slot.id)}" style="${pos}"><img ${photoSrc(input, fill.photo)} alt="" data-od-photo="${fill.photo}" data-od-print-mm="${Math.round(place.drawnW * 100) / 100}" style="object-position:${place.posX}% ${place.posY}%"></div>`;
  }
  if (!fill || isPhotoFill(fill)) return '';
  const role = slot.role ?? 'body';
  const paragraphs = fill.text
    .split(/\n{2,}/)
    .map((t) => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`)
    .join('');
  return `<div class="slot text role-${role} align-${slot.align ?? 'start'} valign-${slot.valign ?? 'start'}" data-od-slot="${esc(slot.id)}" style="${pos}">${paragraphs}</div>`;
}

/** One page: a bleed-box window onto its unit at `offset` pages from the unit's left. */
function pageHtml(input: RenderInput, unit: BookUnit, offset: number, side: 'left' | 'right'): string {
  const f = input.plan.format;
  const b = f.bleed ?? 0;
  const t = unitTrim(f, unit.layout);
  const page = unit.firstPage + offset;
  const slots = unit.layout.slots
    .filter((s) => {
      // Only slots that reach into this page (with its bleed).
      const r = slotRect(f, unit.layout, s);
      const lo = offset * f.width - b;
      const hi = offset * f.width + f.width + b;
      return r.x < hi && r.x + r.w > lo;
    })
    .map((s) => slotHtml(input, unit, s))
    .join('');
  return `<section class="page ${side}" data-od-page="${page}" data-od-layout="${unit.layout.id}"${unit.spread ? ` data-od-spread="${unit.spread}"` : ''}><div class="canvas" style="left:${mm(b - offset * f.width)};top:${mm(b)};width:${mm(t.w)};height:${mm(t.h)}">${slots}</div></section>`;
}

export function bookCss(format: CanvasFormat, style: BookStyle): string {
  const b = format.bleed ?? 0;
  const box = bleedBox(format, b);
  const roles = (Object.keys(ROLE_SIZE) as TextRole[])
    .map((r) => `.role-${r}{font-size:calc(${format.height}mm * ${ROLE_SIZE[r]});line-height:${ROLE_LINE[r]}}`)
    .join('\n');
  return `${style.imports.join('\n')}
${style.rootCss}
@page{size:${mm(box.width)} ${mm(box.height)};margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:#cfcac2;font-family:var(--font-body);color:var(--fg);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.book{display:flex;flex-direction:column;align-items:center;gap:28px;padding:28px 16px}
.row{display:flex;box-shadow:0 2px 14px rgba(0,0,0,.18)}
.blank{width:${mm(format.width)};height:${mm(format.height)};background:transparent}
.page{position:relative;flex:none;width:${mm(box.width)};height:${mm(box.height)};margin:${mm(-b)};clip-path:inset(${mm(b)});overflow:hidden;background:var(--bg)}
.row .page:first-child{margin-left:${mm(-b)}}
.page.right::after{content:"";position:absolute;z-index:3;top:0;bottom:0;left:${mm(b)};width:${mm(Math.min(10, format.width * 0.05))};background:linear-gradient(90deg,rgba(0,0,0,.16),rgba(0,0,0,0));pointer-events:none}
.page.left::after{content:"";position:absolute;z-index:3;top:0;bottom:0;right:${mm(b)};width:${mm(Math.min(6, format.width * 0.03))};background:linear-gradient(270deg,rgba(0,0,0,.1),rgba(0,0,0,0));pointer-events:none}
.canvas{position:absolute}
.slot{position:absolute;overflow:hidden}
.slot.photo{background:var(--surface)}
.slot.photo img{display:block;width:100%;height:100%;object-fit:cover}
.slot.text{display:flex;flex-direction:column;gap:.5em}
.slot.text p{margin:0}
.valign-start{justify-content:flex-start}.valign-center{justify-content:center}.valign-end{justify-content:flex-end}
.align-start{text-align:left}.align-center{text-align:center}.align-end{text-align:right}
.role-title,.role-quote,.role-date{font-family:var(--font-display);color:var(--fg);text-wrap:balance}
.role-title{font-weight:600;letter-spacing:-.01em}
.role-quote{font-style:italic}
.role-kicker{text-transform:uppercase;letter-spacing:.14em;color:var(--muted)}
.role-caption{color:var(--muted)}
${roles}
@media print{
  body{background:none}
  .book{display:block;padding:0}
  .blank{display:none}
  .row{display:block;box-shadow:none}
  .page{margin:0;clip-path:none;break-after:page;page-break-after:always}
  .page::after{display:none}
}`;
}

/** The book's HTML (every page, the spread view on screen, one page per PDF page in print). */
export function renderPhotoBook(input: RenderInput): string {
  const { plan } = input;
  const rows: string[] = [];
  const spreadCount = plan.units.filter((u) => u.layout.kind === 'spread').length;
  for (const unit of plan.units) {
    // The spread view's label and chapter for this row (openspec add-photo-book-mode).
    const chapter = unit.chapter >= 0 ? plan.chapters[unit.chapter]?.title ?? `Chapter ${unit.chapter + 1}` : '';
    const label = unit.spread ? `Spread ${unit.spread} of ${spreadCount} · pages ${unit.firstPage}–${unit.firstPage + 1}` : `Page ${unit.firstPage}`;
    const attrs = ` data-od-label="${esc(label)}"${chapter ? ` data-od-chapter="${esc(chapter)}"` : ''}`;
    if (unit.layout.kind === 'page') {
      const firstPage = unit.firstPage === 1;
      // Page 1 is a right-hand page facing the inside cover; the last page is a left-hand page.
      rows.push(`<div class="row"${attrs}>${firstPage ? '<div class="blank" data-od-inert></div>' : ''}${pageHtml(input, unit, 0, firstPage ? 'right' : 'left')}${firstPage ? '' : '<div class="blank" data-od-inert></div>'}</div>`);
    } else rows.push(`<div class="row"${attrs}>${pageHtml(input, unit, 0, 'left')}${pageHtml(input, unit, 1, 'right')}</div>`);
  }
  const meta = {
    format: plan.format.id,
    photoSet: plan.photoSet,
    pages: plan.pageCount,
    spreads: plan.units.filter((u) => u.layout.kind === 'spread').length,
    designSystem: input.style.designSystemId,
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(plan.title)}</title>
<style>${bookCss(plan.format, input.style)}
${BOOK_VIEW_CSS}</style>
<script type="application/json" id="${PHOTOBOOK_DATA_ID}">${JSON.stringify(meta).replace(/</g, '\\u003c')}</script>
</head>
<body data-od-photobook data-od-format="${plan.format.id}">
<main class="book">
<!-- ${esc(plan.title).replace(/-{2,}/g, '-')}: ${plan.pageCount} pages, ${esc(plan.format.label)}. Made from album.json by render_feima_design_photo_book: to change the book, edit the plan (or call edit_feima_design_photo_book) and render again; never edit this HTML. -->
${rows.join('\n')}
</main>
<script>${BOOK_VIEW_JS}</script>
</body>
</html>
`;
}

export interface CoverGeometry {
  /** Spine width in mm. */
  spine: number;
  /** Spine text only when the spine is at least this wide. */
  minTextMm: number;
  /** Extra wrap around each edge beyond the bleed (hardcovers), mm. */
  wrap?: number;
}

/** The cover sheet: back, spine and front side by side, with bleed (and any wrap) on every outer edge. */
export function renderPhotoBookCover(input: RenderInput, geometry: CoverGeometry): { html: string; width: number; height: number; warnings: string[] } {
  const { plan } = input;
  const cover = plan.cover!;
  const f = plan.format;
  const b = (f.bleed ?? 0) + (geometry.wrap ?? 0);
  const W = f.width;
  const H = f.height;
  const S = geometry.spine;
  const width = 2 * W + S + 2 * b;
  const height = H + 2 * b;
  const warnings: string[] = [];
  const set = input.set;
  const img = (fill: PhotoFill, box: { x: number; y: number; w: number; h: number }, visible: { x: number; y: number; w: number; h: number }) => {
    const p = set.photos.find((x) => x.n === fill.photo)!;
    const place = placePhoto(box, visible, p.width, p.height, fill.focus);
    return `<div class="slot photo" style="left:${mm(box.x)};top:${mm(box.y)};width:${mm(box.w)};height:${mm(box.h)}"><img ${photoSrc(input, fill.photo)} alt="" data-od-photo="${fill.photo}" data-od-print-mm="${Math.round(place.drawnW * 100) / 100}" style="object-position:${place.posX}% ${place.posY}%"></div>`;
  };
  // Front: the photo fills the front panel to the bleed on its three outer edges, over a title band.
  const frontX = b + W + S;
  const bandH = H * 0.22;
  const front = img(cover.front, { x: frontX, y: 0, w: W + b, h: b + H - bandH }, { x: frontX, y: b, w: W, h: H - bandH });
  const title = `<div class="slot text role-title align-center valign-center" style="left:${mm(frontX + W * 0.08)};top:${mm(b + H - bandH)};width:${mm(W * 0.84)};height:${mm(bandH * (cover.subtitle ? 0.62 : 0.9))}"><p>${esc(cover.title)}</p></div>${
    cover.subtitle ? `<div class="slot text role-kicker align-center valign-start" style="left:${mm(frontX + W * 0.08)};top:${mm(b + H - bandH * 0.38)};width:${mm(W * 0.84)};height:${mm(bandH * 0.3)}"><p>${esc(cover.subtitle)}</p></div>` : ''
  }`;
  let spine = '';
  if (cover.spine) {
    if (S < geometry.minTextMm) warnings.push(`The spine is ${S.toFixed(1)} mm wide, under the ${geometry.minTextMm} mm the printer needs for text, so the spine text was left off.`);
    else
      spine = `<div class="spine" style="left:${mm(b + W)};top:${mm(b)};width:${mm(S)};height:${mm(H)}"><span style="font-size:${mm(Math.min(S * 0.55, H * 0.03))}">${esc(cover.spine)}</span></div>`;
  }
  let back = '';
  if (cover.back?.photo) {
    const bw = W * 0.62;
    back += img(cover.back.photo, { x: b + (W - bw) / 2, y: b + H * 0.14, w: bw, h: bw * 0.75 }, { x: b + (W - bw) / 2, y: b + H * 0.14, w: bw, h: bw * 0.75 });
  }
  if (cover.back?.text) {
    back += `<div class="slot text role-body align-center valign-start" style="left:${mm(b + W * 0.14)};top:${mm(b + H * (cover.back.photo ? 0.66 : 0.35))};width:${mm(W * 0.72)};height:${mm(H * 0.25)}"><p>${esc(cover.back.text)}</p></div>`;
  }
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(plan.title)}, cover</title>
<style>${input.style.imports.join('\n')}
${input.style.rootCss}
@page{size:${mm(width)} ${mm(height)};margin:0}
*{box-sizing:border-box}html,body{margin:0}
body{background:#cfcac2;font-family:var(--font-body);color:var(--fg);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{position:relative;width:${mm(width)};height:${mm(height)};background:var(--bg);overflow:hidden;margin:24px auto}
.slot{position:absolute;overflow:hidden}.slot.photo img{display:block;width:100%;height:100%;object-fit:cover}
.slot.text{display:flex;flex-direction:column}.slot.text p{margin:0}
.valign-start{justify-content:flex-start}.valign-center{justify-content:center}.align-center{text-align:center}
.role-title{font-family:var(--font-display);font-weight:600;font-size:calc(${H}mm * 0.06);line-height:1.08;text-wrap:balance}
.role-kicker{text-transform:uppercase;letter-spacing:.14em;color:var(--muted);font-size:calc(${H}mm * 0.02)}
.role-body{font-size:calc(${H}mm * 0.019);line-height:1.45}
.spine{position:absolute;display:flex;align-items:center;justify-content:center;background:var(--bg)}
.spine span{writing-mode:vertical-rl;font-family:var(--font-display);white-space:nowrap}
.guide{position:absolute;top:0;bottom:0;border-left:1px dashed rgba(0,0,0,.35)}
@media print{body{background:none}.sheet{margin:0}.guide{display:none}}
</style></head>
<body data-od-photobook-cover data-od-spine-mm="${S}">
<div class="sheet">${back}${spine}${front}${title}
<div class="guide" style="left:${mm(b + W)}"></div><div class="guide" style="left:${mm(b + W + S)}"></div></div>
</body></html>
`;
  return { html, width, height, warnings };
}
