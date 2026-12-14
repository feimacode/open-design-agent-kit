// Boards to and from services the agent reaches with its own connectors
// (openspec add-board-bridge): Miro (canvas SVG), Claude Whiteboards and
// FigJam. The kit never calls these services; it gives the agent the board in
// a shape close to the service's own, and reads back what the agent fetched.
import * as cheerio from 'cheerio';
import { routeArrow, wrapLines } from '../geometry';
import { elementFontPx, type Board } from '../schema';
import { esc } from '../render';
import { fillHex, inkHex, nearestFill, nearestInk, pageElements, plain, sizeName, sourceIdOf, tableText, type ExportResult, type ImportResult, type ImportedElement, type NotCarried } from './common';

/** A plain element list: what a Claude Whiteboard or FigJam write is made from, with hex colours and absolute boxes. */
export interface NeutralElement {
  id: string;
  /** note | shape | text | frame | connector | image | link */
  type: string;
  kind?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  text?: string;
  fill?: string;
  color?: string;
  fontSize?: number;
  parent?: string;
  from?: string | [number, number];
  to?: string | [number, number];
  dashed?: boolean;
  url?: string;
  /** The element's id in the service it came from, for updates in place. */
  sourceId?: string;
}

/** The board as a neutral element list (one page), for the agent to write with the target's own tool. */
export function boardToNeutral(board: Board, service: string, page?: string): { elements: NeutralElement[]; notCarried: NotCarried[] } {
  const { els, votes } = pageElements(board, page);
  const notCarried: NotCarried[] = [];
  const out: NeutralElement[] = [];
  for (const e of els) {
    const box = { x: e.x ?? 0, y: e.y ?? 0, width: e.w ?? 160, height: e.h ?? 100 };
    const src = sourceIdOf(e, service);
    const common = { id: e.id, ...(src ? { sourceId: src } : {}), ...(typeof e.section === 'string' ? { parent: e.section } : {}) };
    const v = votes.get(e.id);
    const words = plain(e.text);
    switch (e.type) {
      case 'section':
        out.push({ ...common, type: 'frame', ...box, text: words, fill: fillHex(e.color) });
        break;
      case 'note':
        out.push({ ...common, type: 'note', ...box, text: v ? `${words} (${v} vote${v === 1 ? '' : 's'})` : words, fill: fillHex(e.color ?? 'yellow') });
        break;
      case 'shape':
        out.push({ ...common, type: 'shape', kind: String(e.kind ?? 'rounded'), ...box, text: words, fill: fillHex(e.color) });
        break;
      case 'text':
        out.push({ ...common, type: 'text', ...box, text: words, color: inkHex(e.color), fontSize: elementFontPx(e) });
        break;
      case 'table':
        out.push({ ...common, type: 'shape', kind: 'rect', ...box, text: tableText(e.rows) });
        notCarried.push({ id: e.id, reason: 'table became text in a box' });
        break;
      case 'image':
        if (typeof e.src === 'string' && e.src.startsWith('data:image/')) out.push({ ...common, type: 'image', ...box, url: e.src, text: plain(e.alt) });
        else notCarried.push({ id: e.id, reason: 'image is a file in the board folder; upload it with the service’s own tool' });
        break;
      case 'link':
        out.push({ ...common, type: 'link', ...box, text: plain(e.title) || String(e.design ?? e.href ?? ''), url: typeof e.href === 'string' ? e.href : undefined });
        break;
      case 'sketch':
      case 'embed':
      case 'drawing':
        out.push({ ...common, type: 'shape', kind: 'rect', ...box, text: plain(e.title) || e.type });
        notCarried.push({ id: e.id, reason: `${e.type} became a labelled box` });
        break;
      case 'arrow': {
        if (!routeArrow(board, e)) {
          notCarried.push({ id: e.id, reason: 'arrow with a missing end' });
          break;
        }
        out.push({ ...common, type: 'connector', from: e.from as string, to: e.to as string, text: plain(e.label) || undefined, dashed: e.dash === true, color: inkHex(e.color) });
        break;
      }
    }
  }
  return { elements: out, notCarried };
}

/**
 * Canvas SVG for Miro's canvas tools: one <g> per element with data-feima-id,
 * and data-miro-id on elements that came from Miro, so an update goes to the
 * same widgets. Sections are frames (<g data-frame>), notes sticky notes.
 */
