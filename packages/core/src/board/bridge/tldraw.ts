// tldraw files (.tldr) in and out (openspec add-board-bridge). A .tldr is a
// store snapshot: { tldrawFileFormatVersion: 1, schema, records }. Written at
// the schema of tldraw 4/5 (richText words, arrow bindings as records);
// tldraw migrates older files when it opens them, and reads newer fields we
// don't know as they are. A section becomes a frame, a note a sticky note.
import { routeArrow } from '../geometry';
import { elementFontPx, type Board, type BoardElementBase } from '../schema';
import { exportId, pageElements, plain, sizeName, tableText, type ExportResult, type ImportResult, type ImportedElement, type NotCarried } from './common';

/** The schema the records below are written at (tldraw 5.x). */
export const TLDRAW_SCHEMA = {
  schemaVersion: 2,
  sequences: {
    'com.tldraw.store': 5,
    'com.tldraw.asset': 1,
    'com.tldraw.camera': 1,
    'com.tldraw.document': 2,
    'com.tldraw.instance': 26,
    'com.tldraw.instance_page_state': 5,
    'com.tldraw.page': 1,
    'com.tldraw.instance_presence': 6,
    'com.tldraw.pointer': 1,
    'com.tldraw.shape': 4,
    'com.tldraw.user': 1,
    'com.tldraw.asset.image': 6,
    'com.tldraw.asset.video': 5,
    'com.tldraw.asset.bookmark': 2,
    'com.tldraw.shape.arrow': 8,
    'com.tldraw.shape.bookmark': 4,
    'com.tldraw.shape.draw': 5,
    'com.tldraw.shape.embed': 4,
    'com.tldraw.shape.frame': 1,
    'com.tldraw.shape.geo': 14,
    'com.tldraw.shape.group': 0,
    'com.tldraw.shape.highlight': 4,
    'com.tldraw.shape.image': 7,
    'com.tldraw.shape.line': 5,
    'com.tldraw.shape.note': 15,
    'com.tldraw.shape.text': 4,
    'com.tldraw.shape.video': 6,
    'com.tldraw.binding.arrow': 1,
  },
};

const FILL_TO_TL: Record<string, string> = { yellow: 'yellow', peach: 'orange', pink: 'light-red', green: 'light-green', blue: 'light-blue', purple: 'light-violet', grey: 'grey', white: 'white' };
const TL_TO_FILL: Record<string, string> = { yellow: 'yellow', orange: 'peach', 'light-red': 'pink', red: 'pink', 'light-green': 'green', green: 'green', 'light-blue': 'blue', blue: 'blue', 'light-violet': 'purple', violet: 'purple', grey: 'grey', white: 'white' };
const INK_TO_TL: Record<string, string> = { terracotta: 'red', blue: 'blue', green: 'green', purple: 'violet', grey: 'grey' };
const TL_TO_INK: Record<string, string> = { red: 'terracotta', 'light-red': 'terracotta', blue: 'blue', 'light-blue': 'blue', green: 'green', 'light-green': 'green', violet: 'purple', 'light-violet': 'purple', grey: 'grey' };
const KIND_TO_GEO: Record<string, string> = { rect: 'rectangle', rounded: 'rectangle', pill: 'oval', ellipse: 'ellipse', diamond: 'diamond', hexagon: 'hexagon', cloud: 'cloud', parallelogram: 'rhombus' };
const GEO_TO_KIND: Record<string, string> = { rectangle: 'rounded', oval: 'pill', ellipse: 'ellipse', diamond: 'diamond', hexagon: 'hexagon', cloud: 'cloud', rhombus: 'parallelogram', 'rhombus-2': 'parallelogram' };

