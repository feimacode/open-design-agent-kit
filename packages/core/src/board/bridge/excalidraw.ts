// Excalidraw files (.excalidraw) in and out (openspec add-board-bridge).
// Format: { type: "excalidraw", version: 2, elements: [...], appState, files }.
// Excalidraw has no sections or notes: a section becomes a frame, a note a
// filled rectangle with its words bound inside.
import { routeArrow } from '../geometry';
import { elementFontPx, type Board, type BoardElementBase } from '../schema';
import { exportId, fillHex, inkHex, nearestFill, nearestInk, pageElements, plain, sizeName, tableText, type ExportResult, type ImportResult, type ImportedElement, type NotCarried } from './common';

type Ex = Record<string, unknown> & { id: string; type: string };

let seed = 1;
function base(id: string, type: string, x: number, y: number, w: number, h: number, extra: Record<string, unknown> = {}): Ex {
  seed = (seed * 48271) % 2147483647;
  return {
    id,
    type,
    x,
    y,
    width: w,
    height: h,
    angle: 0,
    strokeColor: '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed,
    version: 1,
    versionNonce: seed,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    ...extra,
  };
}

function textEl(id: string, text: string, x: number, y: number, w: number, h: number, fontSize: number, extra: Record<string, unknown> = {}): Ex {
  return base(id, 'text', x, y, w, h, {
    text,
    originalText: text,
    fontSize,
    fontFamily: 5,
    textAlign: 'center',
    verticalAlign: 'middle',
    containerId: null,
    lineHeight: 1.25,
    autoResize: true,
    ...extra,
  });
}

const SHAPE_TYPE: Record<string, string> = { rect: 'rectangle', rounded: 'rectangle', pill: 'rectangle', ellipse: 'ellipse', diamond: 'diamond' };