export function boardToMiroSvg(board: Board, page?: string): ExportResult {
  const { elements, notCarried } = boardToNeutral(board, 'miro', page);
  const xs = elements.filter((e) => e.x !== undefined);
  const minX = Math.min(0, ...xs.map((e) => e.x!)) - 40;
  const minY = Math.min(0, ...xs.map((e) => e.y!)) - 40;
  const maxX = Math.max(400, ...xs.map((e) => e.x! + (e.width ?? 0))) + 40;
  const maxY = Math.max(300, ...xs.map((e) => e.y! + (e.height ?? 0))) + 40;
  const byId = new Map(elements.map((e) => [e.id, e]));
  const parts: string[] = [];
  const ids = (e: NeutralElement) => `data-feima-id="${esc(e.id)}"${e.sourceId ? ` data-miro-id="${esc(e.sourceId)}"` : ''}`;
  const words = (e: NeutralElement, anchor: 'start' | 'middle') => {
    if (!e.text) return '';
    const font = e.fontSize ?? 16;
    const lines = wrapLines(e.text, font, Math.max(20, (e.width ?? 160) - 16));
    const x = anchor === 'middle' ? e.x! + (e.width ?? 0) / 2 : e.x! + 10;
    const top = anchor === 'middle' ? e.y! + (e.height ?? 0) / 2 - ((lines.length - 1) * font * 1.3) / 2 + font * 0.35 : e.y! + 10 + font;
    return `<text x="${x}" y="${top}" font-size="${font}" font-family="sans-serif" text-anchor="${anchor}" fill="${e.color ?? '#1f1f1f'}">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? font * 1.3 : 0}">${esc(l)}</tspan>`).join('')}</text>`;
  };
  for (const e of elements) {
    const { x = 0, y = 0, width: w = 0, height: h = 0 } = e;
    switch (e.type) {
      case 'frame':
        parts.push(`<g data-frame="true" ${ids(e)} data-title="${esc(e.text ?? '')}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${e.fill ?? '#ffffff'}" stroke="#bbbbbb"/><text x="${x + 8}" y="${y - 8}" font-size="14" font-family="sans-serif">${esc(e.text ?? '')}</text></g>`);
        break;
      case 'note':
        parts.push(`<g data-sticky="true" ${ids(e)}><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${e.fill}"/>${words(e, 'start')}</g>`);
        break;
      case 'shape': {
        const fill = e.fill ?? '#ffffff';
        const s = `fill="${fill}" stroke="#1f1f1f" stroke-width="1.5"`;
        const geo =
          e.kind === 'ellipse'
            ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${s}/>`
            : e.kind === 'diamond'
              ? `<polygon points="${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}" ${s}/>`
              : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${e.kind === 'rect' ? 0 : e.kind === 'pill' ? h / 2 : 10}" ${s}/>`;
        parts.push(`<g data-shape="${esc(e.kind ?? 'rect')}" ${ids(e)}>${geo}${words(e, 'middle')}</g>`);
        break;
      }
      case 'text':
        parts.push(`<g ${ids(e)}>${words(e, 'start')}</g>`);
        break;
      case 'image':
        parts.push(`<g ${ids(e)}><image x="${x}" y="${y}" width="${w}" height="${h}" href="${esc(e.url ?? '')}"/></g>`);
        break;
      case 'link':
        parts.push(`<g ${ids(e)}${e.url ? ` data-url="${esc(e.url)}"` : ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#ffffff" stroke="#bbbbbb"/>${words({ ...e, x: x + 4 }, 'start')}</g>`);
        break;
      case 'connector': {
        const a = typeof e.from === 'string' ? byId.get(e.from) : undefined;
        const b = typeof e.to === 'string' ? byId.get(e.to) : undefined;
        if (!a || !b) break;
        const c = (n: NeutralElement) => [n.x! + (n.width ?? 0) / 2, n.y! + (n.height ?? 0) / 2];
        const [x1, y1] = c(a);
        const [x2, y2] = c(b);
        parts.push(`<g data-connector="true" ${ids(e)} data-start="${esc(e.from as string)}" data-end="${esc(e.to as string)}"${e.text ? ` data-label="${esc(e.text)}"` : ''}><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${e.color ?? '#1f1f1f'}" stroke-width="2"${e.dashed ? ' stroke-dasharray="6 5"' : ''} marker-end="url(#arrow)"/></g>`);
        break;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>${parts.join('')}</svg>`;
  return { content: svg, mime: 'image/svg+xml', extension: 'svg', notCarried: [...notCarried, { reason: "Miro's canvas tools read this SVG; check Miro's own canvas guidance (canvas_get_canvas_composer_skill) for anything it renames" }] };
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? Math.round(n) : undefined;
};

/** Reads canvas SVG (Miro's canvas_read_as_svg, or any SVG of boxes, words and lines) into board elements. */
export function svgToBoard(svgText: string, service = 'miro'): ImportResult {
  const $ = cheerio.load(svgText, { xml: true });
  const out: ImportedElement[] = [];
  const notCarried: NotCarried[] = [];
  let n = 0;
  const idOf = (el: cheerio.Cheerio<never>) => String(el.attr('data-miro-id') ?? el.attr('data-feima-id') ?? el.attr('id') ?? `svg${++n}`);
  const textOf = (el: cheerio.Cheerio<never>) => {
    const t = el.find('text');
    if (!t.length) return String(el.attr('data-label') ?? '');
    return t
      .toArray()
      .map((node) => {
        const spans = $(node).find('tspan');
        return spans.length ? spans.toArray().map((s) => $(s).text()).join('\n') : $(node).text();
      })
      .join('\n')
      .trim();
  };
  const boxOf = (el: cheerio.Cheerio<never>) => {
    const r = el.is('rect,image') ? el : el.find('rect,image').first();
    if (r.length) return { x: num(r.attr('x')) ?? 0, y: num(r.attr('y')) ?? 0, w: num(r.attr('width')) ?? 160, h: num(r.attr('height')) ?? 100 };
    const e = el.is('ellipse,circle') ? el : el.find('ellipse,circle').first();
    if (e.length) {
      const rx = num(e.attr('rx') ?? e.attr('r')) ?? 50;
      const ry = num(e.attr('ry') ?? e.attr('r')) ?? 50;
      return { x: (num(e.attr('cx')) ?? 0) - rx, y: (num(e.attr('cy')) ?? 0) - ry, w: rx * 2, h: ry * 2 };
    }
    const p = el.is('polygon') ? el : el.find('polygon').first();
    if (p.length) {
      const pts = String(p.attr('points') ?? '')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      const xs = pts.filter((_, i) => i % 2 === 0);
      const ys = pts.filter((_, i) => i % 2 === 1);
      return { x: Math.round(Math.min(...xs)), y: Math.round(Math.min(...ys)), w: Math.round(Math.max(...xs) - Math.min(...xs)), h: Math.round(Math.max(...ys) - Math.min(...ys)) };
    }
    const t = el.is('text') ? el : el.find('text').first();
    return { x: num(t.attr('x')) ?? 0, y: (num(t.attr('y')) ?? 16) - 16, w: undefined, h: undefined };
  };
  const frames: Array<{ ref: string; x: number; y: number; w: number; h: number }> = [];
  const top = $('svg').children('g, rect, ellipse, polygon, text, line, path, image').toArray();
  for (const node of top) {
    const el = $(node) as cheerio.Cheerio<never>;
    const ref = idOf(el);
    const text = textOf(el);
    const box = boxOf(el);
    const fill = String(el.find('rect,ellipse,polygon').first().attr('fill') ?? el.attr('fill') ?? '');
    if (el.attr('data-frame') !== undefined || el.attr('data-type') === 'frame') {
      const f = { ref, x: box.x, y: box.y, w: box.w ?? 640, h: box.h ?? 400 };
      frames.push(f);
      out.push({ ref, element: { type: 'section', text: String(el.attr('data-title') ?? text ?? 'Frame'), x: f.x, y: f.y, w: f.w, h: f.h, ...(nearestFill(fill) && fill !== '#ffffff' ? { color: nearestFill(fill) } : {}) } });
      continue;
    }
    if (el.attr('data-connector') !== undefined || el.is('line') || (el.is('g') && el.children('line,path').length && !el.find('rect,ellipse,polygon').length && !el.find('text').length)) {
      const from = el.attr('data-start');
      const to = el.attr('data-end');
      if (from && to) out.push({ ref, element: { type: 'arrow', from, to, ...(el.attr('data-label') ? { label: el.attr('data-label') } : {}), ...(el.find('[stroke-dasharray]').length ? { dash: true } : {}) } });
      else notCarried.push({ id: ref, reason: 'a line not joined to anything' });
      continue;
    }
    const inFrame = frames.find((f) => box.x >= f.x && box.y >= f.y && box.x + (box.w ?? 0) <= f.x + f.w && box.y + (box.h ?? 0) <= f.y + f.h)?.ref;
    if (el.attr('data-sticky') !== undefined || el.attr('data-type') === 'sticky_note') {
      out.push({ ref, in: inFrame, element: { type: 'note', text, color: nearestFill(fill) ?? 'yellow', x: box.x, y: box.y, w: box.w, h: box.h } });
    } else if (el.find('image').length || el.is('image')) {
      const href = String((el.is('image') ? el : el.find('image').first()).attr('href') ?? '');
      if (href.startsWith('data:image/')) out.push({ ref, in: inFrame, element: { type: 'image', src: href, alt: text, x: box.x, y: box.y, w: box.w, h: box.h } });
      else notCarried.push({ id: ref, reason: 'image hosted by the service; download it to keep it' });
    } else if (el.find('rect,ellipse,polygon').length || el.is('rect,ellipse,polygon')) {
      const kind = el.find('ellipse,circle').length || el.is('ellipse') ? 'ellipse' : el.find('polygon').length || el.is('polygon') ? 'diamond' : String(el.attr('data-shape') ?? 'rounded');
      out.push({ ref, in: inFrame, element: { type: 'shape', kind: ['rect', 'rounded', 'pill', 'ellipse', 'diamond', 'hexagon'].includes(kind) ? kind : 'rounded', text, ...(nearestFill(fill) && fill !== '#ffffff' && fill !== 'none' ? { color: nearestFill(fill) } : {}), x: box.x, y: box.y, w: box.w, h: box.h } });
    } else if (text) {
      const size = num(el.find('text').first().attr('font-size') ?? el.attr('font-size'));
      const ink = nearestInk(String(el.find('text').first().attr('fill') ?? ''));
      out.push({ ref, in: inFrame, element: { type: 'text', text, size: sizeName(size), ...(ink ? { color: ink } : {}), x: box.x, y: box.y } });
    } else notCarried.push({ id: ref, reason: `${node.tagName} without words or a box` });
  }
  // A kanban (frames of notes in a row) is just sections of notes; say so.
  if (frames.length > 1 && out.filter((o) => o.element.type === 'note' && o.in).length > 0) notCarried.push({ reason: 'columns and frames became sections of notes' });
  void service;
  return { elements: out, notCarried };
}

/**
 * Reads a plain element list (what the agent read from a Claude Whiteboard or
 * FigJam with its own tools, or any JSON list of boxes and lines) into board
 * elements. Field names are matched loosely: type/kind/shape, x/y,
 * width/w, height/h, text/label/content/title, from/to/start/end, parent/frame.
 */
export function neutralToBoard(raw: unknown): ImportResult {
  const data = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : raw;
  const list = Array.isArray(data) ? data : ((data as { elements?: unknown; nodes?: unknown; children?: unknown })?.elements ?? (data as { nodes?: unknown })?.nodes ?? (data as { children?: unknown })?.children);
  if (!Array.isArray(list)) throw new Error('Pass the elements as a list (or { elements: [...] }).');
  const out: ImportedElement[] = [];
  const notCarried: NotCarried[] = [];
  const s = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined);
  const items = (list as Record<string, unknown>[]).filter((x) => x && typeof x === 'object');
  const refOf = (x: Record<string, unknown>, i: number) => s(x.id) ?? s(x.key) ?? `el${i + 1}`;
  const known = new Set(items.map(refOf));
  items.forEach((x, i) => {
    const ref = refOf(x, i);
    const type = String(x.type ?? x.kind ?? x.shape ?? '').toLowerCase();
    const text = s(x.text) ?? s(x.label) ?? s(x.content) ?? s(x.title) ?? s(x.name) ?? s((x.characters as unknown) ?? '') ?? '';
    const box = { x: num(x.x), y: num(x.y), w: num(x.width ?? x.w), h: num(x.height ?? x.h) };
    const fill = s(x.fill) ?? s(x.backgroundColor) ?? s(x.background) ?? s((x.style as { fillColor?: string } | undefined)?.fillColor) ?? s(x.color);
    const parent = s(x.parent) ?? s(x.parentId) ?? s(x.frame) ?? s(x.frameId);
    const inParent = parent && known.has(parent) ? parent : undefined;
    const end = (v: unknown) => {
      const id = s(v) ?? s((v as { id?: unknown; item?: unknown; elementId?: unknown } | undefined)?.id) ?? s((v as { item?: unknown } | undefined)?.item) ?? s((v as { elementId?: unknown } | undefined)?.elementId);
      if (id && known.has(id)) return id;
      const p = v as { x?: unknown; y?: unknown } | undefined;
      return num(p?.x) !== undefined && num(p?.y) !== undefined ? [num(p!.x)!, num(p!.y)!] : undefined;
    };
    if (/connector|arrow|edge|line|link_line/.test(type) || ((x.from !== undefined || x.start !== undefined) && (x.to !== undefined || x.end !== undefined))) {
      const from = end(x.from ?? x.start ?? x.source ?? x.startItem);
      const to = end(x.to ?? x.end ?? x.target ?? x.endItem);
      if (!from || !to) return void notCarried.push({ id: ref, reason: 'a connector with an end that is not on the board' });
      out.push({ ref, element: { type: 'arrow', from, to, ...(text ? { label: text } : {}), ...(x.dashed || x.dash ? { dash: true } : {}) } });
      return;
    }
    if (/frame|section|group|column/.test(type)) {
      out.push({ ref, in: inParent, element: { type: 'section', text: text || 'Section', ...box, ...(nearestFill(fill) && fill !== '#ffffff' ? { color: nearestFill(fill) } : {}) } });
      return;
    }
    if (/sticky|note/.test(type)) {
      out.push({ ref, in: inParent, element: { type: 'note', text, color: nearestFill(fill) ?? 'yellow', ...box } });
      return;
    }
    if (/^text|heading|title/.test(type)) {
      out.push({ ref, in: inParent, element: { type: 'text', text, size: sizeName(num(x.fontSize ?? x.size)), ...box } });
      return;
    }
    if (/image|photo|picture/.test(type)) {
      const src = s(x.src) ?? s(x.url) ?? s(x.href);
      if (src && src.startsWith('data:image/')) out.push({ ref, in: inParent, element: { type: 'image', src, alt: text, ...box } });
      else notCarried.push({ id: ref, reason: 'image hosted by the service; download it to keep it' });
      return;
    }
    if (/embed|card|link|url|bookmark/.test(type)) {
      out.push({ ref, in: inParent, element: { type: 'link', href: s(x.url) ?? s(x.href) ?? '', title: text || s(x.url) || 'Link', ...box } });
      return;
    }
    if (/table/.test(type) && Array.isArray(x.rows)) {
      out.push({ ref, in: inParent, element: { type: 'table', rows: x.rows, ...box } });
      return;
    }
    const kindWord = String(x.shape ?? x.kind ?? x.geometry ?? type);
    const kind = /ellipse|circle|oval/.test(kindWord) ? 'ellipse' : /diamond|rhombus/.test(kindWord) ? 'diamond' : /pill|stadium/.test(kindWord) ? 'pill' : /hex/.test(kindWord) ? 'hexagon' : /cyl|database/.test(kindWord) ? 'database' : 'rounded';
    if (!type || /shape|rect|square|ellipse|circle|diamond|box|node|process|decision/.test(type) || text) {
      out.push({ ref, in: inParent, element: { type: 'shape', kind, text, ...box, ...(nearestFill(fill) && fill !== '#ffffff' ? { color: nearestFill(fill) } : {}) } });
      return;
    }
    notCarried.push({ id: ref, reason: `${type} elements aren't carried over` });
  });
  // Positions missing everywhere: let the server lay them out.
  const placed = out.filter((o) => o.element.type !== 'arrow' && typeof o.element.x === 'number').length;
  return { elements: out, notCarried, ...(placed === 0 && out.length ? { layout: { kind: 'flow' as const, direction: 'right' as const } } : {}) };
}