/** tldraw's rich text from plain words: one paragraph per line. */
export function richText(text: string): Record<string, unknown> {
  return {
    type: 'doc',
    content: text.split('\n').map((line) => (line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' })),
  };
}

/** Plain words from tldraw's rich text (or an older file's text). */
export function richTextWords(props: Record<string, unknown>): string {
  if (typeof props.text === 'string') return props.text;
  const walk = (n: unknown): string => {
    if (!n || typeof n !== 'object') return '';
    const node = n as { type?: string; text?: string; content?: unknown[] };
    if (node.type === 'text') return node.text ?? '';
    const inner = (node.content ?? []).map(walk);
    if (node.type === 'doc') return inner.join('\n');
    if (node.type === 'bulletList' || node.type === 'orderedList') return inner.join('\n');
    if (node.type === 'listItem') return `- ${inner.join('')}`;
    return inner.join('');
  };
  return walk(props.richText);
}

/** Fractional index keys in order: a1…az, b10…bzz, c100… */
function indexKeys(n: number): string[] {
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const out: string[] = [];
  let head = 0;
  let width = 1;
  let i = 1;
  while (out.length < n) {
    const max = digits.length ** width;
    if (i >= max) {
      head++;
      width++;
      i = digits.length ** (width - 1);
      continue;
    }
    let s = '';
    let v = i;
    for (let k = 0; k < width; k++) {
      s = digits[v % digits.length] + s;
      v = Math.floor(v / digits.length);
    }
    out.push(String.fromCharCode(97 + head) + s);
    i++;
  }
  return out;
}

const SIZE = (px: number) => (px >= 40 ? 'xl' : px >= 24 ? 'l' : px <= 14 ? 's' : 'm');

export function boardToTldraw(board: Board): ExportResult {
  const notCarried: NotCarried[] = [];
  const records: Record<string, unknown>[] = [{ typeName: 'document', id: 'document:document', name: board.title, gridSize: 10, meta: {} }];
  const pages = [...board.pages].sort((a, b) => a.at - b.at);
  const pageKeys = indexKeys(pages.length);
  const shapeId = (id: string) => `shape:${exportId('od', id)}`;
  for (const [pi, p] of pages.entries()) {
    const pageId = `page:${exportId('', p.id)}`;
    records.push({ typeName: 'page', id: pageId, name: p.name, index: pageKeys[pi], meta: {} });
    const { els, votes } = pageElements(board, p.id);
    const keys = indexKeys(els.length + 1);
    // A frame's children are placed relative to it.
    const parentOf = (e: BoardElementBase) => {
      const s = typeof e.section === 'string' ? els.find((x) => x.id === e.section && x.type === 'section') : undefined;
      return s ? { id: shapeId(s.id), dx: s.x ?? 0, dy: s.y ?? 0 } : { id: pageId, dx: 0, dy: 0 };
    };
    const ordered = [...els.filter((e) => e.type === 'section'), ...els.filter((e) => e.type !== 'section')];
    ordered.forEach((e, i) => {
      const parent = parentOf(e);
      const common = { typeName: 'shape', id: shapeId(e.id), x: (e.x ?? 0) - parent.dx, y: (e.y ?? 0) - parent.dy, rotation: 0, index: keys[i], parentId: parent.id, isLocked: !!e.locked, opacity: 1, meta: { feima: { id: e.id } } };
      const w = e.w ?? 160;
      const h = e.h ?? 100;
      const words = plain(e.text);
      const v = votes.get(e.id);
      const geo = (geoName: string, text: string, color?: string, dash = 'draw') => ({
        ...common,
        type: 'geo',
        props: { geo: geoName, dash, url: '', w, h, growY: 0, scale: 1, flipX: false, flipY: false, labelColor: 'black', color: color ?? 'black', fill: color ? 'semi' : 'none', size: SIZE(elementFontPx(e)), font: 'draw', align: 'middle', verticalAlign: 'middle', richText: richText(text) },
      });
      switch (e.type) {
        case 'section':
          records.push({ ...common, type: 'frame', props: { w, h, name: words || 'Section', color: 'black' } });
          break;
        case 'note':
          records.push({
            ...common,
            type: 'note',
            props: { color: FILL_TO_TL[String(e.color ?? 'yellow')] ?? 'yellow', labelColor: 'black', size: 'm', font: 'draw', fontSizeAdjustment: 0, align: 'start', verticalAlign: 'start', growY: 0, url: '', richText: richText(v ? `${words}\n(${v} vote${v === 1 ? '' : 's'})` : words), scale: Math.max(0.5, Math.min(2, w / 200)), textLastEditedBy: null },
          });
          if (Math.abs(w - h) > 40) notCarried.push({ id: e.id, reason: 'note became a square tldraw sticky' });
          break;
        case 'shape': {
          const kind = String(e.kind ?? 'rounded');
          if (!KIND_TO_GEO[kind]) notCarried.push({ id: e.id, reason: `${kind} shape became a rectangle` });
          records.push(geo(KIND_TO_GEO[kind] ?? 'rectangle', words, e.color ? FILL_TO_TL[String(e.color)] : undefined));
          break;
        }
        case 'text':
          records.push({ ...common, type: 'text', props: { color: INK_TO_TL[String(e.color)] ?? 'black', size: SIZE(elementFontPx(e)), font: 'sans', textAlign: e.textAlign === 'center' ? 'middle' : 'start', w, richText: richText(words), scale: 1, autoSize: false } });
          break;
        case 'table':
          records.push(geo('rectangle', tableText(e.rows)));
          notCarried.push({ id: e.id, reason: 'table became text in a box' });
          break;
        case 'link':
          records.push({ ...geo('rectangle', plain(e.title) || String(e.design ?? e.href ?? 'Link')), props: { ...geo('rectangle', '').props, richText: richText(plain(e.title) || String(e.design ?? e.href ?? 'Link')), url: typeof e.href === 'string' ? e.href : '' } });
          if (typeof e.design === 'string') notCarried.push({ id: e.id, reason: 'link to a kit design became a box with its title' });
          break;
        case 'image':
        case 'sketch':
        case 'embed':
        case 'drawing':
          records.push(geo('rectangle', plain(e.title ?? e.alt) || e.type, undefined, 'dashed'));
          notCarried.push({ id: e.id, reason: `${e.type} became a labelled box` });
          break;
        case 'arrow': {
          const route = routeArrow(board, e);
          if (!route) {
            notCarried.push({ id: e.id, reason: 'arrow with a missing end' });
            break;
          }
          const a = route.points[0];
          const b = route.points[route.points.length - 1];
          const heads = e.head === 'both' ? ['arrow', 'arrow'] : e.head === 'none' ? ['none', 'none'] : ['none', 'arrow'];
          records.push({
            ...common,
            x: a.x,
            y: a.y,
            parentId: pageId,
            type: 'arrow',
            props: {
              kind: route.points.length > 2 ? 'elbow' : 'arc',
              labelColor: 'black',
              color: INK_TO_TL[String(e.color)] ?? 'black',
              fill: 'none',
              dash: e.dash ? 'dashed' : 'draw',
              size: 'm',
              arrowheadStart: heads[0],
              arrowheadEnd: heads[1],
              font: 'draw',
              start: { x: 0, y: 0 },
              end: { x: b.x - a.x, y: b.y - a.y },
              bend: 0,
              richText: richText(plain(e.label)),
              labelPosition: 0.5,
              scale: 1,
              elbowMidPoint: 0.5,
            },
          });
          for (const [terminal, end] of [['start', e.from], ['end', e.to]] as const) {
            if (typeof end !== 'string' || !els.some((x) => x.id === end)) continue;
            records.push({
              typeName: 'binding',
              id: `binding:${exportId('od', `${e.id}-${terminal}`)}`,
              type: 'arrow',
              fromId: shapeId(e.id),
              toId: shapeId(end),
              props: { terminal, normalizedAnchor: { x: 0.5, y: 0.5 }, isExact: false, isPrecise: false, snap: 'none' },
              meta: {},
            });
          }
          break;
        }
      }
    });
  }
  const n = board.elements.filter((e) => e.type === 'vote').length;
  if (n) notCarried.push({ reason: `${n} vote${n === 1 ? '' : 's'} became counts in the notes' words` });
  return { content: JSON.stringify({ tldrawFileFormatVersion: 1, schema: TLDRAW_SCHEMA, records }, null, 1), mime: 'application/json', extension: 'tldr', notCarried };
}

/** Reads a .tldr file (one page, or every page as board pages) into board elements. */
export function tldrawToBoard(raw: unknown): ImportResult & { pages: Array<{ ref: string; name: string }> } {
  const data = (typeof raw === 'string' ? JSON.parse(raw) : raw) as { records?: unknown; document?: { store?: Record<string, unknown> } };
  const list: Record<string, unknown>[] = Array.isArray(data?.records) ? (data.records as Record<string, unknown>[]) : data?.document?.store ? Object.values(data.document.store as Record<string, Record<string, unknown>>) : [];
  if (!list.length) throw new Error('Not a tldraw file: no records.');
  const notCarried: NotCarried[] = [];
  const pages = list.filter((r) => r.typeName === 'page').sort((a, b) => String(a.index).localeCompare(String(b.index)));
  const shapes = new Map(list.filter((r) => r.typeName === 'shape').map((r) => [String(r.id), r]));
  const bindings = list.filter((r) => r.typeName === 'binding' && r.type === 'arrow');
  const assets = new Map(list.filter((r) => r.typeName === 'asset').map((r) => [String(r.id), r]));
  const ordered = [...shapes.values()].sort((a, b) => String(a.index).localeCompare(String(b.index)));
  // Absolute position and page: walk up through frames and groups.
  const absolute = (s: Record<string, unknown>): { x: number; y: number; page: string; frame?: string } => {
    let x = Number(s.x) || 0;
    let y = Number(s.y) || 0;
    let parent = String(s.parentId);
    let frame: string | undefined;
    while (parent.startsWith('shape:')) {
      const p = shapes.get(parent);
      if (!p) break;
      if (p.type === 'frame' && !frame) frame = String(p.id);
      x += Number(p.x) || 0;
      y += Number(p.y) || 0;
      parent = String(p.parentId);
    }
    return { x: Math.round(x), y: Math.round(y), page: parent, frame };
  };
  const out: ImportedElement[] = [];
  const ref = (id: string) => id.replace(/^shape:/, '');
  for (const s of ordered) {
    const props = (s.props ?? {}) as Record<string, unknown>;
    const pos = absolute(s);
    if (s.rotation && Math.abs(Number(s.rotation)) > 0.01) notCarried.push({ id: String(s.id), reason: 'rotation dropped' });
    const page = { page: `$page:${pos.page.replace(/^page:/, '')}` };
    const where = { x: pos.x, y: pos.y, ...page };
    const inFrame = pos.frame ? ref(pos.frame) : undefined;
    const words = richTextWords(props);
    const w = Math.max(1, Math.round(Number(props.w) || 0));
    const h = Math.max(1, Math.round((Number(props.h) || 0) + (Number(props.growY) || 0)));
    switch (s.type) {
      case 'frame':
        out.push({ ref: ref(String(s.id)), element: { type: 'section', text: String(props.name ?? 'Frame'), ...where, w, h } });
        break;
      case 'note': {
        const scale = Number(props.scale) || 1;
        out.push({ ref: ref(String(s.id)), in: inFrame, element: { type: 'note', text: words, color: TL_TO_FILL[String(props.color)] ?? 'yellow', ...where, w: Math.round(200 * scale), h: Math.round((200 + (Number(props.growY) || 0)) * scale) } });
        break;
      }
      case 'geo': {
        const kind = GEO_TO_KIND[String(props.geo)];
        if (!kind) notCarried.push({ id: String(s.id), reason: `${String(props.geo)} became a rectangle` });
        const color = props.fill && props.fill !== 'none' ? TL_TO_FILL[String(props.color)] : undefined;
        out.push({ ref: ref(String(s.id)), in: inFrame, element: { type: 'shape', kind: kind ?? 'rect', text: words, ...(color ? { color } : {}), ...where, w, h, ...(props.url ? { href: props.url } : {}) } });
        break;
      }
      case 'text': {
        const px = { s: 14, m: 18, l: 28, xl: 44 }[String(props.size)] ?? 18;
        out.push({ ref: ref(String(s.id)), in: inFrame, element: { type: 'text', text: words, size: sizeName(px), ...(TL_TO_INK[String(props.color)] ? { color: TL_TO_INK[String(props.color)] } : {}), ...where, ...(props.w ? { w } : {}) } });
        break;
      }
      case 'arrow': {
        const mine = bindings.filter((b) => b.fromId === s.id);
        const target = (terminal: string, p: { x?: number; y?: number } | undefined) => {
          const b = mine.find((x) => (x.props as { terminal?: string })?.terminal === terminal);
          if (b && shapes.has(String(b.toId))) return ref(String(b.toId));
          // Old files keep the binding inside the arrow's own start/end.
          const old = p as { type?: string; boundShapeId?: string } | undefined;
          if (old?.type === 'binding' && old.boundShapeId && shapes.has(old.boundShapeId)) return ref(old.boundShapeId);
          return [Math.round(pos.x + (Number(p?.x) || 0)), Math.round(pos.y + (Number(p?.y) || 0))];
        };
        const hs = props.arrowheadStart && props.arrowheadStart !== 'none';
        const he = props.arrowheadEnd && props.arrowheadEnd !== 'none';
        out.push({
          ref: ref(String(s.id)),
          element: { type: 'arrow', from: target('start', props.start as { x?: number; y?: number }), to: target('end', props.end as { x?: number; y?: number }), ...(words ? { label: words } : {}), ...(props.dash === 'dashed' || props.dash === 'dotted' ? { dash: true } : {}), ...(hs && he ? { head: 'both' } : !he ? { head: 'none' } : {}), ...page },
        });
        if (Number(props.bend)) notCarried.push({ id: String(s.id), reason: 'curved arrow redrawn by the board router' });
        break;
      }
      case 'image': {
        const asset = assets.get(String(props.assetId));
        const src = (asset?.props as { src?: string } | undefined)?.src;
        if (typeof src === 'string' && src.startsWith('data:image/')) out.push({ ref: ref(String(s.id)), in: inFrame, element: { type: 'image', src, alt: String(props.altText ?? ''), ...where, w, h } });
        else notCarried.push({ id: String(s.id), reason: 'image stored outside the file' });
        break;
      }
      case 'draw':
      case 'highlight': {
        const segs = Array.isArray(props.segments) ? (props.segments as Array<{ points?: Array<{ x: number; y: number }> }>) : [];
        const pts = segs.flatMap((sg) => (Array.isArray(sg.points) ? sg.points : []));
        if (!pts.length) break;
        const minX = Math.min(...pts.map((p) => p.x));
        const minY = Math.min(...pts.map((p) => p.y));
        const bw = Math.max(1, Math.max(...pts.map((p) => p.x)) - minX);
        const bh = Math.max(1, Math.max(...pts.map((p) => p.y)) - minY);
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${Math.round(p.x - minX)},${Math.round(p.y - minY)}`).join('');
        out.push({ ref: ref(String(s.id)), in: inFrame, element: { type: 'drawing', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(bw)} ${Math.round(bh)}"><path d="${d}" fill="none" stroke="#1d1d1d" stroke-width="3" stroke-linecap="round"/></svg>`, x: Math.round(pos.x + minX), y: Math.round(pos.y + minY), w: Math.round(bw), h: Math.round(bh), ...page } });
        if (segs.length > 1 || pts.some((p) => (p as { x: number; y: number; z?: number }).z !== undefined)) notCarried.push({ id: String(s.id), reason: 'pen pressure and segments flattened into one line' });
        break;
      }
      case 'bookmark':
      case 'embed':
        out.push({ ref: ref(String(s.id)), in: inFrame, element: { type: 'link', href: String(props.url ?? ''), title: String(props.url ?? 'Link'), ...where, w, h } });
        break;
      case 'group':
        break;
      default:
        notCarried.push({ id: String(s.id), reason: `${String(s.type)} shapes aren't carried over` });
    }
  }
  return { elements: out, notCarried, pages: pages.map((p) => ({ ref: `page:${String(p.id).replace(/^page:/, '')}`, name: String(p.name ?? 'Page') })) };
}
