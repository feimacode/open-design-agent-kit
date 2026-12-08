// The static render of a board (openspec add-board-format): index.html is
// generated from board.json after every op batch, so the preview, checks,
// exports, publishing and the library work on boards with no special path.
// The canvas (add-board-canvas) draws the same fragments and adds editing.
import { LINE_HEIGHT, PAD, SECTION_TITLE, pageBounds, routeArrow, type Point } from './geometry';
import { safeImageSrc, sanitizeSketch, sanitizeSvg, svgDataUri } from './sanitize';
import { elementFontPx, fillColour, inkColour, type Board, type BoardElementBase } from './schema';

export function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The board's inline marks: **bold**, *italic*, `code`, [label](https://…) and "- " / "1. " lists. */
export function renderMarks(text: string): string {
  const inline = (line: string) =>
    esc(line)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label: string, url: string) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  const out: string[] = [];
  let list: 'ul' | 'ol' | undefined;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const ul = /^\s*[-•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const kind = ul ? 'ul' : ol ? 'ol' : undefined;
    if (kind !== list) {
      if (list) out.push(`</${list}>`);
      if (kind) out.push(`<${kind}>`);
      list = kind;
    }
    if (kind) out.push(`<li>${inline((ul ?? ol)![1])}</li>`);
    else out.push(line.trim() ? `<p>${inline(line)}</p>` : '<p class="od-gap"></p>');
  }
  if (list) out.push(`</${list}>`);
  return out.join('');
}

function shapeSvg(kind: string, w: number, h: number, fill: string, stroke: string, hollow: boolean): string {
  const f = hollow ? 'none' : fill;
  const s = `stroke="${stroke}" stroke-width="1.5" fill="${f}"`;
  const p = 1;
  switch (kind) {
    case 'ellipse':
      return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - p}" ry="${h / 2 - p}" ${s}/>`;
    case 'diamond':
      return `<polygon points="${w / 2},${p} ${w - p},${h / 2} ${w / 2},${h - p} ${p},${h / 2}" ${s}/>`;
    case 'hexagon': {
      const i = Math.min(w * 0.2, h / 2);
      return `<polygon points="${i},${p} ${w - i},${p} ${w - p},${h / 2} ${w - i},${h - p} ${i},${h - p} ${p},${h / 2}" ${s}/>`;
    }
    case 'parallelogram': {
      const i = Math.min(w * 0.18, 40);
      return `<polygon points="${i},${p} ${w - p},${p} ${w - i},${h - p} ${p},${h - p}" ${s}/>`;
    }
    case 'database': {
      const ry = Math.min(14, h * 0.15);
      return `<path d="M${p},${ry} A${w / 2 - p},${ry} 0 0 1 ${w - p},${ry} V${h - ry} A${w / 2 - p},${ry} 0 0 1 ${p},${h - ry} Z" ${s}/><path d="M${p},${ry} A${w / 2 - p},${ry} 0 0 0 ${w - p},${ry}" stroke="${stroke}" stroke-width="1.5" fill="none"/>`;
    }
    case 'document': {
      const wave = Math.min(12, h * 0.12);
      return `<path d="M${p},${p} H${w - p} V${h - wave} Q${w * 0.75},${h - wave * 2.2} ${w / 2},${h - wave} T${p},${h - wave} Z" ${s}/>`;
    }
    case 'cloud':
      return `<path d="M${w * 0.25},${h * 0.8} C${w * 0.02},${h * 0.8} ${w * 0.02},${h * 0.45} ${w * 0.2},${h * 0.42} C${w * 0.18},${h * 0.12} ${w * 0.5},${h * 0.05} ${w * 0.58},${h * 0.25} C${w * 0.7},${h * 0.08} ${w * 0.95},${h * 0.2} ${w * 0.88},${h * 0.45} C${w},${h * 0.5} ${w},${h * 0.82} ${w * 0.78},${h * 0.8} Z" ${s}/>`;
    case 'person':
      return `<circle cx="${w / 2}" cy="${h * 0.25}" r="${Math.min(w, h) * 0.18}" ${s}/><path d="M${w * 0.18},${h - p} Q${w * 0.18},${h * 0.5} ${w / 2},${h * 0.5} Q${w * 0.82},${h * 0.5} ${w * 0.82},${h - p} Z" ${s}/>`;
    default: {
      const r = kind === 'pill' ? h / 2 : kind === 'rect' ? 2 : 10;
      return `<rect x="${p}" y="${p}" width="${w - p * 2}" height="${h - p * 2}" rx="${r}" ${s}/>`;
    }
  }
}