export function boardToExcalidraw(board: Board, page?: string): ExportResult {
  const { els, votes } = pageElements(board, page);
  const notCarried: NotCarried[] = [];
  const out: Ex[] = [];
  const files: Record<string, unknown> = {};
  const exId = new Map(els.map((e) => [e.id, exportId('od-', e.id)]));
  const bound = new Map<string, Array<{ id: string; type: string }>>();
  const bind = (target: string, id: string, type: string) => {
    const list = bound.get(target) ?? [];
    list.push({ id, type });
    bound.set(target, list);
  };
  const frameOf = (e: BoardElementBase) => (typeof e.section === 'string' && exId.has(e.section) ? exId.get(e.section)! : null);

  // Frames first: Excalidraw draws them behind their children.
  for (const e of els.filter((x) => x.type === 'section')) {
    out.push(base(exId.get(e.id)!, 'frame', e.x ?? 0, e.y ?? 0, e.w ?? 640, e.h ?? 400, { name: plain(e.text) || 'Section', roundness: null, extra: undefined }));
    if (e.color) notCarried.push({ id: e.id, reason: 'section colour (Excalidraw frames have none)' });
  }
  for (const e of els) {
    const id = exId.get(e.id)!;
    const x = e.x ?? 0;
    const y = e.y ?? 0;
    const w = e.w ?? 160;
    const h = e.h ?? 100;
    const frameId = frameOf(e);
    const words = plain(e.text);
    const v = votes.get(e.id);
    const label = (text: string, size = elementFontPx(e)) => {
      if (!text) return;
      const tid = `${id}-t`;
      out.push(textEl(tid, text, x + 8, y + 8, w - 16, h - 16, size, { containerId: id, frameId, textAlign: e.type === 'note' ? 'left' : 'center', verticalAlign: e.type === 'note' ? 'top' : 'middle' }));
      bind(id, tid, 'text');
    };
    switch (e.type) {
      case 'section':
        break;
      case 'note':
        out.push(base(id, 'rectangle', x, y, w, h, { backgroundColor: fillHex(e.color ?? 'yellow') ?? '#fff3a8', strokeColor: 'transparent', roundness: { type: 3 }, frameId }));
        label(v ? `${words}\n(${v} vote${v === 1 ? '' : 's'})` : words);
        break;
      case 'shape': {
        const kind = String(e.kind ?? 'rounded');
        const type = SHAPE_TYPE[kind] ?? 'rectangle';
        if (!SHAPE_TYPE[kind]) notCarried.push({ id: e.id, reason: `${kind} shape became a rectangle` });
        out.push(base(id, type, x, y, w, h, { backgroundColor: fillHex(e.color) ?? 'transparent', roundness: kind === 'rect' || type !== 'rectangle' ? null : { type: 3 }, frameId }));
        label(words);
        break;
      }
      case 'text':
        out.push(textEl(id, words, x, y, w, h, elementFontPx(e), { textAlign: e.textAlign === 'center' ? 'center' : 'left', verticalAlign: 'top', strokeColor: inkHex(e.color), frameId }));
        break;
      case 'table':
        out.push(base(id, 'rectangle', x, y, w, h, { frameId }));
        label(tableText(e.rows), 14);
        notCarried.push({ id: e.id, reason: 'table became text in a box' });
        break;
      case 'image': {
        const src = String(e.src ?? '');
        const m = /^data:(image\/[\w+.-]+);base64,/.exec(src);
        if (!m) {
          notCarried.push({ id: e.id, reason: 'image is a file in the board folder; only embedded images go into Excalidraw files' });
          break;
        }
        const fileId = `f-${id}`;
        files[fileId] = { mimeType: m[1], id: fileId, dataURL: src, created: 1 };
        out.push(base(id, 'image', x, y, w, h, { fileId, status: 'saved', scale: [1, 1], frameId }));
        break;
      }
      case 'link':
        out.push(base(id, 'rectangle', x, y, w, h, { link: typeof e.href === 'string' ? e.href : null, frameId, roundness: { type: 3 } }));
        label(plain(e.title) || String(e.design ?? 'Design'), 16);
        if (typeof e.design === 'string') notCarried.push({ id: e.id, reason: 'link to a kit design became a box with its title' });
        break;
      case 'sketch':
      case 'embed':
      case 'drawing':
        out.push(base(id, 'rectangle', x, y, w, h, { frameId, strokeStyle: 'dashed' }));
        label(plain(e.title) || e.type, 16);
        notCarried.push({ id: e.id, reason: `${e.type} became a labelled box (Excalidraw can't hold its ${e.type === 'drawing' ? 'drawing' : 'HTML'})` });
        break;
      case 'arrow': {
        const route = routeArrow(board, e);
        if (!route) {
          notCarried.push({ id: e.id, reason: 'arrow with a missing end' });
          break;
        }
        const pts = route.points;
        const ox = pts[0].x;
        const oy = pts[0].y;
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const binding = (end: unknown) => (typeof end === 'string' && exId.has(end) ? { elementId: exId.get(end), focus: 0, gap: 4 } : null);
        const heads = e.head === 'both' ? ['arrow', 'arrow'] : e.head === 'none' ? [null, null] : [null, 'arrow'];
        out.push(
          base(id, 'arrow', ox, oy, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), {
            points: pts.map((p) => [p.x - ox, p.y - oy]),
            startBinding: binding(e.from),
            endBinding: binding(e.to),
            startArrowhead: heads[0],
            endArrowhead: heads[1],
            strokeColor: inkHex(e.color),
            strokeStyle: e.dash ? 'dashed' : 'solid',
            roundness: null,
            elbowed: pts.length > 2,
            lastCommittedPoint: null,
          }),
        );
        if (typeof e.from === 'string' && exId.has(e.from)) bind(exId.get(e.from)!, id, 'arrow');
        if (typeof e.to === 'string' && exId.has(e.to)) bind(exId.get(e.to)!, id, 'arrow');
        if (typeof e.label === 'string' && e.label.trim() && route.label) {
          const tid = `${id}-t`;
          out.push(textEl(tid, plain(e.label), route.label.x - 40, route.label.y - 10, 80, 20, 14, { containerId: id }));
          bind(id, tid, 'text');
        }
        break;
      }
    }
  }
  for (const el of out) {
    const b = bound.get(el.id);
    if (b) el.boundElements = b;
  }
  const n = board.elements.filter((e) => e.type === 'vote').length;
  if (n) notCarried.push({ reason: `${n} vote${n === 1 ? '' : 's'} became counts in the notes' words` });
  if (board.pages.length > 1) notCarried.push({ reason: `one page per Excalidraw file; this is "${board.pages.find((p) => p.id === (page ?? board.pages[0].id))?.name}"` });
  const file = { type: 'excalidraw', version: 2, source: 'https://github.com/feimacode/open-design-agent-kit', elements: out, appState: { viewBackgroundColor: '#ffffff', gridSize: null }, files };
  return { content: JSON.stringify(file, null, 2), mime: 'application/json', extension: 'excalidraw', notCarried };
}

