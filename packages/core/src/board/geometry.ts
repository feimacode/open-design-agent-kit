// Board geometry (openspec add-board-format): text metrics shared by the
// renderer, checks and layout, element boxes, auto-size, and the orthogonal
// arrow router. The server does the arithmetic so the model never has to.
import { elementFontPx, elementWords, type Board, type BoardElementBase, type Side } from './schema';

export interface BoardRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const GAP = 24;
export const ARROW_GAP = 64;
export const LABEL_GAP = 144;
export const PAD = 12;
export const SECTION_TITLE = 40;
export const LINE_HEIGHT = 1.35;

/** Average advance of a character as a share of the font size (system sans). Wide scripts count double. */
export function charWidth(ch: string, fontPx: number): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 0x2e80) return fontPx; // CJK and wide symbols
  if (/[ il.,:;'|!]/.test(ch)) return fontPx * 0.3;
  if (/[mwMW@]/.test(ch)) return fontPx * 0.85;
  if (/[A-Z0-9]/.test(ch)) return fontPx * 0.64;
  return fontPx * 0.53;
}

export function textWidth(s: string, fontPx: number): number {
  let w = 0;
  for (const ch of s) w += charWidth(ch, fontPx);
  return w;
}

/** Wraps words to a width; returns the lines. A word longer than the width is broken. */
export function wrapLines(text: string, fontPx: number, width: number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, '').split('\n')) {
    const words = para.split(/(\s+)/).filter((w) => w.length);
    let line = '';
    for (const word of words) {
      const next = line + word;
      if (textWidth(next.trimEnd(), fontPx) <= width || !line.trim()) {
        if (textWidth(word, fontPx) > width && !line.trim()) {
          // break a long word
          let chunk = '';
          for (const ch of word) {
            if (textWidth(chunk + ch, fontPx) > width && chunk) {
              out.push(chunk);
              chunk = '';
            }
            chunk += ch;
          }
          line = chunk;
        } else line = next;
      } else {
        out.push(line.trimEnd());
        line = word.trimStart();
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** The size words need: width of the widest line and height of all lines. */
export function measureText(text: string, fontPx: number, wrap?: number): { w: number; h: number; lines: number } {
  const plain = stripMarks(text);
  const lines = wrap ? wrapLines(plain, fontPx, wrap) : plain.split('\n');
  const w = Math.max(0, ...lines.map((l) => textWidth(l, fontPx)));
  return { w: wrap ? Math.min(w, wrap) : w, h: Math.max(1, lines.length) * fontPx * LINE_HEIGHT, lines: lines.length };
}

/** Removes the inline marks the format allows (**bold**, *italic*, `code`, [label](url)). */
export function stripMarks(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*{1,3}([^*]+)\*{1,3}/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

const DEFAULT_SIZES: Record<string, { w: number; h: number }> = {
  note: { w: 200, h: 120 },
  shape: { w: 200, h: 96 },
  section: { w: 640, h: 400 },
  table: { w: 320, h: 120 },
  image: { w: 320, h: 200 },
  sketch: { w: 360, h: 640 },
  drawing: { w: 320, h: 240 },
  embed: { w: 360, h: 280 },
  link: { w: 320, h: 56 },
  vote: { w: 22, h: 22 },
};

/** How much a shape kind loses to its outline: words fit in a smaller inner box. */
function innerShare(el: BoardElementBase): number {
  if (el.type !== 'shape') return 1;
  switch (el.kind) {
    case 'ellipse':
    case 'cloud':
      return 0.72;
    case 'diamond':
      return 0.55;
    case 'hexagon':
    case 'parallelogram':
      return 0.8;
    default:
      return 1;
  }
}

/** Sizes a note, shape or text to its words when it has no size. Leaves given sizes alone. */
export function autoSize(el: BoardElementBase): void {
  const words = elementWords(el);
  const font = elementFontPx(el);
  if (el.type === 'text') {
    if (typeof el.w !== 'number' && typeof el.wrap === 'number') el.w = el.wrap as number;
    const m = measureText(words, font, typeof el.w === 'number' ? el.w : undefined);
    if (typeof el.w !== 'number') el.w = Math.ceil(m.w) + 4;
    if (typeof el.h !== 'number') el.h = Math.ceil(m.h);
    return;
  }
  if (el.type === 'note' || el.type === 'shape') {
    const share = innerShare(el);
    if (typeof el.w !== 'number') {
      const one = measureText(words, font);
      const want = Math.ceil(one.w / share) + PAD * 2;
      el.w = Math.max(el.type === 'note' ? 160 : 120, Math.min(260, want));
    }
    if (typeof el.h !== 'number') {
      const inner = (el.w as number) * share - PAD * 2;
      const m = measureText(words, font, Math.max(40, inner));
      el.h = Math.max(el.type === 'note' ? 100 : 64, Math.ceil(m.h / share) + PAD * 2);
    }
    return;
  }
  if (el.type === 'table') {
    const rows = Array.isArray(el.rows) ? (el.rows as unknown[][]) : [];
    const cols = Math.max(1, ...rows.map((r) => r.length));
    const widths: number[] = [];
    for (let c = 0; c < cols; c++) widths.push(Math.max(80, ...rows.map((r) => textWidth(String(r[c] ?? ''), font) + 26)));
    if (typeof el.w !== 'number') el.w = Math.ceil(widths.reduce((a, b) => a + b, 0));
    if (typeof el.h !== 'number') el.h = Math.max(40, rows.length * Math.ceil(font * LINE_HEIGHT + 14));
    return;
  }
  const d = DEFAULT_SIZES[el.type];
  if (d) {
    if (typeof el.w !== 'number') el.w = d.w;
    if (typeof el.h !== 'number') el.h = d.h;
  }
}

/** The words an element needs room for, against the box it has: positive = cut off by that many pixels. */
export function overflowPx(el: BoardElementBase): number {
  if (!['note', 'shape', 'text'].includes(el.type)) return 0;
  const words = elementWords(el);
  if (!words.trim() || typeof el.w !== 'number' || typeof el.h !== 'number') return 0;
  const font = elementFontPx(el);
  const share = innerShare(el);
  const pad = el.type === 'text' ? 0 : PAD * 2;
  const inner = el.w * share - pad;
  const m = measureText(words, font, Math.max(20, inner));
  const room = el.h * share - pad;
  return Math.round(m.h - room);
}

export function rectOf(el: BoardElementBase): BoardRect | undefined {
  if (el.type === 'arrow' || el.type === 'vote') return undefined;
  if (typeof el.x !== 'number' || typeof el.y !== 'number') return undefined;
  return { x: el.x, y: el.y, w: typeof el.w === 'number' ? el.w : 0, h: typeof el.h === 'number' ? el.h : 0 };
}

export function intersects(a: BoardRect, b: BoardRect, margin = 0): boolean {
  return a.x < b.x + b.w - margin && b.x < a.x + a.w - margin && a.y < b.y + b.h - margin && b.y < a.y + a.h - margin;
}

export function contains(outer: BoardRect, inner: BoardRect, slack = 0): boolean {
  return inner.x >= outer.x - slack && inner.y >= outer.y - slack && inner.x + inner.w <= outer.x + outer.w + slack && inner.y + inner.h <= outer.y + outer.h + slack;
}

export function union(rects: BoardRect[]): BoardRect | undefined {
  if (!rects.length) return undefined;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const r = Math.max(...rects.map((r) => r.x + r.w));
  const b = Math.max(...rects.map((r) => r.y + r.h));
  return { x, y, w: r - x, h: b - y };
}

/** The bounding box of a page's placed elements (arrows included through their ends). */
export function pageBounds(board: Board, page: string): BoardRect {
  const rects = board.elements.filter((e) => e.page === page).map(rectOf).filter((r): r is BoardRect => !!r);
  for (const a of board.elements.filter((e) => e.page === page && e.type === 'arrow')) {
    for (const end of [a.from, a.to]) if (Array.isArray(end)) rects.push({ x: end[0] as number, y: end[1] as number, w: 1, h: 1 });
  }
  return union(rects) ?? { x: 0, y: 0, w: 800, h: 500 };
}

/** The section that holds an element: its `section` field, else the smallest section that contains it. */
export function sectionOf(board: Board, el: BoardElementBase): BoardElementBase | undefined {
  if (typeof el.section === 'string') {
    const s = board.elements.find((e) => e.id === el.section && e.type === 'section');
    if (s) return s;
  }
  const r = rectOf(el);
  if (!r || el.type === 'section') return undefined;
  let best: BoardElementBase | undefined;
  for (const s of board.elements) {
    if (s.type !== 'section' || s.page !== el.page) continue;
    const sr = rectOf(s);
    if (sr && contains(sr, r, 2) && (!best || sr.w * sr.h < (best.w as number) * (best.h as number))) best = s;
  }
  return best;
}

export function membersOf(board: Board, section: BoardElementBase): BoardElementBase[] {
  return board.elements.filter((e) => e.id !== section.id && e.type !== 'arrow' && e.type !== 'vote' && sectionOf(board, e)?.id === section.id);
}

export interface Point {
  x: number;
  y: number;
}

function sidePoint(r: BoardRect, side: Side): Point {
  switch (side) {
    case 'top':
      return { x: r.x + r.w / 2, y: r.y };
    case 'bottom':
      return { x: r.x + r.w / 2, y: r.y + r.h };
    case 'left':
      return { x: r.x, y: r.y + r.h / 2 };
    default:
      return { x: r.x + r.w, y: r.y + r.h / 2 };
  }
}

/** The sides that face each other for two boxes. */
export function facingSides(a: BoardRect, b: BoardRect): [Side, Side] {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x;
  const dy = bc.y - ac.y;
  // Prefer the axis with the clear gap between the boxes.
  const gapX = dx > 0 ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
  const gapY = dy > 0 ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
  if (gapX >= gapY) return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

function segHitsRect(p: Point, q: Point, r: BoardRect): boolean {
  const inset = 2;
  const rx = r.x + inset;
  const ry = r.y + inset;
  const rw = r.w - inset * 2;
  const rh = r.h - inset * 2;
  if (rw <= 0 || rh <= 0) return false;
  if (p.x === q.x) {
    const y1 = Math.min(p.y, q.y);
    const y2 = Math.max(p.y, q.y);
    return p.x > rx && p.x < rx + rw && y2 > ry && y1 < ry + rh;
  }
  if (p.y === q.y) {
    const x1 = Math.min(p.x, q.x);
    const x2 = Math.max(p.x, q.x);
    return p.y > ry && p.y < ry + rh && x2 > rx && x1 < rx + rw;
  }
  return false;
}

export function pathHits(points: Point[], obstacles: BoardRect[]): number {
  let hits = 0;
  for (const r of obstacles) {
    for (let i = 0; i < points.length - 1; i++) {
      if (segHitsRect(points[i], points[i + 1], r)) {
        hits++;
        break;
      }
    }
  }
  return hits;
}

/** Candidate orthogonal routes between two side points. */
function candidates(p: Point, ps: Side, q: Point, qs: Side): Point[][] {
  const out: Point[][] = [];
  const horizontal = (s: Side) => s === 'left' || s === 'right';
  const stub = 16;
  const step = (pt: Point, s: Side): Point => ({ x: pt.x + (s === 'right' ? stub : s === 'left' ? -stub : 0), y: pt.y + (s === 'bottom' ? stub : s === 'top' ? -stub : 0) });
  const p1 = step(p, ps);
  const q1 = step(q, qs);
  if (horizontal(ps) && horizontal(qs)) {
    if (p.y === q.y) out.push([p, q]);
    const mx = (p1.x + q1.x) / 2;
    out.push([p, { x: mx, y: p.y }, { x: mx, y: q.y }, q]);
  } else if (!horizontal(ps) && !horizontal(qs)) {
    if (p.x === q.x) out.push([p, q]);
    const my = (p1.y + q1.y) / 2;
    out.push([p, { x: p.x, y: my }, { x: q.x, y: my }, q]);
  } else if (horizontal(ps)) {
    out.push([p, { x: q.x, y: p.y }, q]);
  } else {
    out.push([p, { x: p.x, y: q.y }, q]);
  }
  return out;
}

/** Detours around a box: goes above or below (or left or right) every obstacle in the way. */
function detours(p: Point, ps: Side, q: Point, qs: Side, obstacles: BoardRect[]): Point[][] {
  const box = union(obstacles);
  if (!box) return [];
  const out: Point[][] = [];
  const m = 20;
  const lanesY = [box.y - m, box.y + box.h + m];
  const lanesX = [box.x - m, box.x + box.w + m];
  const stub = (pt: Point, s: Side, d = 16): Point => ({ x: pt.x + (s === 'right' ? d : s === 'left' ? -d : 0), y: pt.y + (s === 'bottom' ? d : s === 'top' ? -d : 0) });
  const a = stub(p, ps);
  const b = stub(q, qs);
  for (const ly of lanesY) out.push([p, a, { x: a.x, y: ly }, { x: b.x, y: ly }, b, q]);
  for (const lx of lanesX) out.push([p, a, { x: lx, y: a.y }, { x: lx, y: b.y }, b, q]);
  return out;
}

function pathLength(points: Point[]): number {
  let l = 0;
  for (let i = 0; i < points.length - 1; i++) l += Math.abs(points[i + 1].x - points[i].x) + Math.abs(points[i + 1].y - points[i].y);
  return l;
}

function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const pt of points) {
    const last = out[out.length - 1];
    if (last && last.x === pt.x && last.y === pt.y) continue;
    if (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      if ((a.x === b.x && b.x === pt.x) || (a.y === b.y && b.y === pt.y)) {
        out[out.length - 1] = pt;
        continue;
      }
    }
    out.push(pt);
  }
  return out;
}

export interface Route {
  points: Point[];
  fromSide?: Side;
  toSide?: Side;
  /** Elements the route still crosses. */
  crosses: number;
  label?: Point;
}

/** Routes an arrow: right-angle legs between facing sides, around other elements where it can. */
/** The top of a section that holds its title, in board px. */
export const SECTION_TITLE_BAND = 40;

export function routeArrow(board: Board, arrow: BoardElementBase): Route | undefined {
  const byId = new Map(board.elements.map((e) => [e.id, e]));
  const endRect = (end: unknown): BoardRect | undefined => {
    if (typeof end === 'string') {
      const el = byId.get(end);
      return el ? rectOf(el) : undefined;
    }
    if (Array.isArray(end)) return { x: end[0] as number, y: end[1] as number, w: 0, h: 0 };
    return undefined;
  };
  const fr = endRect(arrow.from);
  const tr = endRect(arrow.to);
  if (!fr || !tr) return undefined;
  const [fs, ts] = facingSides(fr, tr);
  const fromSide = (arrow.fromSide as Side | undefined) ?? fs;
  const toSide = (arrow.toSide as Side | undefined) ?? ts;
  const p = fr.w || fr.h ? sidePoint(fr, fromSide) : { x: fr.x, y: fr.y };
  const q = tr.w || tr.h ? sidePoint(tr, toSide) : { x: tr.x, y: tr.y };
  const sectionIds = new Set<string>();
  for (const end of [arrow.from, arrow.to]) {
    let el = typeof end === 'string' ? byId.get(end) : undefined;
    while (el) {
      const s = sectionOf(board, el);
      if (!s || sectionIds.has(s.id)) break;
      sectionIds.add(s.id);
      el = s;
    }
  }
  const obstacles = board.elements
    .filter((e) => e.page === arrow.page && e.id !== arrow.from && e.id !== arrow.to && e.type !== 'section' && e.type !== 'arrow' && e.type !== 'vote' && !sectionIds.has(e.id))
    .map(rectOf)
    .filter((r): r is BoardRect => !!r && r.w > 0 && r.h > 0);
  // A section's title band is no place for a line (openspec warn-board-unknown-fields), unless the section is an end.
  const sections = board.elements
    .filter((e) => e.page === arrow.page && e.type === 'section' && e.id !== arrow.from && e.id !== arrow.to)
    .map(rectOf)
    .filter((r): r is BoardRect => !!r && r.w > 0 && r.h > 0);
  for (const r of sections) obstacles.push({ x: r.x, y: r.y, w: r.w, h: Math.min(SECTION_TITLE_BAND, r.h) });
  let best: Route | undefined;
  const all = candidates(p, fromSide, q, toSide);
  const first = all.map((pts) => ({ pts, hits: pathHits(pts, obstacles) }));
  const pool = first.some((c) => c.hits === 0) ? first : [...first, ...detours(p, fromSide, q, toSide, obstacles.filter((r) => pathHits(all[0], [r]) > 0)).map((pts) => ({ pts, hits: pathHits(pts, obstacles) }))];
  for (const c of pool) {
    const pts = simplify(c.pts);
    const score = c.hits * 100000 + pathLength(pts) + pts.length * 10;
    if (!best || score < best.crosses * 100000 + pathLength(best.points) + best.points.length * 10) best = { points: pts, fromSide, toSide, crosses: c.hits };
  }
  if (best) {
    // Label in the middle of the longest leg, not on a section's border.
    const onBorder = (pt: Point) =>
      sections.some((r) => {
        const inX = pt.x >= r.x - 10 && pt.x <= r.x + r.w + 10;
        const inY = pt.y >= r.y - 10 && pt.y <= r.y + r.h + 10;
        return (inX && (Math.abs(pt.y - r.y) < 10 || Math.abs(pt.y - (r.y + r.h)) < 10)) || (inY && (Math.abs(pt.x - r.x) < 10 || Math.abs(pt.x - (r.x + r.w)) < 10));
      });
    let li = 0;
    let ll = -1;
    for (let i = 0; i < best.points.length - 1; i++) {
      const a = best.points[i];
      const b = best.points[i + 1];
      const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      const l = onBorder({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) ? len / 4 : len;
      if (l > ll) {
        ll = l;
        li = i;
      }
    }
    const a = best.points[li];
    const b = best.points[li + 1];
    best.label = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  return best;
}
