// The layout model for imported files (openspec add-design-file-import): each
// reader (PowerPoint, PDF, SVG) turns a file into pages of positioned
// elements, and renderLayoutPage() turns a page into the root element of a
// fixed-size HTML design. Coordinates are CSS pixels from the page's top
// left; a group's children are relative to the group's box.
import type { Finding } from '../poster/preflight';
import { chooseFont, splitTypeface, type FontChoice } from './importFonts';
import { escAttr, escHtml, px } from './layoutWriter';

export interface LayoutRun {
  text: string;
  /** The family the file named (a stand-in is chosen when it isn't on Google Fonts). */
  family?: string;
  weight?: number;
  italic?: boolean;
  /** Font size in px. */
  size?: number;
  color?: string;
  underline?: boolean;
  strike?: boolean;
  /** Letter spacing in px. */
  letterSpacing?: number;
  link?: string;
  /** A line break inside the paragraph. */
  br?: boolean;
}

export interface LayoutParagraph {
  runs: LayoutRun[];
  align?: 'left' | 'center' | 'right' | 'justify';
  /** Line height as a multiple of the font size. */
  lineHeight?: number;
  /** A bullet character, drawn before the text. */
  bullet?: string;
  /** Left indent in px. */
  indent?: number;
  spaceBefore?: number;
  spaceAfter?: number;
}

interface LayoutBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  opacity?: number;
  flipX?: boolean;
  flipY?: boolean;
  /** A name from the file (a shape's name, a group's id), kept as data-od-name. */
  name?: string;
}

export interface LayoutStroke {
  color: string;
  width: number;
  dash?: boolean;
}

export type LayoutElement =
  | (LayoutBase & {
      type: 'text';
      paragraphs: LayoutParagraph[];
      /** Insets in px: top, right, bottom, left. */
      padding?: [number, number, number, number];
      valign?: 'top' | 'middle' | 'bottom';
      /** false: lines never wrap (PDF lines, PowerPoint wrap="none"). */
      wrap?: boolean;
      fill?: string;
      stroke?: LayoutStroke;
      radius?: number;
    })
  | (LayoutBase & { type: 'box'; fill?: string; gradient?: string; stroke?: LayoutStroke; radius?: number; ellipse?: boolean })
  | (LayoutBase & { type: 'svg'; viewBox: { w: number; h: number }; markup: string; preserveAspectRatio?: string; /** Holds text people read (an imported SVG): not hidden from screen readers. */ accessible?: boolean })
  | (LayoutBase & {
      type: 'picture';
      /** Relative to the design (assets/...). */
      src: string;
      /** Crop as fractions of the picture cut from each side. */
      crop?: { l: number; t: number; r: number; b: number };
      alt?: string;
    })
  | (LayoutBase & { type: 'table'; columns: number[]; rows: Array<{ height: number; cells: Array<{ paragraphs: LayoutParagraph[]; fill?: string; span?: number }> }>; border?: LayoutStroke })
  | (LayoutBase & { type: 'group'; children: LayoutElement[]; /** Clip the children to an ellipse (a picture cut to a circle). */ clip?: 'ellipse' })
  /** Something the reader can't rebuild: drawn from the reference picture in its box. */
  | (LayoutBase & { type: 'flattened'; why: string });

export interface LayoutPage {
  number: number;
  width: number;
  height: number;
  background?: { color?: string; picture?: string; gradient?: string };
  elements: LayoutElement[];
  /** Speaker notes (PowerPoint). */
  notes?: string;
}

export interface LayoutRenderContext {
  pageNumber: number;
  /** The page's reference picture, relative to the design. */
  referencePng?: string;
  findings: Finding[];
  /** Google families the page uses (for links). */
  usedFamilies: Set<string>;
  /** Families the file named that a stand-in replaced: original → stand-in. */
  substitutions: Map<string, string>;
}

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\)|transparent)$/i;
const colorOk = (c: string | undefined): string | undefined => (c && COLOR.test(c.trim()) ? c.trim() : undefined);