/** Reads an Excalidraw file (or its elements) into board elements. */
export function excalidrawToBoard(raw: unknown): ImportResult {
  const notCarried: NotCarried[] = [];
  const data = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : raw;
  const list = Array.isArray(data) ? data : (data as { elements?: unknown })?.elements;
  if (!Array.isArray(list)) throw new Error('Not an Excalidraw file: no elements.');
  const files = ((data as { files?: Record<string, { dataURL?: string }> })?.files ?? {}) as Record<string, { dataURL?: string }>;
  const els = (list as Ex[]).filter((e) => e && typeof e.id === 'string' && !e.isDeleted);
  const byId = new Map(els.map((e) => [e.id, e]));
  const boundText = new Map<string, Ex>();
  for (const e of els) if (e.type === 'text' && typeof e.containerId === 'string') boundText.set(e.containerId, e);
  const out: ImportedElement[] = [];
  const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : d);
  const box = (e: Ex) => ({ x: num(e.x), y: num(e.y), w: Math.max(1, num(e.width, 1)), h: Math.max(1, num(e.height, 1)) });
  const inFrame = (e: Ex) => (typeof e.frameId === 'string' && byId.get(e.frameId)?.type === 'frame' ? e.frameId : undefined);
  for (const e of els) {
    if (e.angle && Math.abs(Number(e.angle)) > 0.01) notCarried.push({ id: e.id, reason: 'rotation dropped' });
    const label = boundText.get(e.id);
    const words = label ? String(label.originalText ?? label.text ?? '') : '';
    switch (e.type) {
      case 'frame':
      case 'magicframe':
        out.push({ ref: e.id, element: { type: 'section', text: String(e.name ?? 'Frame'), ...box(e) } });
        break;
      case 'rectangle':
      case 'ellipse':
      case 'diamond': {
        const fill = e.backgroundColor && e.backgroundColor !== 'transparent' ? nearestFill(String(e.backgroundColor)) : undefined;
        const noOutline = e.strokeColor === 'transparent';
        const isNote = e.type === 'rectangle' && !!fill && (noOutline || fill === 'yellow') && words.length > 0;
        const kind = e.type === 'rectangle' ? (e.roundness ? 'rounded' : 'rect') : e.type;
        out.push({ ref: e.id, in: inFrame(e), element: isNote ? { type: 'note', text: words, color: fill, ...box(e) } : { type: 'shape', kind, text: words, ...(fill ? { color: fill } : {}), ...box(e), ...(typeof e.link === 'string' && e.link ? { href: e.link } : {}) } });
        if (typeof e.link === 'string' && e.link) notCarried.push({ id: e.id, reason: 'the link on a shape is kept in its data only' });
        break;
      }
      case 'text':
        if (typeof e.containerId === 'string' && byId.has(e.containerId)) break;
        out.push({ ref: e.id, in: inFrame(e), element: { type: 'text', text: String(e.originalText ?? e.text ?? ''), size: sizeName(num(e.fontSize, 20)), ...(nearestInk(String(e.strokeColor)) ? { color: nearestInk(String(e.strokeColor)) } : {}), ...box(e) } });
        break;
      case 'arrow':
      case 'line': {
        const pts = Array.isArray(e.points) ? (e.points as number[][]) : [];
        const sx = num(e.x);
        const sy = num(e.y);
        const first = pts[0] ?? [0, 0];
        const last = pts[pts.length - 1] ?? [0, 0];
        const end = (b: unknown, p: number[]) => {
          const target = (b as { elementId?: string } | null)?.elementId;
          return target && byId.has(target) ? target : [Math.round(sx + p[0]), Math.round(sy + p[1])];
        };
        const head = e.startArrowhead && e.endArrowhead ? 'both' : e.endArrowhead || e.type === 'arrow' ? undefined : 'none';
        out.push({ ref: e.id, element: { type: 'arrow', from: end(e.startBinding, first), to: end(e.endBinding, last), ...(words ? { label: words } : {}), ...(e.strokeStyle === 'dashed' || e.strokeStyle === 'dotted' ? { dash: true } : {}), ...(head ? { head } : {}) } });
        if (pts.length > 2) notCarried.push({ id: e.id, reason: 'bent arrow redrawn by the board router' });
        break;
      }
      case 'freedraw': {
        const pts = Array.isArray(e.points) ? (e.points as number[][]) : [];
        const b = box(e);
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${Math.round(p[0])},${Math.round(p[1])}`).join('');
        out.push({ ref: e.id, in: inFrame(e), element: { type: 'drawing', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.w} ${b.h}"><path d="${d}" fill="none" stroke="${String(e.strokeColor ?? '#1e1e1e')}" stroke-width="2" stroke-linecap="round"/></svg>`, ...b } });
        break;
      }
      case 'image': {
        const src = files[String(e.fileId)]?.dataURL;
        if (typeof src === 'string' && src.startsWith('data:image/')) out.push({ ref: e.id, in: inFrame(e), element: { type: 'image', src, alt: '', ...box(e) } });
        else notCarried.push({ id: e.id, reason: 'image without its file data' });
        break;
      }
      case 'embeddable':
      case 'iframe':
        out.push({ ref: e.id, in: inFrame(e), element: { type: 'link', href: typeof e.link === 'string' ? e.link : '', title: typeof e.link === 'string' ? e.link : 'Embed', ...box(e) } });
        notCarried.push({ id: e.id, reason: 'embed became a link card' });
        break;
      default:
        notCarried.push({ id: e.id, reason: `${e.type} elements aren't carried over` });
    }
  }
  // Excalidraw groups move together; boards keep them as groups.
  for (const item of out) {
    const src = byId.get(item.ref);
    if (src && Array.isArray(src.groupIds) && src.groupIds.length) item.element.groups = src.groupIds;
  }
  return { elements: out, notCarried };
}
