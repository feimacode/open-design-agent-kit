// Builds a printed menu's or a menu board's HTML from menu.json (openspec
// add-menu-format, add-menu-channels). Each side of the sheet is one page at
// its bleed box; panels sit on it in millimetres. Menu sections are poured
// into the flow panels' columns by a small fitting engine (MENU_FIT_JS) that
// keeps a heading with its first two items, never splits an item, keeps a
// key of the marks used on each panel, and steps the type down to the
// format's floor (9 pt print, a viewing-distance size on boards) before it
// reports an overflow. Render bakes the result in a headless browser; with
// none, the engine runs when the page opens.
import { bleedBox, type CanvasFormat, type MenuPanel } from '../poster/formats';
import type { BookStyle } from '../photobook/render';
import { columnsFor, getMenuLayout, type MenuLayout } from './layouts';
import { getMark, markLabel } from './marks';
import { formatPrice, tr, type MenuItem, type MenuPlan, type MenuSection } from './plan';

export const MENU_DATA_ID = 'od-menu';
export const MENU_MIN_PT = 9;
export const MENU_MARK_MIN_PT = 7;
/** Board text floor at 3 m: the screen height over this many lines (a 1080p screen gets 40 px). */
export const BOARD_LINES_AT_3M = 27;

export function escMenu(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const mm = (n: number): string => `${Math.round(n * 1000) / 1000}mm`;

export interface MenuRenderInput {
  plan: MenuPlan;
  style: BookStyle;
  /** Image src for an item's photo, relative to the entry, or undefined. */
  photoSrc?: (item: MenuItem) => string | undefined;
  /** The QR code's SVG (made from plan.qr), when there is one. */
  qrSvg?: string;
  /** Override the plan's format (a variant or a board). */
  format?: CanvasFormat;
}

/** Where a panel sits on its side, in the format's unit, trim coordinates. */
export function panelRect(format: CanvasFormat, side: number, index: number): { x: number; y: number; w: number; h: number } {
  const spec = format.menu!;
  const sizes = spec.panels[Math.min(side, spec.panels.length - 1)];
  const start = sizes.slice(0, index).reduce((a, b) => a + b, 0);
  return spec.axis === 'x' ? { x: start, y: 0, w: sizes[index], h: format.height } : { x: 0, y: start, w: format.width, h: sizes[index] };
}

/** Fold positions on a side, in the format's unit from the trim's left (x) or top (y). */
export function foldPositions(format: CanvasFormat, side: number): number[] {
  const sizes = format.menu!.panels[Math.min(side, format.menu!.panels.length - 1)];
  const out: number[] = [];
  let at = 0;
  for (const s of sizes.slice(0, -1)) out.push((at += s));
  return out;
}

/** The smallest board text in px for a screen height and viewing distance. */
export function boardMinPx(format: CanvasFormat, distanceM = format.menu?.viewingDistanceM ?? 3): number {
  return Math.round((format.height / BOARD_LINES_AT_3M) * Math.max(1, distanceM / 3));
}

function priceText(item: MenuItem, plan: MenuPlan, lang: string): string {
  if (item.marketPrice && item.prices.length === 0) return lang === 'en' ? 'MP' : 'MP';
  return item.prices.map((p) => formatPrice(p, plan)).join(' / ');
}

function markBadges(item: MenuItem, lang: string): string {
  if (!item.marks.length) return '';
  return `<span class="od-marks">${item.marks
    .map((c) => getMark(c))
    .filter((m) => !!m)
    .map((m) => `<abbr class="od-mark" data-od-mark="${m!.code}" title="${escMenu(markLabel(m!.code, lang))}">${escMenu(m!.badge)}</abbr>`)
    .join('')}</span>`;
}

function itemHtml(item: MenuItem, section: MenuSection, layout: MenuLayout, input: MenuRenderInput, lang: string): string {
  const { plan } = input;
  const name = tr(item, lang, 'name', item.name)!;
  const desc = tr(item, lang, 'description', item.description);
  const photo = layout.photo && input.photoSrc ? input.photoSrc(item) : undefined;
  const flags = [item.signature ? 'od-signature' : '', item.new ? 'od-new' : '', item.soldOut ? 'od-soldout' : '', photo ? 'od-has-photo' : ''].filter(Boolean).join(' ');
  const tag = item.new ? '<span class="od-tag">New</span>' : '';
  const kcal = item.kcal !== undefined ? `<span class="od-kcal">${item.kcal} kcal</span>` : '';
  let price: string;
  if (layout.priceColumns && section.priceHeads?.length && item.prices.length > 1) {
    price = `<span class="od-prices" data-od-price="${item.prices.join('/')}">${item.prices.map((p, i) => `<span class="od-price od-pcol" data-od-head="${escMenu(section.priceHeads![i] ?? '')}">${escMenu(formatPrice(p, plan))}</span>`).join('')}</span>`;
  } else {
    const p = priceText(item, plan, lang);
    price = `<span class="od-price" data-od-price="${item.prices.join('/') || 'MP'}">${escMenu(p)}</span>`;
  }
  const placement = layout.priceColumns ? 'right' : plan.pricePlacement;
  const lead = placement === 'inline' ? '' : `<span class="od-lead${placement === 'leaders' ? ' od-dots' : ''}" aria-hidden="true"></span>`;
  const img = photo ? `<img class="od-photo" src="${escMenu(photo)}" alt="" loading="eager">` : '';
  return `<div class="od-item ${flags}" data-od-menu-item="${escMenu(item.id)}" data-od-menu-section="${escMenu(section.id)}">${img}<div class="od-text"><div class="od-line"><span class="od-name">${escMenu(name)}</span>${markBadges(item, lang)}${tag}${lead}${price}</div>${desc ? `<p class="od-desc">${escMenu(desc)}${kcal ? ` ${kcal}` : ''}</p>` : kcal ? `<p class="od-desc">${kcal}</p>` : ''}${item.soldOut ? '<p class="od-sold">Sold out</p>' : ''}</div></div>`;
}

/** Fitting units: a section's heading with its first two items, then each further item. */
function sectionUnits(section: MenuSection, input: MenuRenderInput, lang: string): string[] {
  const layout = getMenuLayout(section.layout ?? input.plan.layout)!;
  const title = tr(section, lang, 'title', section.title)!;
  const note = tr(section, lang, 'note', section.note);
  const heads = layout.priceColumns && section.priceHeads?.length ? `<div class="od-heads">${section.priceHeads.map((h) => `<span class="od-pcol">${escMenu(h)}</span>`).join('')}</div>` : '';
  const head = `<h2 class="od-section-title">${escMenu(title)}</h2>${note ? `<p class="od-section-note">${escMenu(note)}</p>` : ''}${heads}`;
  const items = section.items.map((it) => itemHtml(it, section, layout, input, lang));
  const cls = `od-u od-layout-${layout.id}${layout.photo === 'grid' ? ' od-grid' : ''}`;
  const attrs = `data-od-menu-section="${escMenu(section.id)}"`;
  const units = [`<div class="${cls} od-u-head" ${attrs}>${head}${items.slice(0, 2).join('')}</div>`];
  for (const it of items.slice(2)) units.push(`<div class="${cls}" ${attrs}>${it}</div>`);
  return units;
}

function infoHtml(plan: MenuPlan, lang: string, qr: string | undefined): string {
  const i = plan.info;
  const lines = [i.hours, i.address, i.phone, i.website].filter((x): x is string => !!x).map((x) => `<p>${escMenu(x)}</p>`).join('');
  const foot = footHtml(plan);
  return `<div class="od-info">${lines}${qr ? `<div class="od-qr" data-od-menu-qr>${qr}<p class="od-qr-label">${lang === 'en' ? 'Menu online' : 'Menu'}</p></div>` : ''}${foot}</div>`;
}

function footHtml(plan: MenuPlan): string {
  const f = plan.footer;
  const parts = [f.allergens, f.kcal, f.note].filter((x): x is string => !!x);
  return parts.length ? `<div class="od-foot" data-od-menu-foot>${parts.map((p) => `<p>${escMenu(p)}</p>`).join('')}</div>` : '';
}

function panelHtml(input: MenuRenderInput, format: CanvasFormat, p: MenuPanel, order: number, isFirstFlow: boolean, isLastFlow: boolean, hasBack: boolean, hasCover: boolean, lang: string): string {
  const { plan } = input;
  const r = panelRect(format, p.side, p.index);
  const b = format.medium === 'screen' ? 0 : bleedBox(format).bleed;
  const unit = format.unit === 'px' ? (n: number): string => `${n}px` : mm;
  const pos = `left:${unit(r.x + b)};top:${unit(r.y + b)};width:${unit(r.w)};height:${unit(r.h)}`;
  const attrs = `class="od-panel od-role-${p.role}${p.rotated ? ' od-rotated' : ''}" data-od-panel="${p.side}-${p.index}" data-od-panel-order="${order}" data-od-role="${p.role}" style="${pos};padding:${unit(format.safeInset)}"`;
  if (p.role === 'cover') {
    return `<div ${attrs}><div class="od-cover"><h1 class="od-restaurant">${escMenu(plan.restaurant)}</h1>${plan.tagline ? `<p class="od-tagline">${escMenu(plan.tagline)}</p>` : ''}</div></div>`;
  }
  if (p.role === 'back') return `<div ${attrs}><div class="od-back"><p class="od-back-name">${escMenu(plan.restaurant)}</p>${infoHtml(plan, lang, input.qrSvg)}</div></div>`;
  const panelMm = format.unit === 'px' ? r.w / 4 : r.w;
  const layout = getMenuLayout(plan.layout)!;
  const cols = columnsFor(layout, panelMm);
  const header = isFirstFlow && !hasCover ? `<header class="od-head"><h1 class="od-restaurant">${escMenu(plan.restaurant)}</h1>${plan.tagline ? `<p class="od-tagline">${escMenu(plan.tagline)}</p>` : ''}</header>` : '';
  const tail = isLastFlow && !hasBack && format.medium === 'print' ? `<div class="od-tail">${infoHtml(plan, lang, input.qrSvg)}</div>` : '';
  return `<div ${attrs}><div class="od-flow">${header}<div class="od-cols">${Array.from({ length: cols }, () => '<div class="od-col"></div>').join('')}</div><div class="od-key" data-od-menu-key></div>${tail}</div></div>`;
}

const MENU_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{background:#e7e4df}
body{font-family:var(--font-body);color:var(--fg);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.od-side{position:relative;overflow:hidden;background:var(--bg);margin:0 auto 24px;break-after:page}
.od-side:last-of-type{break-after:auto}
.od-panel{position:absolute;overflow:hidden;display:flex;flex-direction:column}
.od-rotated{transform:rotate(180deg)}
.od-flow{display:flex;flex-direction:column;height:100%;min-height:0}
.od-cols{flex:1;min-height:0;display:flex;gap:var(--od-gap)}
.od-col{flex:1;min-width:0;height:100%;overflow:hidden}
.od-head{text-align:center;margin-bottom:1.2em}
.od-restaurant{font-family:var(--font-display);font-weight:600;font-size:calc(var(--od-body) * 2.6);line-height:1.05;letter-spacing:.01em}
.od-tagline{color:var(--muted);font-size:calc(var(--od-body) * 1.05);margin-top:.4em}
.od-cover{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:.6em}
.od-cover .od-restaurant{font-size:calc(var(--od-body) * 3.4)}
.od-back{height:100%;display:flex;flex-direction:column;justify-content:flex-end;gap:1em;font-size:var(--od-body);line-height:1.4}
.od-back-name{font-family:var(--font-display);font-size:calc(var(--od-body) * 1.6)}
.od-info p{margin:.15em 0}
.od-qr{width:calc(var(--od-body) * 7);margin-top:.8em}
.od-qr-label{font-size:max(var(--od-min-mark),calc(var(--od-body) * .8));color:var(--muted)}
.od-foot{margin-top:.8em;font-size:max(var(--od-min-mark),calc(var(--od-body) * .85));color:var(--muted)}
.od-tail{margin-top:.6em;font-size:var(--od-body);line-height:1.35}
.od-u{font-size:var(--od-body);line-height:1.3;break-inside:avoid}
.od-u-head{margin-top:.9em}
.od-col>.od-u-head:first-child{margin-top:0}
.od-section-title{font-family:var(--font-display);font-size:calc(var(--od-body) * 1.45);font-weight:600;color:var(--accent);margin-bottom:.35em;letter-spacing:.02em}
.od-section-note{color:var(--muted);font-style:italic;margin:-.15em 0 .4em}
.od-heads{display:flex;justify-content:flex-end;color:var(--muted);font-size:max(var(--od-min-mark),calc(var(--od-body) * .8))}
.od-pcol{display:inline-block;min-width:4.2em;text-align:right}
.od-prices{display:flex;flex:none;white-space:nowrap}
.od-prices .od-price{margin-left:0}
.od-item{display:flex;gap:.6em;padding:.28em 0}
.od-text{flex:1;min-width:0}
.od-line{display:flex;align-items:baseline;gap:.25em}
.od-name{font-weight:600;min-width:0;overflow-wrap:anywhere}
.od-lead{flex:1;min-width:.8em}
.od-dots{border-bottom:1px dotted var(--muted);transform:translateY(-.25em);min-width:2em}
.od-price{font-variant-numeric:tabular-nums lining-nums;white-space:nowrap;margin-left:.3em}
.od-desc{color:var(--muted);font-size:max(var(--od-min),calc(var(--od-body) * .9));line-height:1.3;margin-top:.1em}
.od-kcal{white-space:nowrap}
.od-marks{display:inline-flex;gap:.2em;margin-left:.2em}
.od-mark{font-size:max(var(--od-min-mark),calc(var(--od-body) * .72));font-weight:600;text-decoration:none;border:1px solid currentColor;border-radius:.3em;padding:0 .25em;color:var(--accent);line-height:1.25}
.od-tag{font-size:max(var(--od-min-mark),calc(var(--od-body) * .72));text-transform:uppercase;letter-spacing:.06em;background:var(--accent);color:var(--bg);padding:0 .35em;border-radius:.2em}
.od-signature{border:1px solid var(--border);background:var(--surface);padding:.45em .55em;border-radius:.25em;margin:.25em 0}
.od-soldout .od-name,.od-soldout .od-price{text-decoration:line-through;color:var(--muted)}
.od-sold{font-size:max(var(--od-min-mark),calc(var(--od-body) * .8));color:var(--muted)}
.od-photo{width:calc(var(--od-body) * 4.6);height:calc(var(--od-body) * 4.6);object-fit:cover;border-radius:.2em;flex:none}
.od-grid .od-item.od-has-photo{flex-direction:column}
.od-grid .od-photo{width:100%;height:auto;aspect-ratio:4/3}
.od-key{display:flex;flex-wrap:wrap;gap:.2em .8em;font-size:max(var(--od-min-mark),calc(var(--od-body) * .78));color:var(--muted);padding-top:.5em}
.od-key:empty{display:none}
.od-key .od-mark{margin-right:.25em}
.od-guide{position:absolute;pointer-events:none;border-color:rgba(0,120,255,.5);border-style:dashed;border-width:0}
.od-pool{position:absolute;left:-99999px;top:0;width:80mm;visibility:hidden}
.od-board .od-restaurant{font-size:calc(var(--od-body) * 1.7)}
.od-board .od-head{margin-bottom:.6em}
@media print{html{background:none}.od-side{margin:0}.od-guide{display:none}}
`;

/**
 * The fitting engine, run in the page. Fills the flow panels' columns in
 * reading order, keeps each panel's key of marks, steps the body size down
 * and records the result on body as data-od-fit. Boards add screens (up to
 * data-od-max-screens) before they shrink text.
 */
export const MENU_FIT_JS = `(function(){
var body=document.body;if(body.hasAttribute('data-od-fitted'))return;
var sizes=JSON.parse(body.getAttribute('data-od-sizes')||'[]');var unit=body.getAttribute('data-od-size-unit')||'pt';
var maxScreens=+(body.getAttribute('data-od-max-screens')||'1');var labels=JSON.parse(body.getAttribute('data-od-mark-labels')||'{}');
var pool=document.querySelector('.od-pool');var units=[].slice.call(pool.children);
function panels(){return [].slice.call(document.querySelectorAll('.od-panel[data-od-role=flow]')).sort(function(a,b){return (+a.getAttribute('data-od-panel-order'))-(+b.getAttribute('data-od-panel-order'))})}
function over(el){return el.scrollHeight>el.clientHeight+1}
function key(panel){var k=panel.querySelector('[data-od-menu-key]');if(!k)return;var seen={};[].slice.call(panel.querySelectorAll('.od-col [data-od-mark]')).forEach(function(m){seen[m.getAttribute('data-od-mark')]=m.textContent});
var codes=Object.keys(seen);k.innerHTML=codes.map(function(c){return '<span data-od-key-mark="'+c+'"><abbr class="od-mark">'+seen[c]+'</abbr>'+(labels[c]||c)+'</span>'}).join('')}
function panelOver(panel){var cols=panel.querySelectorAll('.od-col');for(var i=0;i<cols.length;i++)if(over(cols[i]))return true;var f=panel.querySelector('.od-flow');return f&&over(f)}
var skipRot=false;
function place(){units.forEach(function(u){pool.appendChild(u)});[].slice.call(document.querySelectorAll('[data-od-mirror]')).forEach(function(c){c.remove()});var ps=panels().filter(function(p){return !(skipRot&&p.classList.contains('od-rotated'))});var slots=[];ps.forEach(function(p){[].slice.call(p.querySelectorAll('.od-col')).forEach(function(c){slots.push({col:c,panel:p})});key(p)});
var si=0,left=[];for(var i=0;i<units.length;i++){var u=units[i];var placed=false;while(si<slots.length){var s=slots[si];s.col.appendChild(u);key(s.panel);if(!panelOver(s.panel)){placed=true;break}s.col.removeChild(u);key(s.panel);if(!s.col.children.length){s.col.appendChild(u);key(s.panel);placed=true;si++;break}si++}
if(!placed)left.push(u)}return left}
function addScreen(){var sides=document.querySelectorAll('.od-side');var last=sides[sides.length-1];var copy=last.cloneNode(true);[].slice.call(copy.querySelectorAll('.od-col')).forEach(function(c){c.innerHTML=''});[].slice.call(copy.querySelectorAll('.od-head')).forEach(function(h){h.remove()});var n=sides.length+1;copy.setAttribute('data-od-page',String(n));copy.setAttribute('data-od-card',String(n));[].slice.call(copy.querySelectorAll('.od-panel')).forEach(function(p){p.setAttribute('data-od-panel-order',String(+p.getAttribute('data-od-panel-order')+100*(n-1)));p.setAttribute('data-od-panel',(n-1)+'-0')});last.parentNode.insertBefore(copy,last.nextSibling)}
var result=null;
function attempt(){for(var i=0;i<sizes.length;i++){body.style.setProperty('--od-body',sizes[i]+unit);var left=place();if(!left.length)return {ok:true,size:sizes[i],overflow:[]};if(i===sizes.length-1)return {ok:false,size:sizes[i],overflow:left.map(function(u){return {section:u.getAttribute('data-od-menu-section'),items:[].slice.call(u.querySelectorAll('[data-od-menu-item]')).map(function(x){return x.getAttribute('data-od-menu-item')}),lines:Math.max(1,Math.round(u.getBoundingClientRect().height/(parseFloat(getComputedStyle(u).lineHeight)||16)))}})}}}
var rot=document.querySelectorAll('.od-panel.od-rotated[data-od-role=flow]').length;
if(rot){skipRot=true;result=attempt();if(result.ok){[].slice.call(document.querySelectorAll('.od-panel.od-rotated[data-od-role=flow]')).forEach(function(r){var src=panels().filter(function(p){return !p.classList.contains('od-rotated')})[0];if(!src)return;[].slice.call(r.querySelectorAll('.od-col')).forEach(function(c,i){var from=src.querySelectorAll('.od-col')[i];if(from){var m=document.createElement('div');m.setAttribute('data-od-mirror','');m.innerHTML=from.innerHTML;c.appendChild(m)}});var k=r.querySelector('[data-od-menu-key]'),k0=src.querySelector('[data-od-menu-key]');if(k&&k0)k.innerHTML=k0.innerHTML})}else{skipRot=false;result=attempt()}}
else{result=attempt();while(!result.ok&&document.querySelectorAll('.od-side').length<maxScreens){addScreen();result=attempt()}}
var ps=panels();result.panels=ps.map(function(p){return {panel:p.getAttribute('data-od-panel'),items:p.querySelectorAll('[data-od-menu-item]').length,marks:[].slice.call(p.querySelectorAll('[data-od-key-mark]')).map(function(k){return k.getAttribute('data-od-key-mark')})}});
result.screens=document.querySelectorAll('.od-side').length;
body.setAttribute('data-od-fit',JSON.stringify(result));body.setAttribute('data-od-fitted','');
})();`;

/** Body sizes the engine tries, largest first, never below the floor. */
export function fitSizes(plan: MenuPlan, format: CanvasFormat): { sizes: number[]; unit: 'pt' | 'px'; floor: number } {
  if (format.medium === 'screen') {
    const floor = boardMinPx(format, plan.board?.viewingDistanceM);
    const start = Math.round(floor * 1.35);
    return { sizes: [start, Math.round(start * 0.9), Math.round(start * 0.82), floor].filter((v, i, a) => v >= floor && a.indexOf(v) === i), unit: 'px', floor };
  }
  const s = plan.bodyPt;
  const sizes = [s, s * 0.92, s * 0.85, MENU_MIN_PT].map((v) => Math.round(Math.max(MENU_MIN_PT, v) * 100) / 100).filter((v, i, a) => a.indexOf(v) === i);
  return { sizes, unit: 'pt', floor: MENU_MIN_PT };
}

/** The menu's HTML: sides with panels, the units in a pool, and the fitting engine. */
export function renderMenuHtml(input: MenuRenderInput): string {
  const { plan, style } = input;
  const format = input.format ?? plan.format;
  const spec = format.menu!;
  const lang = plan.languages[0] ?? 'en';
  const box = bleedBox(format);
  const unit = format.unit === 'px' ? (n: number): string => `${n}px` : mm;
  const single = spec.sides === 1 && spec.panels[0].length === 1 && format.medium === 'print';
  const sides = single ? plan.pages : spec.sides;
  const hasBack = spec.order.some((p) => p.role === 'back');
  const hasCover = spec.order.some((p) => p.role === 'cover');
  // Reading order: the format's, then extra pages of a single-page format.
  const order: MenuPanel[] = single ? Array.from({ length: sides }, (_, s) => ({ side: s, index: 0, role: 'flow' as const })) : [...spec.order];
  const flows = order.filter((p) => p.role === 'flow');
  const html: string[] = [];
  for (let s = 0; s < sides; s++) {
    const panels = order.map((p, i) => ({ p, i })).filter(({ p }) => p.side === s);
    const folds = format.medium === 'print' && !single ? foldPositions(format, s) : [];
    const guides = folds.map((f) => (spec.axis === 'x' ? `<i class="od-guide" data-od-guide="fold" style="left:${unit(f + box.bleed)};top:0;bottom:0;border-left-width:1px"></i>` : `<i class="od-guide" data-od-guide="fold" style="top:${unit(f + box.bleed)};left:0;right:0;border-top-width:1px"></i>`)).join('');
    const trim = format.medium === 'print' ? `<i class="od-guide" data-od-guide="trim" style="left:${unit(box.bleed)};top:${unit(box.bleed)};width:${unit(format.width)};height:${unit(format.height)};border-width:1px;border-style:dotted"></i>` : '';
    const card = format.medium === 'screen' ? ` data-od-card="${s + 1}"` : '';
    html.push(
      `<section class="od-side" data-od-page="${s + 1}" data-od-side="${s}"${card} style="width:${unit(box.width)};height:${unit(box.height)}">${panels
        .map(({ p, i }) => panelHtml(input, format, p, i, p === flows[0], p === flows[flows.length - 1], hasBack, hasCover, lang))
        .join('')}${guides}${trim}</section>`,
    );
  }
  const units = plan.sections.flatMap((s) => sectionUnits(s, input, lang));
  const fit = fitSizes(plan, format);
  const labels: Record<string, string> = {};
  for (const s of plan.sections) for (const it of s.items) for (const m of it.marks) labels[m] = markLabel(m, lang);
  const maxScreens = format.medium === 'screen' ? 3 : 1;
  const page = format.medium === 'print' ? `@page{size:${mm(box.width)} ${mm(box.height)};margin:0}` : `@page{size:${format.width}px ${format.height}px;margin:0}`;
  const gap = format.unit === 'px' ? `${Math.round(format.safeInset / 2)}px` : '6mm';
  return `<!doctype html>
<html lang="${escMenu(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escMenu(plan.restaurant)} menu</title>
<style>${style.imports.join('')}${style.rootCss}:root{--od-body:${fit.sizes[0]}${fit.unit};--od-gap:${gap};--od-min:${fit.unit === 'pt' ? `${MENU_MIN_PT}pt` : `${Math.round(fit.floor * 0.9)}px`};--od-min-mark:${fit.unit === 'pt' ? `${MENU_MARK_MIN_PT}pt` : `${Math.round(fit.floor * 0.7)}px`}}${page}${MENU_CSS}</style>
</head>
<body data-od-menu${format.medium === 'screen' ? ' class="od-board"' : ''} data-od-format="${format.id}" data-od-sizes="${JSON.stringify(fit.sizes)}" data-od-size-unit="${fit.unit}" data-od-floor="${fit.floor}" data-od-max-screens="${maxScreens}" data-od-mark-labels="${escMenu(JSON.stringify(labels))}">
${html.join('\n')}
<div class="od-pool" aria-hidden="true">${units.join('')}</div>
<script id="${MENU_DATA_ID}-fit">${MENU_FIT_JS}</script>
</body>
</html>
`;
}

/** The fit result a baked (or opened) menu recorded. */
export interface MenuFit {
  ok: boolean;
  size: number;
  overflow: Array<{ section: string; items: string[]; lines: number }>;
  panels: Array<{ panel: string; items: number; marks: string[] }>;
  screens: number;
}

export function readMenuFit(html: string): MenuFit | undefined {
  const m = /data-od-fit="([^"]*)"/.exec(html);
  if (!m) return undefined;
  try {
    return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) as MenuFit;
  } catch {
    return undefined;
  }
}
