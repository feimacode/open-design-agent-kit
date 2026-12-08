/// <reference lib="dom" />
// The board canvas (openspec add-board-canvas): the static render of a board
// plus behaviour. It runs inside the board page, installed by the preview
// bridge when the page is a board, and talks to the server only through
// `send` (the bridge relays to the preview, which relays to the server).
// There is no second model of the board: after every reply the page planes
// are replaced with the server's render.
import { BOARD_POLL_MS, viewerMayDo, type BoardReply, type BoardRequest, type ClientBoard, type ClientElement, type PageRender } from './protocol';
import type { BoardAnchor } from '../../workspace/artifactCommentTypes';

export interface CanvasHost {
  send(request: BoardRequest): Promise<BoardReply>;
  /** The Ask box: where the host can put words in the chat, it does; otherwise the server saves a comment. */
  ask?(text: string, selected: string[]): Promise<string | undefined>;
  /** view: a shared board's view link (openspec add-board-sharing): look, vote and comment; nothing moves or changes. */
  role?: 'edit' | 'view';
  /** The Ask box's placeholder, where the box is for something other than the agent (a shared room's comments). */
  askPlaceholder?: string;
}

/** What a Comment-mode click is on (openspec fix-board-comment-picking): a board element, or a point on the page. */
export interface CanvasHit {
  node: Element;
  anchor: BoardAnchor;
}

export interface CanvasHandle {
  setEnabled(on: boolean): void;
  /** Comment mode: edit tools and Ask hidden, a drag pans, a click is the preview's to pick. */
  setCommenting(on: boolean): void;
  /** The board element (or the page point) under a client point; undefined over the canvas's own controls or off the page. */
  hitTest(clientX: number, clientY: number): CanvasHit | undefined;
  /** True once, after a drag that panned: the click that ends it isn't a pick. */
  tookDrag(): boolean;
  /** A board element as a hit, as if it had been clicked. */
  hitFor(id: string): CanvasHit | undefined;
  /** The element's node on the page shown, or the client point of a page point; null when it isn't showing; undefined when it is gone. */
  locate(anchor: BoardAnchor): Element | { x: number; y: number } | null | undefined;
  refresh(): void;
  /** For overlays such as other people's cursors in a shared room: the page shown, and board <-> client coordinates. */
  page(): string;
  selection(): string[];
  toBoard(clientX: number, clientY: number): { x: number; y: number };
  toClient(x: number, y: number): { x: number; y: number };
}

type Op = Record<string, unknown>;
type StepKind = 'add' | 'move' | 'update' | 'remove';
interface StepData {
  ids: string[];
  /** The revisions the step left, so undo can tell whether anyone changed them since. */
  revs: Record<string, number>;
  dx?: number;
  dy?: number;
  before?: Record<string, Record<string, unknown>>;
  after?: Record<string, Record<string, unknown>>;
  /** Snapshots: what a delete removed, or what an add added (for redo). */
  removed?: ClientElement[];
}
interface UndoStep {
  label: string;
  kind: StepKind;
  data: StepData;
}
const ORDER: Record<string, number> = { arrow: 1, vote: 2 };

/** The step that reverses `step`, once its inverse ops were applied and the board is `b`. */
export function reverseStep(step: UndoStep, b: ClientBoard): UndoStep {
  const revsOf = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, b.elements.find((e) => e.id === id)?.rev ?? 0]));
  const d = step.data;
  switch (step.kind) {
    case 'add':
      return { label: step.label, kind: 'remove', data: { ids: d.ids, revs: {}, removed: d.removed } };
    case 'remove': {
      const ids = (d.removed ?? []).map((e) => e.id);
      return { label: step.label, kind: 'add', data: { ids, revs: revsOf(ids), removed: d.removed } };
    }
    case 'move':
      return { label: step.label, kind: 'move', data: { ids: d.ids, dx: -(d.dx ?? 0), dy: -(d.dy ?? 0), revs: revsOf(d.ids) } };
    case 'update':
      return { label: step.label, kind: 'update', data: { ids: d.ids, before: d.after, after: d.before, revs: revsOf(d.ids) } };
  }
}

// The board's named fills (board/schema.ts FILL_COLOURS).
const COLOURS = ['yellow', 'peach', 'pink', 'green', 'blue', 'purple', 'grey', 'white'];
const SWATCH: Record<string, string> = { yellow: '#fff3a8', peach: '#ffd9b8', pink: '#ffd1dc', green: '#cdeccf', blue: '#cfe3ff', purple: '#e2d6ff', white: '#ffffff', grey: '#ececec' };
const TEXT_TYPES = new Set(['note', 'shape', 'text', 'section']);
const MOVABLE = new Set(['note', 'shape', 'text', 'section', 'table', 'image', 'sketch', 'drawing', 'embed', 'link']);