export interface RenderContext {
  /** Votes per element id. */
  votes?: Map<string, number>;
}

function box(el: BoardElementBase, extra = ''): string {
  return `left:${el.x ?? 0}px;top:${el.y ?? 0}px;width:${el.w ?? 0}px;height:${el.h ?? 0}px;${extra}`;
}

function attrs(el: BoardElementBase): string {
  return `data-od-id="${esc(el.id)}" data-od-el="${esc(el.id)}" data-type="${esc(el.type)}"`;
}

function voteBadge(el: BoardElementBase, ctx: RenderContext): string {
  const n = ctx.votes?.get(el.id) ?? 0;
  return n ? `<span class="od-votes" title="${n} vote${n === 1 ? '' : 's'}">${n}</span>` : '';
}

/** One element as positioned HTML (not arrows or votes). */
export function renderElement(el: BoardElementBase, ctx: RenderContext = {}): string {
  const font = elementFontPx(el);
  const align = el.textAlign === 'left' || el.textAlign === 'right' ? el.textAlign : undefined;
  switch (el.type) {
    case 'section': {
      const fill = el.color ? fillColour(el.color, '#f6f6f4') : '#f6f6f4';
      return `<div class="od-el od-section" ${attrs(el)} style="${box(el, `background:${fill};`)}"><div class="od-section-title">${esc(el.text ?? '')}</div>${voteBadge(el, ctx)}</div>`;
    }
    case 'text': {
      const ink = inkColour(el.color);
      const wrap = typeof el.wrap === 'number' || typeof el.w === 'number' ? '' : 'white-space:nowrap;';
      return `<div class="od-el od-text" ${attrs(el)} style="${box(el, `height:auto;min-height:${el.h ?? 0}px;font-size:${font}px;color:${ink};${wrap}${align ? `text-align:${align};` : ''}${font >= 28 ? 'font-weight:650;letter-spacing:-0.01em;' : ''}`)}">${renderMarks(String(el.text ?? ''))}${voteBadge(el, ctx)}</div>`;
    }
    case 'note':
    case 'shape': {
      const kind = el.type === 'note' ? 'rounded' : String(el.kind ?? 'rounded');
      const fill = fillColour(el.color, el.type === 'note' ? '#fff3a8' : '#cdeccf');
      const stroke = el.stroke ? inkColour(el.stroke) : el.type === 'note' ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.35)';
      const w = el.w ?? 0;
      const h = el.h ?? 0;
      const svg = `<svg class="od-shape-bg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${shapeSvg(kind, w, h, fill, stroke, el.hollow === true)}</svg>`;
      const inset = ['ellipse', 'cloud'].includes(kind) ? '14%' : kind === 'diamond' ? '22%' : ['hexagon', 'parallelogram'].includes(kind) ? '10%' : `${PAD}px`;
      return `<div class="od-el od-${el.type}${el.type === 'note' ? ' od-sticky' : ''}" ${attrs(el)} style="${box(el)}">${svg}<div class="od-words" style="inset:${inset};font-size:${font}px;color:${inkColour(el.ink ?? 'ink')};${align ? `text-align:${align};` : ''}">${renderMarks(String(el.text ?? ''))}</div>${voteBadge(el, ctx)}</div>`;
    }
    case 'table': {
      const rows = Array.isArray(el.rows) ? (el.rows as unknown[][]) : [];
      const fills = (el.fills && typeof el.fills === 'object' ? el.fills : {}) as Record<string, Record<string, string>>;
      const body = rows
        .map((r, ri) => `<tr>${r.map((c, ci) => {
          const f = fills[String(ri)]?.[String(ci)];
          const tag = ri === 0 ? 'th' : 'td';
          return `<${tag}${f ? ` style="background:${fillColour(f, '#fff')}"` : ''}>${esc(c)}</${tag}>`;
        }).join('')}</tr>`)
        .join('');
      return `<div class="od-el od-table" ${attrs(el)} style="${box(el, `height:auto;font-size:${font}px;`)}"><table>${body}</table>${voteBadge(el, ctx)}</div>`;
    }
    case 'image': {
      const src = safeImageSrc(el.src);
      return `<div class="od-el od-image" ${attrs(el)} style="${box(el)}">${src ? `<img src="${esc(src)}" alt="${esc(el.alt ?? '')}">` : '<div class="od-missing">Image not shown</div>'}${voteBadge(el, ctx)}</div>`;
    }
    case 'drawing': {
      const svg = typeof el.svg === 'string' ? sanitizeSvg(el.svg) : undefined;
      return `<div class="od-el od-drawing" ${attrs(el)} style="${box(el)}">${svg ? `<img src="${esc(svgDataUri(svg))}" alt="${esc(el.title ?? 'Drawing')}">` : '<div class="od-missing">Drawing not shown</div>'}${voteBadge(el, ctx)}</div>`;
    }
    case 'sketch': {
      const style = ['draft', 'marker', 'blueprint', 'comic'].includes(String(el.style)) ? String(el.style) : 'pen';
      return `<div class="od-el od-sketch od-sketch-${style}" ${attrs(el)} style="${box(el)}">${el.title ? `<div class="od-sketch-title">${esc(el.title)}</div>` : ''}<div class="od-sketch-screen">${sanitizeSketch(String(el.html ?? ''))}</div>${voteBadge(el, ctx)}</div>`;
    }
    case 'embed': {
      const doc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:"><style>body{margin:0;font:14px system-ui,sans-serif}</style>${String(el.html ?? '')}`;
      return `<div class="od-el od-embed" ${attrs(el)} style="${box(el)}"><div class="od-embed-title">${esc(el.title ?? 'Embed')}</div><iframe sandbox="allow-scripts" referrerpolicy="no-referrer" srcdoc="${esc(doc)}" title="${esc(el.title ?? 'Embed')}"></iframe>${voteBadge(el, ctx)}</div>`;
    }
    case 'link': {
      const thumb = safeImageSrc(el.thumbnail);
      const href = typeof el.href === 'string' && /^https?:\/\//.test(el.href) ? el.href : undefined;
      // A web link shows its site (openspec polish-board-canvas); no empty picture box.
      let host: string | undefined;
      try {
        host = href ? new URL(href).hostname.replace(/^www\./, '') : undefined;
      } catch {
        host = undefined;
      }
      const title = typeof el.title === 'string' && el.title.trim() ? el.title : (host ?? 'Design');
      const sub = typeof el.kind === 'string' ? el.kind : host ?? (el.design || el.entry ? 'design' : 'link');
      const inner = `${thumb ? `<img class="od-link-thumb" src="${esc(thumb)}" alt="">` : ''}<span class="od-link-text"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>`;
      const open = href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<span${el.entry ? ` data-od-design="${esc(el.entry)}"` : ''}>${inner}</span>`;
      return `<div class="od-el od-link" ${attrs(el)} style="${box(el, el.thumbnail ? '' : '')}">${open}${voteBadge(el, ctx)}</div>`;
    }
    default:
      return '';
  }
}

function headPath(p: Point, from: Point, colour: string, kind: string): string {
  if (kind === 'none') return '';
  const dx = p.x - from.x;
  const dy = p.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  if (kind === 'circle') return `<circle cx="${p.x - ux * 4}" cy="${p.y - uy * 4}" r="4" fill="${colour}"/>`;
  const s = 10;
  const a = { x: p.x - ux * s - uy * s * 0.55, y: p.y - uy * s + ux * s * 0.55 };
  const b = { x: p.x - ux * s + uy * s * 0.55, y: p.y - uy * s - ux * s * 0.55 };
  return `<path d="M${a.x.toFixed(1)},${a.y.toFixed(1)} L${p.x},${p.y} L${b.x.toFixed(1)},${b.y.toFixed(1)} Z" fill="${colour}"/>`;
}

/** The arrows of one page as an SVG layer, with labels as HTML so they read and wrap. */
export function renderArrows(board: Board, page: string, origin: { x: number; y: number }, size: { w: number; h: number }): string {
  const paths: string[] = [];
  const labels: string[] = [];
  for (const a of board.elements) {
    if (a.type !== 'arrow' || a.page !== page) continue;
    const route = routeArrow(board, a);
    if (!route) continue;
    const colour = inkColour(a.color);
    const pts = route.points.map((pt) => `${(pt.x - origin.x).toFixed(1)},${(pt.y - origin.y).toFixed(1)}`).join(' L');
    const heads = Array.isArray(a.heads) ? (a.heads as string[]) : a.head === 'both' ? ['arrow', 'arrow'] : a.head === 'none' ? ['none', 'none'] : ['none', 'arrow'];
    const shift = (pt: Point) => ({ x: pt.x - origin.x, y: pt.y - origin.y });
    const n = route.points.length;
    paths.push(
      `<g data-od-id="${esc(a.id)}" data-od-el="${esc(a.id)}" data-type="arrow"><path d="M${pts}" fill="none" stroke="${colour}" stroke-width="1.75"${a.dash ? ' stroke-dasharray="6 5"' : ''} stroke-linejoin="round"/><path class="od-hit" d="M${pts}" fill="none" stroke="transparent" stroke-width="12"/>${headPath(shift(route.points[n - 1]), shift(route.points[n - 2]), colour, heads[1] ?? 'arrow')}${headPath(shift(route.points[0]), shift(route.points[1]), colour, heads[0] ?? 'none')}</g>`,
    );
    if (typeof a.label === 'string' && a.label.trim() && route.label) {
      labels.push(`<div class="od-arrow-label" data-od-label-for="${esc(a.id)}" style="left:${route.label.x}px;top:${route.label.y}px">${esc(a.label)}</div>`);
    }
  }
  return `<svg class="od-arrows" width="${size.w}" height="${size.h}" style="left:${origin.x}px;top:${origin.y}px" viewBox="0 0 ${size.w} ${size.h}" aria-hidden="true">${paths.join('')}</svg>${labels.join('')}`;
}

export function voteCounts(board: Board): Map<string, number> {
  const out = new Map<string, number>();
  for (const v of board.elements) if (v.type === 'vote' && typeof v.on === 'string') out.set(v.on, (out.get(v.on) ?? 0) + 1);
  return out;
}

/** A page's content: its elements back to front, then its arrows on top, inside a box sized to its bounds. */
export function renderPage(board: Board, page: string, ctx: RenderContext = {}): { html: string; bounds: { x: number; y: number; w: number; h: number } } {
  const b = pageBounds(board, page);
  const margin = 48;
  const bounds = { x: b.x - margin, y: b.y - margin, w: b.w + margin * 2, h: b.h + margin * 2 };
  const votes = ctx.votes ?? voteCounts(board);
  const els = board.elements.filter((e) => e.page === page && e.type !== 'arrow' && e.type !== 'vote').map((e) => renderElement(e, { votes })).join('');
  const arrows = renderArrows(board, page, { x: bounds.x, y: bounds.y }, { w: bounds.w, h: bounds.h });
  return { html: `<div class="od-plane" style="transform:translate(${-bounds.x}px,${-bounds.y}px)">${els}${arrows}</div>`, bounds };
}

export const BOARD_CSS = `
:root{color-scheme:light}
*{box-sizing:border-box}
html,body{margin:0;background:#fbfbf9;font:15px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f1f1f}
.od-board-head{padding:20px 28px 8px}
.od-board-head h1{margin:0;font-size:22px;font-weight:650}
.od-board-head p{margin:4px 0 0;color:#555;max-width:72ch}
.od-board-page{position:relative;margin:0 28px 28px;background:#fff;border:1px solid #e8e8e4;border-radius:12px;overflow:hidden;background-image:radial-gradient(#e6e6e1 1px,transparent 1px);background-size:24px 24px}
.od-board-page-name{margin:16px 28px 6px;font-size:13px;color:#666;font-weight:600;text-transform:uppercase;letter-spacing:.06em}
.od-scale{transform-origin:0 0;position:absolute;left:0;top:0}
.od-plane{position:absolute;left:0;top:0}
.od-el{position:absolute}
.od-el p{margin:0}
.od-el p.od-gap{height:.6em}
.od-el ul,.od-el ol{margin:0;padding-left:1.2em}
.od-el code{font:0.9em ui-monospace,Menlo,monospace;background:rgba(0,0,0,.06);padding:0 3px;border-radius:3px}
.od-section{border:1.5px solid rgba(0,0,0,.12);border-radius:14px}
.od-section-title{position:absolute;left:16px;top:10px;right:16px;font-weight:650;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.od-shape-bg{position:absolute;left:0;top:0;overflow:visible}
.od-sticky .od-shape-bg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.12))}
.od-words{position:absolute;display:flex;flex-direction:column;justify-content:center;text-align:center;line-height:${LINE_HEIGHT};overflow:hidden;overflow-wrap:anywhere}
.od-note .od-words{justify-content:flex-start;text-align:left}
.od-text{line-height:${LINE_HEIGHT};overflow-wrap:anywhere}
.od-table table{border-collapse:collapse;width:100%;background:#fff}
.od-table th,.od-table td{border-bottom:1px solid #e4e4e0;padding:7px 10px;text-align:left;vertical-align:top}
.od-table th{font-weight:650;background:#f4f4f1}
.od-image img,.od-drawing img{width:100%;height:100%;object-fit:contain;display:block}
.od-image img{object-fit:cover;border-radius:6px}
.od-missing{width:100%;height:100%;display:grid;place-items:center;background:#f1f1ee;color:#888;font-size:13px;border-radius:6px}
.od-sketch{font-family:"Segoe Print","Bradley Hand","Chalkboard SE","Comic Sans MS",cursive;color:#222}
.od-sketch-title{position:absolute;left:0;top:-26px;font-weight:600;font-size:14px}
.od-sketch-screen{position:absolute;inset:0;border:2px solid #333;border-radius:14px 10px 16px 12px;padding:14px;overflow:hidden;background:#fff}
.od-sketch-blueprint .od-sketch-screen{background:#eaf2ff;border-color:#2f6fd6;color:#1d4a91}
.od-sketch-marker .od-sketch-screen{border-width:3px}
.od-sketch-screen *{border-color:#333}
.od-sketch-screen h1,.od-sketch-screen h2,.od-sketch-screen h3{margin:.2em 0;font-weight:700}
.od-sketch-screen h1{font-size:22px}.od-sketch-screen h2{font-size:18px}.od-sketch-screen h3{font-size:15px}
.od-sketch-screen p{margin:.3em 0;font-size:13px}
.od-sketch-screen button{font:inherit;border:2px solid #333;border-radius:10px 8px 12px 9px;background:#fff;padding:6px 12px}
.od-sketch-screen input,.od-sketch-screen select,.od-sketch-screen textarea{font:inherit;border:2px solid #333;border-radius:6px;padding:5px 8px;width:100%;background:#fff}
.od-sketch-screen img{display:block;min-height:60px;border:2px solid #333;background:linear-gradient(to top right,transparent calc(50% - 1px),#333,transparent calc(50% + 1px)),linear-gradient(to bottom right,transparent calc(50% - 1px),#333,transparent calc(50% + 1px))}
.od-sketch-screen nav{display:flex;gap:12px;border-bottom:2px solid #333;padding-bottom:6px}
.od-sketch-screen [aria-current]{text-decoration:underline;font-weight:700}
.od-sketch-screen ul,.od-sketch-screen ol{padding-left:1.2em;margin:.3em 0}
.od-sketch-screen .flex{display:flex}.od-sketch-screen .grid{display:grid}.od-sketch-screen .flex-col{flex-direction:column}.od-sketch-screen .flex-1{flex:1}.od-sketch-screen .items-center{align-items:center}.od-sketch-screen .justify-between{justify-content:space-between}.od-sketch-screen .justify-center{justify-content:center}.od-sketch-screen .gap-1{gap:4px}.od-sketch-screen .gap-2{gap:8px}.od-sketch-screen .gap-3{gap:12px}.od-sketch-screen .gap-4{gap:16px}.od-sketch-screen .grid-cols-2{grid-template-columns:repeat(2,1fr)}.od-sketch-screen .grid-cols-3{grid-template-columns:repeat(3,1fr)}.od-sketch-screen .grid-cols-4{grid-template-columns:repeat(4,1fr)}.od-sketch-screen .p-2{padding:8px}.od-sketch-screen .p-4{padding:16px}.od-sketch-screen .mt-2{margin-top:8px}.od-sketch-screen .mt-4{margin-top:16px}.od-sketch-screen .w-full{width:100%}.od-sketch-screen .border{border:2px solid #333;border-radius:8px}.od-sketch-screen .rounded{border-radius:10px}.od-sketch-screen .text-center{text-align:center}.od-sketch-screen .bg-gray-200{background:#e5e5e5}.od-sketch-screen [class*="bg-blue"]{background:#cfe3ff}.od-sketch-screen [class*="bg-green"]{background:#cdeccf}.od-sketch-screen [class*="bg-yellow"]{background:#fff3a8}.od-sketch-screen [class*="bg-red"],.od-sketch-screen [class*="bg-pink"]{background:#ffd1dc}
.od-embed{border:1px solid #ddd;border-radius:10px;overflow:hidden;background:#fff}
.od-embed-title{height:26px;padding:4px 10px;font-size:12px;color:#555;background:#f4f4f1;border-bottom:1px solid #e4e4e0}
.od-embed iframe{border:0;width:100%;height:calc(100% - 26px);display:block}
.od-link{border:1px solid #ddd;border-radius:10px;background:#fff;overflow:hidden}
.od-link a,.od-link>span{display:flex;align-items:center;gap:10px;height:100%;padding:6px 12px 6px 6px;color:inherit;text-decoration:none}
.od-link a:not(:has(img)),.od-link>span:not(:has(img)){padding-left:12px}
.od-link-thumb{width:64px;height:100%;object-fit:cover;border-radius:6px;flex:none;background:#eee}
.od-link-text{display:flex;flex-direction:column;min-width:0}
.od-link-text strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.od-link-text small{color:#777}
.od-arrows{position:absolute;overflow:visible;pointer-events:none}
.od-arrow-label{position:absolute;transform:translate(-50%,-50%);background:#fff;padding:1px 6px;border-radius:6px;font-size:13px;color:#333;white-space:nowrap}
.od-votes{position:absolute;right:-8px;top:-8px;min-width:22px;height:22px;border-radius:11px;background:#c0573e;color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;padding:0 6px;box-shadow:0 1px 3px rgba(0,0,0,.25)}
`;

/** A script that scales each page to fit the window's width, so check screenshots and exports show the whole board. */
const FIT_SCRIPT = `(function(){function fit(){document.querySelectorAll('.od-board-page').forEach(function(p){var w=+p.dataset.w,h=+p.dataset.h,s=p.querySelector('.od-scale');var avail=Math.max(320,p.parentElement.clientWidth-56);var k=Math.min(1,avail/w);s.style.transform='scale('+k+')';p.style.width=(w*k)+'px';p.style.height=(h*k)+'px';});}window.addEventListener('resize',fit);fit();})();`;

export interface RenderBoardOptions {
  /** Only these pages (default all). */
  pages?: string[];
  /** Only this section and what it holds. */
  section?: string;
  /** Leave the JSON copy of the board out (exports). */
  noData?: boolean;
}

/** Restricts a board to one section and what it holds (with arrows between them). */
export function boardSlice(board: Board, sectionId: string): Board | undefined {
  const section = board.elements.find((e) => e.id === sectionId && e.type === 'section');
  if (!section) return undefined;
  const keep = new Set<string>([section.id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of board.elements) {
      if (keep.has(e.id)) continue;
      const inside = (typeof e.section === 'string' && keep.has(e.section)) || (e.type === 'vote' && keep.has(e.on as string)) || (e.type === 'arrow' && keep.has(e.from as string) && keep.has(e.to as string));
      if (inside) {
        keep.add(e.id);
        grew = true;
      }
    }
  }
  return { ...board, pages: board.pages.filter((p) => p.id === section.page), elements: board.elements.filter((e) => keep.has(e.id)) };
}

/** The whole static page for a board. */
export function renderBoardHtml(board: Board, options: RenderBoardOptions = {}): string {
  const b = options.section ? boardSlice(board, options.section) ?? board : board;
  const pages = [...b.pages].sort((x, y) => x.at - y.at).filter((p) => !options.pages || options.pages.includes(p.id));
  const votes = voteCounts(b);
  const showNames = pages.length > 1;
  const body = pages
    .map((p) => {
      const { html, bounds } = renderPage(b, p.id, { votes });
      return `${showNames ? `<div class="od-board-page-name">${esc(p.name)}</div>` : ''}<div class="od-board-page" data-od-page="${esc(p.id)}" data-w="${bounds.w}" data-h="${bounds.h}" style="width:${bounds.w}px;height:${bounds.h}px"><div class="od-scale" style="width:${bounds.w}px;height:${bounds.h}px">${html}</div></div>`;
    })
    .join('');
  const data = options.noData ? '' : `<script type="application/json" id="od-board-data">${JSON.stringify({ title: b.title, version: b.version }).replace(/</g, '\\u003c')}</script>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="od-surface" content="board">
<title>${esc(b.title)}</title>
<style>${BOARD_CSS}</style>
</head>
<body data-od-board>
<header class="od-board-head"><h1>${esc(b.title)}</h1>${b.summary ? `<p>${esc(b.summary)}</p>` : ''}</header>
${body}
${data}
<script>${FIT_SCRIPT}</script>
</body>
</html>
`;
}

/** Line height in pixels for a font size, as the renderer lays words out. */
export function lineHeightPx(fontPx: number): number {
  return fontPx * LINE_HEIGHT;
}

export { SECTION_TITLE };