const fontCache = new Map<string, FontChoice>();
function fontFor(family: string, ctx: LayoutRenderContext): FontChoice {
  const key = family.trim();
  let choice = fontCache.get(key);
  if (!choice) {
    choice = chooseFont(splitTypeface(key).family);
    fontCache.set(key, choice);
  }
  if (choice.original && choice.original.toLowerCase() !== choice.family.toLowerCase()) ctx.substitutions.set(choice.original, choice.family);
  ctx.usedFamilies.add(choice.family);
  return choice;
}

function runStyle(run: LayoutRun, ctx: LayoutRenderContext): string {
  const parts: string[] = [];
  if (run.family) {
    const font = fontFor(run.family, ctx);
    parts.push(`font-family:'${font.family}', ${font.generic}`);
    const named = splitTypeface(run.family);
    const weight = run.weight ?? named.weight;
    if (weight && weight !== 400) parts.push(`font-weight:${weight}`);
    if (run.italic ?? named.italic) parts.push('font-style:italic');
  } else {
    if (run.weight && run.weight !== 400) parts.push(`font-weight:${run.weight}`);
    if (run.italic) parts.push('font-style:italic');
  }
  if (run.size) parts.push(`font-size:${px(run.size)}`);
  const color = colorOk(run.color);
  if (color) parts.push(`color:${color}`);
  const deco = [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  if (deco) parts.push(`text-decoration:${deco}`);
  if (run.letterSpacing) parts.push(`letter-spacing:${px(run.letterSpacing)}`);
  return parts.join(';');
}

export function paragraphsHtml(paragraphs: LayoutParagraph[], ctx: LayoutRenderContext): string {
  return paragraphs
    .map((p) => {
      const first = p.runs.find((r) => !r.br && r.text);
      const style = [
        'margin:0',
        `text-align:${p.align ?? 'left'}`,
        p.lineHeight ? `line-height:${Math.round(p.lineHeight * 1000) / 1000}` : '',
        p.indent ? `padding-left:${px(p.indent)}` : '',
        p.spaceBefore ? `margin-top:${px(p.spaceBefore)}` : '',
        p.spaceAfter ? `margin-bottom:${px(p.spaceAfter)}` : '',
        // An empty paragraph keeps its line at the size of its first run.
        !first && p.runs[0]?.size ? `font-size:${px(p.runs[0].size)}` : '',
      ]
        .filter(Boolean)
        .join(';');
      const bullet = p.bullet && first ? `<span style="${escAttr(runStyle({ ...first, text: '' }, ctx))}">${escHtml(p.bullet)}&#8194;</span>` : '';
      const body = p.runs
        .map((r) => {
          if (r.br) return '<br>';
          if (!r.text) return '';
          const span = `<span style="${escAttr(runStyle(r, ctx))}">${escHtml(r.text)}</span>`;
          return r.link && /^(https?:|mailto:)/i.test(r.link) ? `<a href="${escAttr(r.link)}" style="color:inherit">${span}</a>` : span;
        })
        .join('');
      return `<p style="${style}">${bullet}${body || '&#8203;'}</p>`;
    })
    .join('');
}

function transform(el: LayoutBase): string {
  const t = [el.rotation ? `rotate(${Math.round(el.rotation * 100) / 100}deg)` : '', el.flipX ? 'scaleX(-1)' : '', el.flipY ? 'scaleY(-1)' : ''].filter(Boolean).join(' ');
  return t ? `transform:${t}` : '';
}

function boxStyle(el: LayoutBase, extra: string[] = []): string {
  return [`position:absolute`, `left:${px(el.x)}`, `top:${px(el.y)}`, `width:${px(el.w)}`, `height:${px(el.h)}`, transform(el), el.opacity !== undefined && el.opacity < 1 ? `opacity:${Math.round(el.opacity * 1000) / 1000}` : '', ...extra].filter(Boolean).join(';');
}

const strokeCss = (s: LayoutStroke | undefined): string => (s && colorOk(s.color) && s.width > 0 ? `border:${px(s.width)} ${s.dash ? 'dashed' : 'solid'} ${colorOk(s.color)}` : '');

const attrs = (el: LayoutBase, extra = ''): string => `data-od-import-id="${escAttr(el.id)}"${el.name ? ` data-od-name="${escAttr(el.name)}"` : ''}${extra}`;

/** An element shown from the reference picture (offsets are page coordinates). */
function flattenedHtml(el: LayoutBase, why: string, origin: { x: number; y: number }, page: { width: number; height: number }, ctx: LayoutRenderContext): string {
  if (!ctx.referencePng) {
    ctx.findings.push({ check: 'import-flattened', severity: 'warning', message: `Page ${ctx.pageNumber}: ${el.name ? `"${el.name}"` : `element ${el.id}`} (${why}) couldn't be rebuilt and there is no reference picture to show it from, so its box is a labelled placeholder.` });
    return `<div ${attrs(el, ' data-od-placeholder')} style="${boxStyle(el, ['outline:2px dashed #999', 'display:flex', 'align-items:center', 'justify-content:center', 'font:14px sans-serif', 'color:#666'])}">${escHtml(why)}</div>`;
  }
  ctx.findings.push({ check: 'import-flattened', severity: 'info', message: `Page ${ctx.pageNumber}: ${el.name ? `"${el.name}"` : `element ${el.id}`} (${why}) is shown as a picture cut from the reference, not rebuilt.` });
  const ax = origin.x + el.x;
  const ay = origin.y + el.y;
  return `<div ${attrs(el, ' data-od-flattened')} style="${boxStyle({ ...el, rotation: 0, flipX: false, flipY: false }, [`background-image:url('${ctx.referencePng}')`, `background-size:${px(page.width)} ${px(page.height)}`, `background-position:${px(-ax)} ${px(-ay)}`, 'background-repeat:no-repeat'])}"></div>`;
}

function elementHtml(el: LayoutElement, origin: { x: number; y: number }, page: { width: number; height: number }, ctx: LayoutRenderContext): string {
  switch (el.type) {
    case 'text': {
      const [pt, pr, pb, pl] = el.padding ?? [0, 0, 0, 0];
      const justify = el.valign === 'middle' ? 'center' : el.valign === 'bottom' ? 'flex-end' : 'flex-start';
      const extra = [
        'box-sizing:border-box',
        `padding:${px(pt)} ${px(pr)} ${px(pb)} ${px(pl)}`,
        'display:flex',
        'flex-direction:column',
        `justify-content:${justify}`,
        `white-space:${el.wrap === false ? 'pre' : 'pre-wrap'}`,
        'overflow:visible',
        colorOk(el.fill) ? `background:${colorOk(el.fill)}` : '',
        strokeCss(el.stroke),
        el.radius ? `border-radius:${px(el.radius)}` : '',
      ];
      return `<div ${attrs(el, ` data-od-id="import-${escAttr(el.id)}"`)} style="${boxStyle(el, extra)}"><div>${paragraphsHtml(el.paragraphs, ctx)}</div></div>`;
    }
    case 'box': {
      const extra = ['box-sizing:border-box', el.gradient ? `background:${el.gradient}` : colorOk(el.fill) ? `background:${colorOk(el.fill)}` : '', strokeCss(el.stroke), el.ellipse ? 'border-radius:50%' : el.radius ? `border-radius:${px(el.radius)}` : ''];
      return `<div ${attrs(el)} style="${boxStyle(el, extra)}"></div>`;
    }
    case 'svg':
      return `<svg ${attrs(el)}${el.accessible ? '' : ' aria-hidden="true"'} viewBox="0 0 ${Math.round(el.viewBox.w * 1000) / 1000} ${Math.round(el.viewBox.h * 1000) / 1000}" preserveAspectRatio="${escAttr(el.preserveAspectRatio ?? 'none')}" overflow="visible" style="${boxStyle(el)}">${el.markup}</svg>`;
    case 'picture': {
      const c = el.crop;
      if (c && (c.l || c.t || c.r || c.b)) {
        const vw = Math.max(0.01, 1 - c.l - c.r);
        const vh = Math.max(0.01, 1 - c.t - c.b);
        const img = [`position:absolute`, `left:${px((-c.l / vw) * el.w)}`, `top:${px((-c.t / vh) * el.h)}`, `width:${px(el.w / vw)}`, `height:${px(el.h / vh)}`, 'max-width:none'].join(';');
        return `<div ${attrs(el)} style="${boxStyle(el, ['overflow:hidden'])}"><img src="${escAttr(el.src)}" alt="${escAttr(el.alt ?? '')}" style="${img}"></div>`;
      }
      return `<img ${attrs(el)} src="${escAttr(el.src)}" alt="${escAttr(el.alt ?? '')}" style="${boxStyle(el, ['max-width:none', 'object-fit:fill'])}">`;
    }
    case 'table': {
      const border = el.border && colorOk(el.border.color) ? `${px(el.border.width)} solid ${colorOk(el.border.color)}` : '1px solid #cccccc';
      const cols = el.columns.map((w) => `<col style="width:${px(w)}">`).join('');
      const rows = el.rows
        .map((r) => `<tr style="height:${px(r.height)}">${r.cells.map((c) => `<td${c.span && c.span > 1 ? ` colspan="${c.span}"` : ''} style="border:${border};padding:4px 6px;vertical-align:top;${colorOk(c.fill) ? `background:${colorOk(c.fill)}` : ''}">${paragraphsHtml(c.paragraphs, ctx)}</td>`).join('')}</tr>`)
        .join('');
      return `<table ${attrs(el)} style="${boxStyle(el, ['border-collapse:collapse', 'table-layout:fixed'])}"><colgroup>${cols}</colgroup><tbody>${rows}</tbody></table>`;
    }
    case 'group': {
      const inner = { x: origin.x + el.x, y: origin.y + el.y };
      return `<div ${attrs(el, ' data-od-group')} style="${boxStyle(el, el.clip === 'ellipse' ? ['border-radius:50%', 'overflow:hidden'] : [])}">${el.children.map((c) => elementHtml(c, inner, page, ctx)).join('')}</div>`;
    }
    case 'flattened':
      return flattenedHtml(el, el.why, origin, page, ctx);
  }
}

/** The page's root element: a fixed-size box holding every element at its place. */
export function renderLayoutPage(page: LayoutPage, ctx: LayoutRenderContext): string {
  const bg = page.background;
  const background = bg?.gradient ? `background:${bg.gradient};` : `background:${colorOk(bg?.color) ?? '#ffffff'};`;
  const bgLayer = bg?.picture ? `<img data-od-import-background src="${escAttr(bg.picture)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill">\n` : '';
  const els = page.elements.map((el) => elementHtml(el, { x: 0, y: 0 }, page, ctx)).join('\n');
  const notes = page.notes?.trim() ? `\n<aside class="notes" hidden>${escHtml(page.notes.trim())}</aside>` : '';
  return `<div class="od-import-page" data-od-card data-od-import-page="${page.number}" style="position:relative;width:${px(page.width)};height:${px(page.height)};overflow:hidden;${background}">\n${bgLayer}${els}${notes}\n</div>`;
}

/** Element boxes in page coordinates, for the fidelity check (groups' children included). */
export function layoutBoxes(elements: LayoutElement[], origin = { x: 0, y: 0 }): Array<{ id: string; top: number; left: number; width: number; height: number }> {
  return elements.flatMap((el) => {
    const box = { id: el.name ? `${el.name} (${el.id})` : el.id, top: origin.y + el.y, left: origin.x + el.x, width: el.w, height: el.h };
    return el.type === 'group' ? [box, ...layoutBoxes(el.children, { x: origin.x + el.x, y: origin.y + el.y })] : [box];
  });
}

/** Every text run in a page, for summaries and tests. */
export function layoutText(elements: LayoutElement[]): string {
  const para = (ps: LayoutParagraph[]) => ps.map((p) => p.runs.map((r) => (r.br ? '\n' : r.text)).join('')).join('\n');
  return elements
    .map((el) => (el.type === 'text' ? para(el.paragraphs) : el.type === 'group' ? layoutText(el.children) : el.type === 'table' ? el.rows.map((r) => r.cells.map((c) => para(c.paragraphs)).join('\t')).join('\n') : ''))
    .filter(Boolean)
    .join('\n');
}