const CSS = `
html.od-canvas,html.od-canvas body{height:100%;overflow:hidden}
.od-canvas .od-board-head{display:none}
.od-canvas .od-board-page-name{display:none}
.od-canvas .od-board-page{position:fixed!important;left:0;right:0;top:44px;bottom:0;margin:0!important;width:auto!important;height:auto!important;border:0;border-radius:0;touch-action:none;cursor:default}
.od-canvas .od-board-page:not(.od-active){display:none}
.od-canvas .od-board-page.od-panning{cursor:grabbing}
.od-canvas .od-hit{pointer-events:stroke;cursor:pointer}
.od-canvas .od-el{cursor:move}
.od-canvas .od-el:focus{outline:none}
.od-canvas .od-el:focus-visible{outline:2px dashed #3b6fe0;outline-offset:3px}
.od-canvas .od-sel,.od-canvas .od-el.od-sel:focus,.od-canvas .od-el.od-sel:focus-visible{outline:2px solid #3b6fe0;outline-offset:2px}
.od-canvas g.od-sel path:first-child{stroke:#3b6fe0!important;stroke-width:3}
.od-canvas .od-new{animation:od-in .5s ease-out}
@keyframes od-in{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.od-canvas .od-new{animation:none}}
.od-cv-bar{position:fixed;left:0;right:0;top:0;height:44px;display:flex;align-items:center;gap:4px;padding:0 8px;background:#fff;border-bottom:1px solid #e4e4e0;font:13px system-ui,-apple-system,"Segoe UI",sans-serif;z-index:10;overflow-x:auto}
.od-cv-bar button,.od-cv-bar select{font:inherit;height:30px;border:1px solid transparent;background:none;border-radius:7px;padding:0 9px;color:#222;cursor:pointer;white-space:nowrap}
.od-cv-bar button:hover,.od-cv-bar button[aria-pressed="true"]{background:#f0f0ec;border-color:#e0e0da}
.od-cv-bar button:disabled{opacity:.4;cursor:default}
.od-cv-bar .od-cv-sep{width:1px;height:22px;background:#e4e4e0;margin:0 4px;flex:none}
.od-cv-bar .od-cv-sw{width:22px;height:22px;padding:0;border:1px solid rgba(0,0,0,.15);border-radius:50%}
.od-cv-bar .od-cv-zoom{min-width:52px}
.od-cv-bar .od-cv-sw,.od-cv-pop .od-cv-sw{flex:none;cursor:pointer}
.od-cv-bar .od-cv-more{display:none}
@media (max-width:759px){.od-cv-bar .od-cv-wide{display:none}.od-cv-bar .od-cv-more{display:inline-block}html.od-commenting .od-cv-bar .od-cv-more{display:none}}
.od-cv-pop{position:fixed;top:44px;display:flex;flex-wrap:wrap;gap:6px;max-width:210px;padding:8px;background:#fff;border:1px solid #ddd;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.12);z-index:13;font:13px system-ui,-apple-system,"Segoe UI",sans-serif}
.od-cv-pop .od-cv-sw{width:24px;height:24px;padding:0;border:1px solid rgba(0,0,0,.15);border-radius:50%}
.od-cv-pop .od-cv-sw:disabled{opacity:.4;cursor:default}
.od-cv-pop-more{flex-direction:column;gap:2px;min-width:140px}
.od-cv-pop-more button{font:inherit;text-align:left;border:0;background:none;padding:6px 10px;border-radius:6px;cursor:pointer;color:#222}
.od-cv-pop-more button:hover{background:#f0f0ec}
.od-cv-pop-more button:disabled{opacity:.4;cursor:default}
.od-cv-bar .od-cv-grow{flex:1}
.od-cv-layer{position:fixed;left:0;right:0;top:44px;bottom:0;pointer-events:none;z-index:5;overflow:hidden}
.od-cv-box{position:absolute;border:1.5px dashed #3b6fe0;background:rgba(59,111,224,.06)}
.od-cv-claim{position:absolute;border:2px dashed #b4532a;border-radius:10px}
.od-cv-claim span{position:absolute;left:-2px;top:-24px;background:#b4532a;color:#fff;font:12px system-ui,sans-serif;padding:3px 8px;border-radius:6px;white-space:nowrap}
.od-cv-handle{position:absolute;width:12px;height:12px;background:#fff;border:2px solid #3b6fe0;border-radius:3px;pointer-events:auto;cursor:nwse-resize}
.od-cv-link{position:absolute;width:16px;height:16px;background:#3b6fe0;border:2px solid #fff;border-radius:50%;pointer-events:auto;cursor:crosshair;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.od-cv-line{position:absolute;left:0;top:0;overflow:visible}
.od-cv-edit{position:absolute;box-sizing:border-box;pointer-events:auto;font:inherit;color:#1f1f1f;border:2px solid #3b6fe0;border-radius:6px;padding:8px;resize:none;background:#fffef6;z-index:6;line-height:1.35;box-shadow:0 4px 18px rgba(0,0,0,.15);outline:none}
.od-cv-toast{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);background:#222;color:#fff;padding:8px 14px;border-radius:8px;font:13px system-ui,sans-serif;z-index:20;max-width:80vw}
.od-cv-ask[hidden]{display:none!important}
html.od-commenting .od-cv-bar .od-cv-tool,html.od-commenting .od-cv-bar .od-cv-sep{display:none}
html.od-commenting .od-board-page{cursor:crosshair}
html.od-commenting .od-board-page .od-el,html.od-commenting .od-board-page .od-hit{cursor:pointer}
.od-cv-ask{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:6px;background:#fff;border:1px solid #ddd;border-radius:12px;padding:6px;box-shadow:0 4px 18px rgba(0,0,0,.12);z-index:10;width:min(560px,90vw)}
.od-cv-ask input{flex:1;font:14px system-ui,sans-serif;border:0;outline:none;padding:4px 8px;min-width:0}
.od-cv-ask button{font:13px system-ui,sans-serif;border:0;background:#222;color:#fff;border-radius:8px;padding:0 12px;cursor:pointer}
.od-cv-panel{position:fixed;right:10px;top:54px;bottom:70px;width:300px;background:#fff;border:1px solid #ddd;border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.12);z-index:12;overflow:auto;font:13px system-ui,sans-serif;padding:10px 12px}
.od-cv-panel h2{font-size:14px;margin:4px 0 8px}
.od-cv-panel ul{list-style:none;margin:0;padding:0}
.od-cv-panel li button{display:block;width:100%;text-align:left;font:inherit;border:0;background:none;padding:5px 6px;border-radius:6px;cursor:pointer;color:#222}
.od-cv-panel li button:hover,.od-cv-panel li button:focus-visible{background:#f0f0ec}
.od-cv-panel li li button{padding-left:20px}
.od-cv-panel dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0}
.od-cv-panel dt{font-family:ui-monospace,Menlo,monospace;color:#555}
.od-cv-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
`;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
}

function words(el: ClientElement): string {
  const t = typeof el.text === 'string' ? el.text : typeof el.title === 'string' ? (el.title as string) : typeof el.alt === 'string' ? (el.alt as string) : typeof el.label === 'string' ? (el.label as string) : '';
  return t.replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();
}

/** Reading order: rows top to bottom, then left to right (as the Markdown export reads). */
export function listOrder(els: ClientElement[]): ClientElement[] {
  const sorted = [...els].sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
  const rows: ClientElement[][] = [];
  for (const e of sorted) {
    const row = rows[rows.length - 1];
    if (row && (e.y ?? 0) < (row[0].y ?? 0) + Math.max(20, (row[0].h ?? 40) / 2)) row.push(e);
    else rows.push([e]);
  }
  return rows.flatMap((r) => r.sort((a, b) => (a.x ?? 0) - (b.x ?? 0)));
}

/** The inverse of a step's ops against the board as it is now; undefined when an element changed since (the step is skipped). */
export function inverseOps(kind: StepKind, b: ClientBoard, data: StepData): Op[] | undefined {
  const byId = new Map(b.elements.map((e) => [e.id, e]));
  const current = (id: string) => byId.get(id);
  const unchanged = (id: string) => current(id)?.rev === data.revs[id];
  switch (kind) {
    case 'add':
      if (!data.ids.every(unchanged)) return undefined;
      return data.ids.map((id) => ({ op: 'remove', id, rev: current(id)!.rev }));
    case 'move':
      if (!data.ids.every(unchanged)) return undefined;
      return data.ids.map((id) => ({ op: 'move', id, rev: current(id)!.rev, dx: -(data.dx ?? 0), dy: -(data.dy ?? 0) }));
    case 'update':
      if (!data.ids.every(unchanged)) return undefined;
      return data.ids.map((id) => {
        const before = data.before?.[id] ?? {};
        const set: Record<string, unknown> = {};
        const unset: string[] = [];
        for (const [k, v] of Object.entries(before)) {
          if (v === undefined) unset.push(k);
          else set[k] = v;
        }
        return { op: 'update', id, rev: current(id)!.rev, set, ...(unset.length ? { unset } : {}) };
      });
    case 'remove':
      if ((data.removed ?? []).some((e) => byId.has(e.id))) return undefined;
      return [...(data.removed ?? [])].sort((x, y) => (ORDER[x.type] ?? 0) - (ORDER[y.type] ?? 0)).map((e) => {
        const element: Record<string, unknown> = { ...e };
        delete element.rev;
        delete element.by;
        return { op: 'add', element };
      });
  }
}

export function installBoardCanvas(host: CanvasHost): CanvasHandle {
  const docEl = document.documentElement;
  docEl.classList.add('od-canvas');
  document.head.appendChild(h('style', { id: 'od-canvas-style' })).textContent = CSS;
  const pages = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('.od-board-page'));

  let enabled = true;
  let commenting = false;
  let dragged = false;
  const viewOnly = host.role === 'view';
  let board: ClientBoard | undefined;
  let renders: PageRender[] = [];
  let pageId = pages()[0]?.dataset.odPage ?? 'p1';
  const views = new Map<string, { px: number; py: number; k: number }>();
  let selected: string[] = [];
  let editing: string | undefined;
  const undoStack: UndoStep[] = [];
  const redoStack: UndoStep[] = [];
  let busy = Promise.resolve();
  let seen = new Set<string>();

  // ── Chrome ──
  // The canvas's own controls are never content: Comment mode doesn't pick them (data-od-inert).
  const bar = h('div', { class: 'od-cv-bar', role: 'toolbar', 'aria-label': 'Board', 'data-od-inert': '' });
  const btn = (label: string, title: string, on: () => void, extra: Record<string, string> = {}) => {
    const b = h('button', { type: 'button', title, 'aria-label': title, ...extra }, label);
    b.addEventListener('click', () => {
      if (enabled) on();
    });
    bar.appendChild(b);
    return b;
  };
  const sep = () => bar.appendChild(h('span', { class: 'od-cv-sep', role: 'separator' }));
  const pageSelect = h('select', { 'aria-label': 'Page', title: 'Page' });
  pageSelect.addEventListener('change', () => showPage(pageSelect.value));
  const editOnly: HTMLElement[] = [];
  const ed = <T extends HTMLElement>(node: T): T => {
    editOnly.push(node);
    node.classList.add('od-cv-tool');
    return node;
  };
  // Below 760 px the less used tools move into More (openspec polish-board-canvas): `wide` marks them.
  const wide = <T extends HTMLElement>(node: T): T => {
    node.classList.add('od-cv-wide');
    return node;
  };
  ed(btn('+ Note', 'Add a note (N)', () => addAtCentre({ type: 'note', text: '' }, true)));
  const shapeBtn = wide(ed(btn('Shape', 'Add a shape', () => addAtCentre({ type: 'shape', kind: 'rounded', text: '' }, true))));
  const textBtn = wide(ed(btn('Text', 'Add text (T)', () => addAtCentre({ type: 'text', text: 'Text', size: 'large' }, true))));
  const sectionBtn = wide(ed(btn('Section', 'Add a section, or put the selection in one (G)', () => (selected.length ? group() : addAtCentre({ type: 'section', text: 'Section', w: 640, h: 400 }, true)))));
  ed(sep() as HTMLElement);
  // One colour button; the eight colours open under it.
  const colourBtn = ed(btn('', 'Colour (1–8)', () => togglePop('colour'), { class: 'od-cv-sw od-cv-colour', 'aria-haspopup': 'true', 'aria-expanded': 'false' }));
  const swatches = COLOURS.map((c) => {
    const s = h('button', { type: 'button', class: 'od-cv-sw', title: `Colour: ${c}`, 'aria-label': `Colour: ${c}` });
    s.style.background = SWATCH[c];
    s.addEventListener('click', () => {
      if (!enabled) return;
      recolour(c);
      closePop();
    });
    return s;
  });
  const voteBtn = wide(btn('Vote', 'Vote for the selection (V)', () => vote()));
  voteBtn.classList.add('od-cv-tool');
  const delBtn = wide(ed(btn('Delete', 'Delete the selection (Delete)', () => removeSelected())));
  sep();
  const undoBtn = ed(btn('Undo', 'Undo your last change (Ctrl+Z)', () => void undo()));
  const redoBtn = wide(ed(btn('Redo', 'Redo (Ctrl+Shift+Z)', () => void redo())));
  const moreBtn = ed(btn('More', 'More tools', () => togglePop('more'), { class: 'od-cv-more', 'aria-haspopup': 'true', 'aria-expanded': 'false' }));
  ed(sep() as HTMLElement);
  if (viewOnly) voteBtn.classList.remove('od-cv-wide');
  let pop: HTMLElement | undefined;
  let popKind: 'colour' | 'more' | undefined;
  function closePop(): void {
    pop?.remove();
    pop = undefined;
    popKind = undefined;
    colourBtn.setAttribute('aria-expanded', 'false');
    moreBtn.setAttribute('aria-expanded', 'false');
  }
  function togglePop(kind: 'colour' | 'more'): void {
    if (popKind === kind) return closePop();
    closePop();
    const anchor = kind === 'colour' ? colourBtn : moreBtn;
    pop = h('div', { class: `od-cv-pop od-cv-pop-${kind}`, role: 'menu', 'data-od-inert': '' });
    if (kind === 'colour') pop.append(...swatches);
    else
      for (const b of [shapeBtn, textBtn, sectionBtn, voteBtn, delBtn, redoBtn]) {
        if (b.hidden) continue;
        const item = h('button', { type: 'button', role: 'menuitem', title: b.title }, b.textContent ?? '');
        item.disabled = (b as HTMLButtonElement).disabled;
        item.addEventListener('click', () => {
          closePop();
          b.click();
        });
        pop.appendChild(item);
      }
    const r = anchor.getBoundingClientRect();
    pop.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - 220))}px`;
    document.body.appendChild(pop);
    popKind = kind;
    anchor.setAttribute('aria-expanded', 'true');
  }
  document.addEventListener('pointerdown', (ev) => {
    if (pop && !pop.contains(ev.target as Node) && ev.target !== colourBtn && ev.target !== moreBtn) closePop();
  });
  if (viewOnly) for (const node of editOnly) node.hidden = true;
  bar.appendChild(pageSelect);
  bar.appendChild(h('span', { class: 'od-cv-grow' }));
  const zoomBtn = btn('100%', 'Zoom: fit (Shift+1), 100% (Shift+0)', () => fit(), { class: 'od-cv-zoom' });
  const listBtn = btn('List', 'Everything on the board as a list (L)', () => togglePanel('list'), { 'aria-pressed': 'false' });
  btn('?', 'Keyboard shortcuts (?)', () => togglePanel('help'));
  document.body.prepend(bar);
  const layer = h('div', { class: 'od-cv-layer', 'aria-hidden': 'true', 'data-od-inert': '' });
  document.body.appendChild(layer);
  const live = h('div', { class: 'od-cv-sr', 'aria-live': 'polite' });
  document.body.appendChild(live);
  const askBox = h('form', { class: 'od-cv-ask', 'data-od-inert': '' });
  const askLabel = host.askPlaceholder ?? 'Ask your agent about the board or the selection…';
  const askInput = h('input', { type: 'text', placeholder: askLabel, 'aria-label': askLabel.replace(/…$/, '') });
  askBox.append(askInput, h('button', { type: 'submit' }, 'Ask'));
  askBox.addEventListener('submit', (e) => {
    e.preventDefault();
    void ask();
  });
  document.body.appendChild(askBox);
  let panel: HTMLElement | undefined;
  let panelKind: 'list' | 'help' | undefined;

  let toastTimer = 0;
  const toast = (text: string) => {
    document.querySelector('.od-cv-toast')?.remove();
    const t = h('div', { class: 'od-cv-toast', role: 'status', 'data-od-inert': '' }, text);
    document.body.appendChild(t);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.remove(), 3500);
    live.textContent = text;
  };

  // ── Coordinates ──
  const pageEl = () => pages().find((p) => p.dataset.odPage === pageId) ?? pages()[0];
  const renderOf = () => renders.find((r) => r.id === pageId);
  const boundsOf = () => renderOf()?.bounds ?? { x: 0, y: 0, w: Number(pageEl()?.dataset.w ?? 1000), h: Number(pageEl()?.dataset.h ?? 800) };
  const view = () => {
    let v = views.get(pageId);
    if (!v) {
      v = { px: 0, py: 0, k: 1 };
      views.set(pageId, v);
      fit(false);
    }
    return v;
  };
  /** Board coordinates of a client point. */
  const toBoard = (cx: number, cy: number) => {
    const r = pageEl().getBoundingClientRect();
    const v = view();
    const b = boundsOf();
    return { x: (cx - r.left - v.px) / v.k + b.x, y: (cy - r.top - v.py) / v.k + b.y };
  };
  /** Client coordinates (relative to the layer) of a board point. */
  const toLayer = (x: number, y: number) => {
    const v = view();
    const b = boundsOf();
    return { x: (x - b.x) * v.k + v.px, y: (y - b.y) * v.k + v.py };
  };
  const applyView = () => {
    const p = pageEl();
    if (!p) return;
    const v = view();
    const s = p.querySelector<HTMLElement>('.od-scale');
    if (s) s.style.transform = `translate(${v.px}px,${v.py}px) scale(${v.k})`;
    zoomBtn.textContent = `${Math.round(v.k * 100)}%`;
    drawLayer();
    reportView();
  };
  function fit(apply = true): void {
    const p = pageEl();
    if (!p) return;
    const b = boundsOf();
    const r = p.getBoundingClientRect();
    const k = Math.max(0.1, Math.min(1.5, Math.min((r.width - 40) / b.w, (r.height - 100) / b.h)));
    views.set(pageId, { k, px: (r.width - b.w * k) / 2, py: Math.max(20, (r.height - 70 - b.h * k) / 2) });
    if (apply) applyView();
  }
  const zoomAt = (factor: number, cx: number, cy: number) => {
    const v = view();
    const r = pageEl().getBoundingClientRect();
    const k = Math.max(0.1, Math.min(4, v.k * factor));
    const ox = cx - r.left;
    const oy = cy - r.top;
    v.px = ox - ((ox - v.px) * k) / v.k;
    v.py = oy - ((oy - v.py) * k) / v.k;
    v.k = k;
    applyView();
  };

  // ── Board state ──
  const el = (id: string) => board?.elements.find((e) => e.id === id);
  const domOf = (id: string) => pageEl()?.querySelector<HTMLElement | SVGElement>(`[data-od-el="${CSS_escape(id)}"]`) ?? null;

  function adopt(reply: BoardReply): void {
    if (!reply.board || !reply.pages) return;
    const before = new Set(board?.elements.map((e) => e.id) ?? []);
    const first = !board;
    board = reply.board;
    renders = reply.pages;
    for (const r of renders) {
      let p = pages().find((x) => x.dataset.odPage === r.id);
      if (!p) {
        p = h('div', { class: 'od-board-page', 'data-od-page': r.id });
        p.appendChild(h('div', { class: 'od-scale' }));
        document.body.insertBefore(p, layer);
      }
      p.dataset.w = String(r.bounds.w);
      p.dataset.h = String(r.bounds.h);
      const s = p.querySelector<HTMLElement>('.od-scale')!;
      s.style.width = `${r.bounds.w}px`;
      s.style.height = `${r.bounds.h}px`;
      s.innerHTML = r.html;
    }
    for (const p of pages()) if (!renders.some((r) => r.id === p.dataset.odPage)) p.remove();
    if (!renders.some((r) => r.id === pageId)) pageId = renders[0]?.id ?? pageId;
    // Elements arrive focusable and labelled; new ones fade in.
    for (const node of Array.from(document.querySelectorAll<HTMLElement>('.od-board-page [data-od-el]'))) {
      const id = node.dataset.odEl!;
      const e = el(id);
      if (!e) continue;
      if (node instanceof HTMLElement) {
        node.tabIndex = 0;
        node.setAttribute('role', 'group');
        node.setAttribute('aria-label', `${e.type}${words(e) ? `: ${words(e).slice(0, 120)}` : ''}`);
      }
      if (!first && !before.has(id) && !seen.has(id)) node.classList.add('od-new');
    }
    seen = new Set(board.elements.map((e) => e.id));
    selected = selected.filter((id) => el(id));
    pageSelect.innerHTML = '';
    for (const p of board.pages) pageSelect.appendChild(h('option', { value: p.id }, p.name));
    pageSelect.value = pageId;
    pageSelect.hidden = board.pages.length < 2;
    showPage(pageId);
    if (panelKind === 'list') renderList();
  }

  function showPage(id: string): void {
    pageId = id;
    for (const p of pages()) p.classList.toggle('od-active', p.dataset.odPage === id);
    selected = selected.filter((s) => el(s)?.page === id);
    applyView();
    markSelection();
  }

  const request = (r: BoardRequest): Promise<BoardReply> => host.send(r);

  /** Sends ops one batch at a time; a refused batch takes the server's state and says who changed it. */
  function send(ops: Op[], step?: UndoStep | ((reply: Extract<BoardReply, { ok: true }>) => UndoStep | undefined)): Promise<Extract<BoardReply, { ok: true }> | undefined> {
    const run = busy.then(async () => {
      if (!ops.length) return undefined;
      if (viewOnly && !ops.every(viewerMayDo)) {
        toast('This is a view link: you can vote and comment. Editing needs the edit link.');
        return undefined;
      }
      let reply: BoardReply;
      try {
        reply = await request({ kind: 'ops', ops });
      } catch (err) {
        toast(`Not saved: ${err instanceof Error ? err.message : String(err)}`);
        void reload();
        return undefined;
      }
      adopt(reply);
      if (!reply.ok) {
        toast(reply.staleBy ? `Updated by ${reply.staleBy}: your change wasn't applied. Try again.` : `Not saved: ${reply.errors.join(' ')}`);
        return undefined;
      }
      const s = typeof step === 'function' ? step(reply) : step;
      if (s) {
        undoStack.push(s);
        if (undoStack.length > 100) undoStack.shift();
        redoStack.length = 0;
      }
      updateButtons();
      return reply;
    });
    busy = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function reload(): Promise<void> {
    try {
      const reply = await request({ kind: 'load' });
      if (reply.ok) adopt(reply);
      else toast(reply.errors.join(' '));
    } catch {
      /* the next poll tries again */
    }
  }

  // Following other people's and the agent's changes.
  let pollTimer = 0;
  const poll = async () => {
    window.clearTimeout(pollTimer);
    if (document.visibilityState === 'visible' && board && !editing && !dragging) {
      await busy;
      try {
        const reply = await request({ kind: 'since', version: board.version });
        if (reply.ok && reply.board) {
          const fresh = reply.changed;
          adopt(reply);
          if (fresh) live.textContent = 'The board was updated.';
        }
      } catch {
        /* keep polling */
      }
    }
    pollTimer = window.setTimeout(() => void poll(), BOARD_POLL_MS);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void poll();
  });

  // ── Selection and overlays ──
  function markSelection(): void {
    document.querySelectorAll('.od-sel').forEach((n) => n.classList.remove('od-sel'));
    for (const id of selected) domOf(id)?.classList.add('od-sel');
    drawLayer();
    updateButtons();
    reportView();
  }
  function select(ids: string[]): void {
    selected = ids;
    markSelection();
    if (ids.length === 1) {
      const e = el(ids[0]);
      if (e) live.textContent = `Selected ${e.type}${words(e) ? `: ${words(e).slice(0, 80)}` : ''}`;
    } else if (ids.length) live.textContent = `${ids.length} selected`;
  }
  function updateButtons(): void {
    const any = selected.length > 0;
    for (const s of swatches) s.disabled = !any;
    colourBtn.disabled = !any;
    const first = selected.length ? el(selected[0]) : undefined;
    colourBtn.style.background = typeof first?.color === 'string' && SWATCH[first.color] ? SWATCH[first.color] : 'conic-gradient(#fff3a8 0 25%,#ffd1dc 0 50%,#cfe3ff 0 75%,#cdeccf 0)';
    voteBtn.disabled = !any;
    delBtn.disabled = !any;
    undoBtn.disabled = !undoStack.length;
    redoBtn.disabled = !redoStack.length;
  }

  function drawLayer(): void {
    layer.innerHTML = '';
    if (!board) return;
    const v = view();
    for (const c of board.claims) {
      if (c.by === 'person') continue;
      let r = c.region && (c.region.page ?? pageId) === pageId ? c.region : undefined;
      if (!r && c.ids?.length) {
        const els = c.ids.map(el).filter((e): e is ClientElement => !!e && e.page === pageId && e.x !== undefined);
        if (els.length) {
          const x = Math.min(...els.map((e) => e.x!));
          const y = Math.min(...els.map((e) => e.y!));
          r = { x, y, w: Math.max(...els.map((e) => e.x! + (e.w ?? 0))) - x, h: Math.max(...els.map((e) => e.y! + (e.h ?? 0))) - y };
        }
      }
      if (!r) continue;
      const p = toLayer(r.x - 8, r.y - 8);
      const box = h('div', { class: 'od-cv-claim' });
      Object.assign(box.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${(r.w + 16) * v.k}px`, height: `${(r.h + 16) * v.k}px` });
      box.appendChild(h('span', {}, `${c.by === 'agent' ? 'Agent' : c.by}${c.label ? `: ${c.label}` : ''}`));
      layer.appendChild(box);
    }
    if (selected.length === 1 && enabled && !viewOnly && !commenting) {
      const e = el(selected[0]);
      if (e && MOVABLE.has(e.type) && e.x !== undefined && e.w !== undefined) {
        const br = toLayer(e.x + (e.w ?? 0), (e.y ?? 0) + (e.h ?? 0));
        const handle = h('div', { class: 'od-cv-handle', title: 'Resize' });
        Object.assign(handle.style, { left: `${br.x - 6}px`, top: `${br.y - 6}px` });
        handle.addEventListener('pointerdown', (ev) => startResize(ev, e));
        layer.appendChild(handle);
        const mid = toLayer(e.x + (e.w ?? 0), (e.y ?? 0) + (e.h ?? 0) / 2);
        const link = h('div', { class: 'od-cv-link', title: 'Drag to another element to connect' });
        Object.assign(link.style, { left: `${mid.x + 6}px`, top: `${mid.y - 8}px` });
        link.addEventListener('pointerdown', (ev) => startConnect(ev, e));
        layer.appendChild(link);
      }
    }
  }

  // View reporting: at most twice a second, only on change.
  let viewTimer = 0;
  let lastView = '';
  function reportView(): void {
    if (!board) return;
    window.clearTimeout(viewTimer);
    viewTimer = window.setTimeout(() => {
      const p = pageEl();
      if (!p) return;
      const r = p.getBoundingClientRect();
      const a = toBoard(r.left, r.top);
      const b = toBoard(r.right, r.bottom);
      const report = { selected, editing, page: pageId, viewport: { x: Math.round(a.x), y: Math.round(a.y), w: Math.round(b.x - a.x), h: Math.round(b.y - a.y) } };
      const key = JSON.stringify(report);
      if (key === lastView) return;
      lastView = key;
      void request({ kind: 'view', view: report }).catch(() => undefined);
    }, 500);
  }

  // ── Pointer ──
  let dragging = false;
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { d: number } | undefined;

  function targetId(t: EventTarget | null): string | undefined {
    const node = (t as Element | null)?.closest?.('[data-od-el],[data-od-label-for]');
    if (!node || (node as Element).closest('.od-sketch-screen iframe')) return undefined;
    // An arrow's label stands for its arrow.
    return node.getAttribute('data-od-el') ?? node.getAttribute('data-od-label-for') ?? undefined;
  }

  const anchorOf = (e: ClientElement): BoardAnchor => {
    const text = words(e).replace(/\s+/g, ' ').trim().slice(0, 120);
    return { elementId: e.id, type: e.type, page: e.page, ...(text ? { text } : {}) };
  };

  function hitTest(cx: number, cy: number): CanvasHit | undefined {
    const p = pageEl();
    if (!p) return undefined;
    const r = p.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return undefined;
    // Topmost first: a note over its section, an arrow's stroke (its hit path) over the page.
    for (const n of document.elementsFromPoint(cx, cy)) {
      if (n.closest('[data-od-inert]')) return undefined;
      if (!p.contains(n)) continue;
      const id = targetId(n);
      const e = id ? el(id) : undefined;
      const node = id ? domOf(id) : null;
      if (e && node) return { node, anchor: anchorOf(e) };
    }
    const b = toBoard(cx, cy);
    return { node: p, anchor: { page: pageId, x: Math.round(b.x), y: Math.round(b.y) } };
  }

  function onPointerDown(ev: PointerEvent): void {
    if (!enabled || ev.button > 0 || editing) return;
    const p = pageEl();
    if (!p || !p.contains(ev.target as Node)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
      return;
    }
    const id = commenting ? undefined : targetId(ev.target);
    const start = { x: ev.clientX, y: ev.clientY };
    dragged = false;
    if (!id) {
      if (ev.shiftKey) return startBoxSelect(ev);
      // Empty board (or anywhere, in Comment mode): pan.
      if (!ev.shiftKey && !commenting) select([]);
      const v = view();
      const origin = { px: v.px, py: v.py };
      p.classList.add('od-panning');
      const move = (e: PointerEvent) => {
        if (pinch) return;
        if (!dragged && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return;
        dragged = true;
        v.px = origin.px + e.clientX - start.x;
        v.py = origin.py + e.clientY - start.y;
        applyView();
      };
      const up = () => {
        p.classList.remove('od-panning');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      return;
    }
    const e = el(id);
    if (!e) return;
    if (ev.shiftKey) {
      select(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
      return;
    }
    if (!selected.includes(id)) select([id]);
    if (viewOnly) return;
    const ids = selected.filter((s) => MOVABLE.has(el(s)?.type ?? '') && !el(s)?.locked);
    if (!ids.length) return;
    const k = view().k;
    const nodes = ids.map((s) => ({ id: s, node: domOf(s) as HTMLElement | null, x: el(s)!.x ?? 0, y: el(s)!.y ?? 0 }));
    let moved = false;
    const move = (m: PointerEvent) => {
      if (pinch) return;
      const dx = (m.clientX - start.x) / k;
      const dy = (m.clientY - start.y) / k;
      if (!moved && Math.hypot(dx * k, dy * k) < 4) return;
      moved = true;
      dragging = true;
      for (const n of nodes) {
        if (!n.node || !(n.node instanceof HTMLElement)) continue;
        n.node.style.left = `${n.x + dx}px`;
        n.node.style.top = `${n.y + dy}px`;
      }
      layer.innerHTML = '';
    };
    const up = (m: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      dragging = false;
      if (!moved) return;
      const dx = Math.round((m.clientX - start.x) / k);
      const dy = Math.round((m.clientY - start.y) / k);
      // Moving a section moves what is in it; don't move those twice.
      const top = ids.filter((s) => !ids.includes(String(el(s)?.section ?? '')));
      void moveBy(top, dx, dy);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startBoxSelect(ev: PointerEvent): void {
    const a = toBoard(ev.clientX, ev.clientY);
    const box = h('div', { class: 'od-cv-box' });
    layer.appendChild(box);
    const lr = layer.getBoundingClientRect();
    const move = (m: PointerEvent) => {
      Object.assign(box.style, { left: `${Math.min(ev.clientX, m.clientX) - lr.left}px`, top: `${Math.min(ev.clientY, m.clientY) - lr.top}px`, width: `${Math.abs(m.clientX - ev.clientX)}px`, height: `${Math.abs(m.clientY - ev.clientY)}px` });
    };
    const up = (m: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      const b = toBoard(m.clientX, m.clientY);
      const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
      const inside = (board?.elements ?? []).filter((e) => e.page === pageId && e.x !== undefined && e.x >= x0 && (e.y ?? 0) >= y0 && e.x + (e.w ?? 0) <= x1 && (e.y ?? 0) + (e.h ?? 0) <= y1);
      select([...new Set([...selected, ...inside.map((e) => e.id)])]);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startResize(ev: PointerEvent, e: ClientElement): void {
    ev.stopPropagation();
    ev.preventDefault();
    const k = view().k;
    const node = domOf(e.id) as HTMLElement | null;
    const w0 = e.w ?? 100;
    const h0 = e.h ?? 60;
    let w = w0;
    let hh = h0;
    const move = (m: PointerEvent) => {
      w = Math.max(40, Math.round(w0 + (m.clientX - ev.clientX) / k));
      hh = Math.max(30, Math.round(h0 + (m.clientY - ev.clientY) / k));
      if (node) {
        node.style.width = `${w}px`;
        node.style.height = `${hh}px`;
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (w !== w0 || hh !== h0) void update(e.id, { w, h: hh }, 'Resize');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startConnect(ev: PointerEvent, from: ClientElement): void {
    ev.stopPropagation();
    ev.preventDefault();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'od-cv-line');
    svg.setAttribute('width', '1');
    svg.setAttribute('height', '1');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('stroke', '#3b6fe0');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-dasharray', '5 4');
    svg.appendChild(line);
    layer.appendChild(svg);
    const lr = layer.getBoundingClientRect();
    const a = toLayer((from.x ?? 0) + (from.w ?? 0), (from.y ?? 0) + (from.h ?? 0) / 2);
    line.setAttribute('x1', String(a.x));
    line.setAttribute('y1', String(a.y));
    const move = (m: PointerEvent) => {
      line.setAttribute('x2', String(m.clientX - lr.left));
      line.setAttribute('y2', String(m.clientY - lr.top));
    };
    const up = (m: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      svg.remove();
      const hit = document.elementsFromPoint(m.clientX, m.clientY).map((n) => targetId(n)).find((id) => id && id !== from.id && el(id)?.type !== 'arrow');
      if (!hit) return void drawLayer();
      void add([{ type: 'arrow', from: from.id, to: hit }], 'Connect');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onPointerMove(ev: PointerEvent): void {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.d > 0) zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch.d = d;
    }
  }
  function onPointerUp(ev: PointerEvent): void {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = undefined;
  }

  function onWheel(ev: WheelEvent): void {
    if (!pageEl()?.contains(ev.target as Node)) return;
    ev.preventDefault();
    if (ev.ctrlKey || ev.metaKey) zoomAt(Math.exp(-ev.deltaY / 300), ev.clientX, ev.clientY);
    else {
      const v = view();
      v.px -= ev.deltaX;
      v.py -= ev.deltaY;
      applyView();
    }
  }

  function onDoubleClick(ev: MouseEvent): void {
    if (!enabled || viewOnly || commenting || !pageEl()?.contains(ev.target as Node)) return;
    const id = targetId(ev.target);
    if (id && TEXT_TYPES.has(el(id)?.type ?? '')) return editText(id);
    if (!id) {
      const p = toBoard(ev.clientX, ev.clientY);
      void add([{ type: 'note', text: '', x: Math.round(p.x - 80), y: Math.round(p.y - 50) }], 'Add note', true);
    }
  }

  // ── Edits ──
  function centre(): { x: number; y: number } {
    const r = pageEl().getBoundingClientRect();
    return toBoard(r.left + r.width / 2, r.top + r.height / 2);
  }

  function addAtCentre(element: Op, edit = false): void {
    const c = centre();
    const w = typeof element.w === 'number' ? element.w : 160;
    const hh = typeof element.h === 'number' ? element.h : 100;
    void add([{ ...element, x: Math.round(c.x - w / 2), y: Math.round(c.y - hh / 2) }], `Add ${String(element.type)}`, edit);
  }

  async function add(elements: Op[], label: string, edit = false): Promise<void> {
    const reply = await send(
      elements.map((element) => ({ op: 'add', element: { page: pageId, ...element } })),
      (r) => {
        const ids = r.added ?? [];
        const revs = Object.fromEntries(ids.map((id) => [id, r.board?.elements.find((e) => e.id === id)?.rev ?? 1]));
        const snapshot = ids.map((id) => r.board?.elements.find((e) => e.id === id)).filter((e): e is ClientElement => !!e);
        return stepFor(label, 'add', { ids, revs, removed: snapshot });
      },
    );
    const id = reply?.added?.find((a) => el(a)?.type !== 'arrow');
    if (id) {
      select([id]);
      if (edit && TEXT_TYPES.has(el(id)?.type ?? '')) editText(id);
    }
  }

  function stepFor(label: string, kind: StepKind, data: StepData): UndoStep {
    return { label, kind, data };
  }

  async function moveBy(ids: string[], dx: number, dy: number): Promise<void> {
    if (!ids.length || (!dx && !dy)) return;
    await send(
      ids.map((id) => ({ op: 'move', id, rev: el(id)?.rev, dx, dy })),
      (r) => stepFor('Move', 'move', { ids, dx, dy, revs: Object.fromEntries(ids.map((id) => [id, r.board?.elements.find((e) => e.id === id)?.rev ?? 0])) }),
    );
  }

  async function update(id: string, set: Record<string, unknown>, label: string): Promise<void> {
    const e = el(id);
    if (!e) return;
    const before: Record<string, unknown> = {};
    for (const k of Object.keys(set)) before[k] = e[k];
    await send([{ op: 'update', id, rev: e.rev, set }], (r) =>
      stepFor(label, 'update', { ids: [id], before: { [id]: before }, after: { [id]: set }, revs: { [id]: r.board?.elements.find((x) => x.id === id)?.rev ?? 0 } }),
    );
  }

  function recolour(colour: string): void {
    const ids = selected.filter((id) => ['note', 'shape', 'section', 'text', 'arrow'].includes(el(id)?.type ?? ''));
    if (!ids.length) return;
    const before = Object.fromEntries(ids.map((id) => [id, { color: el(id)?.color }]));
    void send(
      ids.map((id) => ({ op: 'update', id, rev: el(id)?.rev, set: { color: colour } })),
      (r) => stepFor('Colour', 'update', { ids, before, after: Object.fromEntries(ids.map((id) => [id, { color: colour }])), revs: Object.fromEntries(ids.map((id) => [id, r.board?.elements.find((e) => e.id === id)?.rev ?? 0])) }),
    );
  }

  function vote(): void {
    const ids = selected.filter((id) => el(id)?.type !== 'arrow' && el(id)?.type !== 'vote');
    if (ids.length) void add(ids.map((on) => ({ type: 'vote', on })), 'Vote');
  }

  function removeSelected(): void {
    const ids = selected.filter((id) => !el(id)?.locked);
    if (!ids.length) return;
    // Arrows attached go with them; keep them for undo too.
    const gone = new Set(ids);
    const removed = (board?.elements ?? []).filter((e) => gone.has(e.id) || (e.type === 'arrow' && (gone.has(String(e.from)) || gone.has(String(e.to)))) || (e.type === 'vote' && gone.has(String(e.on))));
    selected = [];
    void send(
      ids.map((id) => ({ op: 'remove', id, rev: el(id)?.rev })),
      stepFor('Delete', 'remove', { ids, revs: {}, removed }),
    );
  }

  function group(): void {
    const ids = selected.filter((id) => el(id)?.type !== 'arrow' && el(id)?.type !== 'vote');
    if (!ids.length) return;
    void send([{ op: 'group', ids, title: 'Group' }]).then((r) => {
      const s = r?.added?.find((id) => el(id)?.type === 'section');
      if (s) {
        select([s]);
        editText(s);
      }
    });
  }

  async function travel(from: UndoStep[], to: UndoStep[]): Promise<void> {
    const step = from.pop();
    if (!step || !board) return updateButtons();
    await busy;
    const ops = inverseOps(step.kind, board!, step.data);
    if (!ops) {
      toast(`Skipped "${step.label}": it was changed since.`);
      return updateButtons();
    }
    const r = await send(ops);
    if (r?.board) to.push(reverseStep(step, r.board));
    updateButtons();
  }
  const undo = () => travel(undoStack, redoStack);
  const redo = () => travel(redoStack, undoStack);

  function editText(id: string): void {
    const e = el(id);
    const node = domOf(id) as HTMLElement | null;
    if (!e || !node || e.locked) return;
    editing = id;
    reportView();
    const v = view();
    const ta = h('textarea', { class: 'od-cv-edit', 'data-od-inert': '', 'aria-label': `Edit ${e.type}` });
    ta.value = typeof e.text === 'string' ? e.text : '';
    // The editor sits exactly over the element, at the zoom, in its colours (openspec polish-board-canvas).
    const words = node.querySelector<HTMLElement>('.od-words, .od-section-title') ?? node;
    const cs = getComputedStyle(words);
    const fontPx = parseFloat(cs.fontSize) || 16;
    const box = node.getBoundingClientRect();
    const lr = layer.getBoundingClientRect();
    const size = Math.max(11, fontPx * v.k);
    const fill = typeof e.color === 'string' && SWATCH[e.color] ? SWATCH[e.color] : e.type === 'note' ? SWATCH.yellow : e.type === 'section' ? '#f6f6f4' : '#ffffff';
    Object.assign(ta.style, {
      left: `${box.left - lr.left}px`,
      top: `${box.top - lr.top}px`,
      width: `${Math.max(box.width, 60)}px`,
      height: `${Math.max(e.type === 'section' ? size * 2 : box.height, size * 2.2)}px`,
      fontSize: `${size}px`,
      fontFamily: cs.fontFamily,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      textAlign: e.type === 'note' || e.type === 'section' ? 'left' : cs.textAlign,
      padding: `${Math.max(2, 10 * v.k)}px`,
      background: fill,
    });
    layer.appendChild(ta);
    ta.focus();
    ta.select();
    let done = false;
    const finish = (save: boolean) => {
      if (done) return;
      done = true;
      editing = undefined;
      const text = ta.value;
      ta.remove();
      if (save && text !== (e.text ?? '')) void update(id, { text }, 'Edit text');
      else if (!text && !e.text && e.type === 'note') void send([{ op: 'remove', id, rev: e.rev }]);
      drawLayer();
      reportView();
      (domOf(id) as HTMLElement | null)?.focus?.();
    };
    ta.addEventListener('keydown', (k) => {
      k.stopPropagation();
      if (k.key === 'Escape') finish(false);
      else if (k.key === 'Enter' && (k.metaKey || k.ctrlKey || e.type === 'section')) {
        k.preventDefault();
        finish(true);
      }
    });
    ta.addEventListener('blur', () => finish(true));
  }

  async function ask(): Promise<void> {
    const text = askInput.value.trim();
    if (!text) return;
    askInput.value = '';
    try {
      const handled = host.ask ? await host.ask(text, selected) : undefined;
      if (handled) return toast(handled);
      const reply = await request({ kind: 'ask', text, selected });
      toast(reply.ok ? reply.message ?? 'Sent.' : reply.errors.join(' '));
    } catch (err) {
      toast(`Not sent: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // ── Panels ──
  function togglePanel(kind: 'list' | 'help'): void {
    if (panel && panelKind === kind) {
      panel.remove();
      panel = undefined;
      panelKind = undefined;
      listBtn.setAttribute('aria-pressed', 'false');
      return;
    }
    panel?.remove();
    panel = h('div', { class: 'od-cv-panel', 'data-od-inert': '', role: 'dialog', 'aria-label': kind === 'list' ? 'Board as a list' : 'Keyboard shortcuts' });
    panelKind = kind;
    listBtn.setAttribute('aria-pressed', String(kind === 'list'));
    document.body.appendChild(panel);
    if (kind === 'list') renderList();
    else {
      panel.appendChild(h('h2', {}, 'Keyboard shortcuts'));
      const dl = h('dl');
      for (const [k, d] of [
        ['N', 'New note in the middle'],
        ['T', 'New text'],
        ['G', 'Put the selection in a section'],
        ['Enter', 'Edit the selected element'],
        ['Ctrl+Enter', 'Finish editing'],
        ['Esc', 'Cancel editing, clear the selection'],
        ['Arrows', 'Move the selection (Shift: further)'],
        ['Delete', 'Delete the selection'],
        ['V', 'Vote for the selection'],
        ['1–8', 'Colour the selection'],
        ['Ctrl+Z', 'Undo your last change'],
        ['Ctrl+Shift+Z', 'Redo'],
        ['Tab', 'Next element'],
        ['L', 'The board as a list'],
        ['Shift+1', 'Fit the board'],
        ['Shift+0', '100%'],
        ['Ctrl+wheel, pinch', 'Zoom'],
        ['Drag the background', 'Pan; Shift+drag selects a box'],
        ['Double-click', 'Edit, or add a note on empty board'],
        ['Comment mode', 'Click an element, or an empty spot, to comment; drag to pan'],
      ]) {
        dl.append(h('dt', {}, k), h('dd', {}, d));
      }
      panel.appendChild(dl);
    }
    panel.querySelector<HTMLElement>('button')?.focus();
  }

  function renderList(): void {
    if (!panel || !board) return;
    panel.innerHTML = '';
    panel.appendChild(h('h2', {}, board.title));
    const onPage = board.elements.filter((e) => e.page === pageId && e.type !== 'arrow' && e.type !== 'vote');
    const item = (e: ClientElement) => {
      const li = h('li');
      const votes = board!.elements.filter((v) => v.type === 'vote' && v.on === e.id).length;
      const b = h('button', { type: 'button' }, `${e.type === 'section' ? '▸ ' : ''}${words(e) || e.type}${votes ? ` (${votes} vote${votes === 1 ? '' : 's'})` : ''}`);
      b.addEventListener('click', () => {
        if (!commenting) select([e.id]);
        centreOn(e);
        (domOf(e.id) as HTMLElement | null)?.focus?.();
      });
      li.appendChild(b);
      return li;
    };
    const ul = h('ul');
    const top = listOrder(onPage.filter((e) => !e.section || !el(String(e.section))));
    for (const e of top) {
      const li = item(e);
      if (e.type === 'section') {
        const inner = h('ul');
        for (const m of listOrder(onPage.filter((x) => x.section === e.id))) inner.appendChild(item(m));
        li.appendChild(inner);
      }
      ul.appendChild(li);
    }
    panel.appendChild(ul);
    const arrows = board.elements.filter((e) => e.page === pageId && e.type === 'arrow' && typeof e.from === 'string' && typeof e.to === 'string');
    if (arrows.length) {
      panel.appendChild(h('h2', {}, 'Connections'));
      const al = h('ul');
      for (const a of arrows) {
        const f = el(String(a.from));
        const t = el(String(a.to));
        al.appendChild(h('li', {}, `${f ? words(f) || f.type : '?'} → ${t ? words(t) || t.type : '?'}${a.label ? ` (${String(a.label)})` : ''}`));
      }
      panel.appendChild(al);
    }
  }

  function centreOn(e: ClientElement): void {
    const p = pageEl();
    if (!p || e.x === undefined) return;
    const r = p.getBoundingClientRect();
    const v = view();
    const b = boundsOf();
    v.px = r.width / 2 - ((e.x + (e.w ?? 0) / 2) - b.x) * v.k;
    v.py = r.height / 2 - (((e.y ?? 0) + (e.h ?? 0) / 2) - b.y) * v.k;
    applyView();
  }

  // ── Keyboard ──
  function onKey(ev: KeyboardEvent): void {
    if (!enabled || editing) return;
    const t = ev.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const mod = ev.ctrlKey || ev.metaKey;
    const k = ev.key;
    if (viewOnly && (mod || !VIEW_KEYS.has(k))) return;
    if (commenting && (mod || !COMMENT_KEYS.has(k))) return;
    if (mod && (k === 'z' || k === 'Z')) {
      void (ev.shiftKey ? redo() : undo());
    } else if (mod && (k === 'y' || k === 'Y')) {
      void redo();
    } else if (mod) {
      return;
    } else if (k === 'Escape') {
      if (panel) togglePanel(panelKind!);
      else select([]);
    } else if (k === 'Delete' || k === 'Backspace') {
      removeSelected();
    } else if (k === 'Enter' && selected.length === 1) {
      editText(selected[0]);
    } else if (k.startsWith('Arrow') && selected.length) {
      const step = ev.shiftKey ? 32 : 8;
      const dx = k === 'ArrowLeft' ? -step : k === 'ArrowRight' ? step : 0;
      const dy = k === 'ArrowUp' ? -step : k === 'ArrowDown' ? step : 0;
      void moveBy(selected.filter((s) => MOVABLE.has(el(s)?.type ?? '')), dx, dy);
    } else if (k === 'n' || k === 'N') addAtCentre({ type: 'note', text: '' }, true);
    else if (k === 't' || k === 'T') addAtCentre({ type: 'text', text: 'Text', size: 'large' }, true);
    else if (k === 'g' || k === 'G') group();
    else if (k === 'v' || k === 'V') vote();
    else if (k === 'l' || k === 'L') togglePanel('list');
    else if (k === '?') togglePanel('help');
    else if (k === '!' || (ev.shiftKey && k === '1')) fit();
    else if (k === ')' || (ev.shiftKey && k === '0')) {
      const v = view();
      const r = pageEl().getBoundingClientRect();
      zoomAt(1 / v.k, r.left + r.width / 2, r.top + r.height / 2);
    } else if (/^[1-8]$/.test(k) && selected.length) recolour(COLOURS[Number(k) - 1]);
    else return;
    ev.preventDefault();
  }

  // Focus follows Tab through elements; focusing one selects it.
  document.addEventListener('focusin', (ev) => {
    const id = targetId(ev.target);
    if (id && enabled && !commenting && !selected.includes(id) && !editing) select([id]);
  });

  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);
  document.addEventListener('dblclick', onDoubleClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('wheel', onWheel, { passive: false });
  // Links on link cards open in a new tab only with a modifier; a plain click selects.
  document.addEventListener(
    'click',
    (ev) => {
      if (!enabled) return;
      const a = (ev.target as Element | null)?.closest?.('.od-board-page a');
      if (a && !(ev.metaKey || ev.ctrlKey)) ev.preventDefault();
    },
    true,
  );
  window.addEventListener('resize', () => applyView());

  showPage(pageId);
  updateButtons();
  void reload().then(() => {
    fit();
    void poll();
  });

  return {
    setEnabled(on: boolean) {
      enabled = on;
      bar.style.opacity = on ? '' : '.5';
      askBox.hidden = !on || commenting;
      if (!on) select([]);
    },
    setCommenting(on: boolean) {
      if (commenting === on) return;
      commenting = on;
      docEl.classList.toggle('od-commenting', on);
      closePop();
      askBox.hidden = on || !enabled;
      if (on) {
        // An open text edit is saved, as a click elsewhere would.
        document.querySelector<HTMLElement>('.od-cv-edit')?.blur();
        select([]);
      } else drawLayer();
    },
    hitTest,
    hitFor(id: string) {
      const e = el(id);
      const node = domOf(id);
      return e && node ? { node, anchor: anchorOf(e) } : undefined;
    },
    tookDrag() {
      const was = dragged;
      dragged = false;
      return was;
    },
    locate(anchor: BoardAnchor) {
      if (anchor.elementId) {
        const e = el(anchor.elementId);
        if (!e) return board ? undefined : null;
        return e.page === pageId ? domOf(e.id) : null;
      }
      if (typeof anchor.x !== 'number' || typeof anchor.y !== 'number') return undefined;
      if ((anchor.page ?? pageId) !== pageId) return board?.pages.some((pg) => pg.id === anchor.page) ? null : undefined;
      const r = pageEl().getBoundingClientRect();
      const pt = toLayer(anchor.x, anchor.y);
      return { x: pt.x + r.left, y: pt.y + r.top };
    },
    refresh() {
      // Through the poll, so a refresh never re-renders under a text edit or a drag.
      if (board) void poll();
      else void reload();
    },
    page: () => pageId,
    selection: () => [...selected],
    toBoard,
    toClient(x: number, y: number) {
      const r = pageEl().getBoundingClientRect();
      const p = toLayer(x, y);
      return { x: p.x + r.left, y: p.y + r.top };
    },
  };
}

/** Keys a view link keeps: selection, votes, panels and zoom. */
const VIEW_KEYS = new Set(['Escape', 'v', 'V', 'l', 'L', '?', '!', ')', 'Tab']);
/** Keys Comment mode keeps: zoom, the list and help (openspec fix-board-comment-picking). */
const COMMENT_KEYS = new Set(['l', 'L', '?', '!', ')']);
function CSS_escape(s: string): string {
  return s.replace(/["\\]/g, '\\$&');
}
