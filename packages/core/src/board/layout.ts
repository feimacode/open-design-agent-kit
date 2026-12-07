// Layout help (openspec add-board-format): place an element beside another,
// lay a group out as a row, column, grid, flow, tree or timeline, and make
// room by shifting neighbours, so the model states structure, not coordinates.
import { ARROW_GAP, GAP, LABEL_GAP, SECTION_TITLE, autoSize, contains, intersects, membersOf, rectOf, sectionOf, union, type BoardRect } from './geometry';
import type { Board, BoardElementBase, Side } from './schema';

export type LayoutKind = 'row' | 'column' | 'grid' | 'flow' | 'tree' | 'timeline';
export const LAYOUT_KINDS: readonly LayoutKind[] = ['row', 'column', 'grid', 'flow', 'tree', 'timeline'];

export interface NearSpec {
  id: string;
  side?: Side | 'below' | 'above';
  gap?: number;
}

export interface LayoutSpec {
  kind: LayoutKind;
  columns?: number;
  gap?: number;
  /** flow and tree: which way the chain runs. */
  direction?: 'right' | 'down';
  /** timeline: units of board per day (default fits about 1,200 wide). */
  unitsPerDay?: number;
}

function normSide(s: NearSpec['side']): Side {
  if (s === 'below') return 'bottom';
  if (s === 'above') return 'top';
  return (s as Side) ?? 'right';
}

/** Elements that move with an element: its group mates, and a section's members. */
function moving(board: Board, el: BoardElementBase): BoardElementBase[] {
  const out = new Map<string, BoardElementBase>([[el.id, el]]);
  if (el.type === 'section') for (const m of membersOf(board, el)) out.set(m.id, m);
  if (Array.isArray(el.groups) && el.groups.length) {
    for (const o of board.elements) if (Array.isArray(o.groups) && o.groups.some((g) => (el.groups as string[]).includes(g))) out.set(o.id, o);
  }
  return [...out.values()];
}

export function translate(board: Board, el: BoardElementBase, dx: number, dy: number, done = new Set<string>()): string[] {
  const changed: string[] = [];
  for (const m of moving(board, el)) {
    if (done.has(m.id)) continue;
    done.add(m.id);
    if (typeof m.x === 'number') m.x = Math.round(m.x + dx);
    if (typeof m.y === 'number') m.y = Math.round(m.y + dy);
    changed.push(m.id);
  }
  // Arrows with free ends inside moved things are left alone; arrows to elements follow them by id.
  return changed;
}

/** Places `el` beside `anchor`; centres it on the facing axis. */
export function placeNear(board: Board, el: BoardElementBase, anchor: BoardElementBase, spec: NearSpec): void {
  autoSize(el);
  const a = rectOf(anchor);
  if (!a) return;
  const side = normSide(spec.side);
  // Shapes next to shapes are usually joined by an arrow, which needs room for its label.
  const gap = typeof spec.gap === 'number' ? spec.gap : el.type === 'shape' && anchor.type === 'shape' ? LABEL_GAP : GAP;
  const w = el.w as number;
  const h = el.h as number;
  switch (side) {
    case 'right':
      el.x = a.x + a.w + gap;
      el.y = Math.round(a.y + (a.h - h) / 2);
      break;
    case 'left':
      el.x = a.x - gap - w;
      el.y = Math.round(a.y + (a.h - h) / 2);
      break;
    case 'bottom':
      el.x = Math.round(a.x + (a.w - w) / 2);
      el.y = a.y + a.h + gap;
      break;
    case 'top':
      el.x = Math.round(a.x + (a.w - w) / 2);
      el.y = a.y - gap - h;
      break;
  }
  el.page = anchor.page;
  if (!el.section && anchor.type !== 'section') {
    const s = sectionOf(board, anchor);
    if (s) el.section = s.id;
  }
}

/**
 * Makes room for `el` where it was placed: elements it overlaps, and those
 * beyond them in the same band, shift along by the overlap plus a gap. Its
 * own section and the sections that hold it are not moved; they grow later.
 */
export function makeRoom(board: Board, el: BoardElementBase, side: Side = 'right'): string[] {
  const r = rectOf(el);
  if (!r) return [];
  const holders = new Set<string>();
  let s = sectionOf(board, el);
  while (s && !holders.has(s.id)) {
    holders.add(s.id);
    s = sectionOf(board, s);
  }
  // What the element holds moves with it, never out of its way.
  const inside = new Set<string>();
  const walk = (x: BoardElementBase) => {
    for (const m of membersOf(board, x)) if (!inside.has(m.id)) (inside.add(m.id), walk(m));
  };
  if (el.type === 'section') walk(el);
  const others = board.elements.filter((o) => o.id !== el.id && o.page === el.page && o.type !== 'arrow' && o.type !== 'vote' && !holders.has(o.id) && !inside.has(o.id));
  const hit = others.filter((o) => {
    const or = rectOf(o);
    return or && intersects(r, or, 1) && !(o.type === 'section' && contains(or, r, 2));
  });
  if (!hit.length) return [];
  const horizontal = side === 'right' || side === 'left';
  const changed = new Set<string>();
  const done = new Set<string>([el.id]);
  if (horizontal) {
    const dir = side === 'left' ? -1 : 1;
    const edge = dir > 0 ? Math.min(...hit.map((o) => o.x as number)) : Math.max(...hit.map((o) => (o.x as number) + (o.w as number)));
    const need = dir > 0 ? r.x + r.w + GAP - edge : edge - (r.x - GAP);
    if (need <= 0) return [];
    for (const o of others) {
      const or = rectOf(o);
      if (!or || o.type === 'section' && contains(or, r, 2)) continue;
      const inBand = or.y < r.y + r.h && or.y + or.h > r.y;
      const beyond = dir > 0 ? or.x + or.w > r.x : or.x < r.x + r.w;
      if (inBand && beyond) for (const id of translate(board, o, dir * need, 0, done)) changed.add(id);
    }
  } else {
    const dir = side === 'top' ? -1 : 1;
    const edge = dir > 0 ? Math.min(...hit.map((o) => o.y as number)) : Math.max(...hit.map((o) => (o.y as number) + (o.h as number)));
    const need = dir > 0 ? r.y + r.h + GAP - edge : edge - (r.y - GAP);
    if (need <= 0) return [];
    for (const o of others) {
      const or = rectOf(o);
      if (!or || o.type === 'section' && contains(or, r, 2)) continue;
      const inBand = or.x < r.x + r.w && or.x + or.w > r.x;
      const beyond = dir > 0 ? or.y + or.h > r.y : or.y < r.y + r.h;
      if (inBand && beyond) for (const id of translate(board, o, 0, dir * need, done)) changed.add(id);
    }
  }
  return [...changed];
}

/** Grows a section (and the sections around it) to hold its members with a gap. Never shrinks. */
export function fitSection(board: Board, section: BoardElementBase): string[] {
  const changed: string[] = [];
  let s: BoardElementBase | undefined = section;
  const seen = new Set<string>();
  while (s && !seen.has(s.id)) {
    seen.add(s.id);
    const rects = membersOf(board, s).map(rectOf).filter((r): r is BoardRect => !!r);
    const u = union(rects);
    if (u && typeof s.x === 'number' && typeof s.y === 'number') {
      const right = Math.max((s.x as number) + (s.w as number), u.x + u.w + GAP);
      const bottom = Math.max((s.y as number) + (s.h as number), u.y + u.h + GAP);
      const left = Math.min(s.x as number, u.x - GAP);
      const top = Math.min(s.y as number, u.y - SECTION_TITLE);
      if (left !== s.x || top !== s.y || right - left !== s.w || bottom - top !== s.h) {
        s.x = left;
        s.y = top;
        s.w = right - left;
        s.h = bottom - top;
        changed.push(s.id);
      }
    }
    s = sectionOf(board, s);
  }
  return changed;
}

function arrowsAmong(board: Board, ids: Set<string>): Array<[string, string]> {
  return board.elements
    .filter((e) => e.type === 'arrow' && typeof e.from === 'string' && typeof e.to === 'string' && ids.has(e.from as string) && ids.has(e.to as string))
    .map((e) => [e.from as string, e.to as string]);
}

/** Lays `items` out inside `origin` (the top-left of the space to fill). Returns the ids it moved. */
export function layoutItems(board: Board, items: BoardElementBase[], spec: LayoutSpec, origin: { x: number; y: number }): string[] {
  for (const it of items) autoSize(it);
  const gap = typeof spec.gap === 'number' ? spec.gap : GAP;
  const ids = new Set(items.map((i) => i.id));
  const place = (it: BoardElementBase, x: number, y: number) => {
    it.x = Math.round(x);
    it.y = Math.round(y);
  };
  switch (spec.kind) {
    case 'row':
    case 'column':
    case 'grid': {
      const cols = spec.kind === 'row' ? items.length : spec.kind === 'column' ? 1 : Math.max(1, spec.columns ?? Math.ceil(Math.sqrt(items.length)));
      const cellW = Math.max(...items.map((i) => i.w as number));
      const rows: BoardElementBase[][] = [];
      items.forEach((it, i) => (rows[Math.floor(i / cols)] ??= []).push(it));
      let y = origin.y;
      for (const row of rows) {
        const rowH = Math.max(...row.map((i) => i.h as number));
        row.forEach((it, c) => place(it, origin.x + c * (cellW + gap), y));
        y += rowH + gap;
      }
      break;
    }
    case 'flow': {
      const edges = arrowsAmong(board, ids);
      const labelled = board.elements.some((e) => e.type === 'arrow' && typeof e.label === 'string' && (e.label as string).trim() && ids.has(e.from as string));
      const rankGap = typeof spec.gap === 'number' ? spec.gap : labelled ? LABEL_GAP : ARROW_GAP;
      const rank = new Map<string, number>();
      for (const it of items) if (typeof it.rank === 'number') rank.set(it.id, it.rank as number);
      if (rank.size < items.length) {
        // Longest path from the sources, in item order for ties.
        const incoming = new Map(items.map((i) => [i.id, 0]));
        for (const [, t] of edges) incoming.set(t, (incoming.get(t) ?? 0) + 1);
        const order: string[] = [];
        const queue = items.filter((i) => (incoming.get(i.id) ?? 0) === 0).map((i) => i.id);
        const left = new Map(incoming);
        while (queue.length) {
          const id = queue.shift()!;
          order.push(id);
          for (const [f, t] of edges) if (f === id) {
            left.set(t, (left.get(t) ?? 1) - 1);
            if (left.get(t) === 0) queue.push(t);
          }
        }
        for (const it of items) if (!order.includes(it.id)) order.push(it.id); // cycles
        for (const id of order) {
          if (rank.has(id) && items.find((i) => i.id === id)?.rank !== undefined) continue;
          const preds = edges.filter(([, t]) => t === id).map(([f]) => rank.get(f) ?? 0);
          rank.set(id, preds.length ? Math.max(...preds) + 1 : 1);
        }
      }
      const byRank = new Map<number, BoardElementBase[]>();
      for (const it of items) {
        const r = rank.get(it.id) ?? 1;
        (byRank.get(r) ?? byRank.set(r, []).get(r)!).push(it);
      }
      for (const list of byRank.values()) list.sort((a, b) => ((a.lane as number) ?? 0) - ((b.lane as number) ?? 0));
      const ranks = [...byRank.keys()].sort((a, b) => a - b);
      const down = spec.direction === 'down';
      const maxW = Math.max(...items.map((i) => i.w as number));
      const maxH = Math.max(...items.map((i) => i.h as number));
      const laneSpan = down ? maxW + gap : maxH + gap * 1.5;
      const widest = Math.max(...[...byRank.values()].map((l) => l.length));
      ranks.forEach((r, ri) => {
        const list = byRank.get(r)!;
        const offset = ((widest - list.length) * laneSpan) / 2;
        list.forEach((it, li) => {
          if (down) place(it, origin.x + offset + li * laneSpan + (maxW - (it.w as number)) / 2, origin.y + ri * (maxH + rankGap));
          else place(it, origin.x + ri * (maxW + rankGap) + (maxW - (it.w as number)) / 2, origin.y + offset + li * laneSpan + (maxH - (it.h as number)) / 2);
        });
      });
      break;
    }
    case 'tree': {
      const edges = arrowsAmong(board, ids);
      const children = new Map<string, string[]>();
      const hasParent = new Set<string>();
      for (const [f, t] of edges) {
        if (hasParent.has(t)) continue;
        hasParent.add(t);
        (children.get(f) ?? children.set(f, []).get(f)!).push(t);
      }
      const byId = new Map(items.map((i) => [i.id, i]));
      const roots = items.filter((i) => !hasParent.has(i.id));
      const down = spec.direction === 'down';
      const maxW = Math.max(...items.map((i) => i.w as number));
      const maxH = Math.max(...items.map((i) => i.h as number));
      const levelGap = typeof spec.gap === 'number' ? spec.gap : ARROW_GAP;
      let cursor = 0;
      const seen = new Set<string>();
      const walk = (id: string, depth: number): number => {
        seen.add(id);
        const it = byId.get(id)!;
        const kids = (children.get(id) ?? []).filter((k) => byId.has(k) && !seen.has(k));
        let centre: number;
        if (!kids.length) {
          centre = cursor + (down ? maxW : maxH) / 2;
          cursor += (down ? maxW : maxH) + gap;
        } else {
          const cs = kids.map((k) => walk(k, depth + 1));
          centre = (cs[0] + cs[cs.length - 1]) / 2;
        }
        if (down) place(it, origin.x + centre - (it.w as number) / 2, origin.y + depth * (maxH + levelGap));
        else place(it, origin.x + depth * (maxW + levelGap), origin.y + centre - (it.h as number) / 2);
        return centre;
      };
      for (const r of roots.length ? roots : items.slice(0, 1)) walk(r.id, 0);
      for (const it of items) if (!seen.has(it.id)) walk(it.id, 0);
      break;
    }
    case 'timeline': {
      const dated = items.map((it) => ({ it, start: dayOf(it.start ?? it.at ?? it.date), end: dayOf(it.end) }));
      const known = dated.filter((d) => d.start !== undefined);
      if (!known.length) return layoutItems(board, items, { kind: 'row', gap }, origin);
      const first = Math.min(...known.map((d) => d.start!));
      const last = Math.max(...known.map((d) => d.end ?? d.start!));
      const span = Math.max(1, last - first);
      const upd = spec.unitsPerDay ?? Math.max(4, Math.min(120, Math.floor(1200 / span)));
      const laneH = 56;
      const lanes: Array<Array<[number, number]>> = [];
      for (const d of dated) {
        const it = d.it;
        if (d.start === undefined) continue;
        const x0 = origin.x + (d.start - first) * upd;
        if (d.end !== undefined && d.end > d.start) {
          it.w = Math.max(24, (d.end - d.start) * upd);
          it.h = typeof it.h === 'number' ? Math.min(it.h as number, 44) : 44;
          if (it.type === 'note') it.type = 'shape';
          if (it.type === 'shape' && it.kind === undefined) it.kind = 'rounded';
        } else {
          // A moment: a small marker; its name goes beside it.
          it.w = typeof it.w === 'number' && (it.w as number) <= 200 ? it.w : 160;
          it.h = typeof it.h === 'number' && (it.h as number) <= 44 ? it.h : 36;
        }
        const x1 = x0 + (it.w as number);
        let lane = typeof it.lane === 'number' ? (it.lane as number) - 1 : lanes.findIndex((spans) => spans.every(([a, b]) => x1 + gap <= a || x0 >= b + gap));
        if (lane < 0) lane = lanes.length;
        (lanes[lane] ??= []).push([x0, x1]);
        place(it, x0, origin.y + lane * laneH);
      }
      break;
    }
  }
  return items.map((i) => i.id);
}

/** Days since 1970 for an ISO date (YYYY-MM-DD, YYYY-MM), or undefined. */
export function dayOf(v: unknown): number | undefined {
  if (typeof v !== 'string') return undefined;
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(v);
  if (!m) return undefined;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : 1);
  return Number.isFinite(t) ? Math.round(t / 86400000) : undefined;
}

/** Lays out a section's members inside it, then grows the section. */
export function layoutSection(board: Board, section: BoardElementBase, spec: LayoutSpec, itemIds?: string[]): string[] {
  const members = itemIds ? itemIds.map((id) => board.elements.find((e) => e.id === id)).filter((e): e is BoardElementBase => !!e) : membersOf(board, section);
  if (!members.length) return [];
  for (const m of members) m.section = section.id;
  const moved = layoutItems(board, members, spec, { x: (section.x as number) + GAP, y: (section.y as number) + SECTION_TITLE + 8 });
  return [...moved, ...fitSection(board, section)];
}

/** An empty spot on a page for a new box of this size: to the right of everything, top-aligned. */
export function openGround(board: Board, page: string, _w: number, _h: number): { x: number; y: number } {
  const rects = board.elements.filter((e) => e.page === page).map(rectOf).filter((r): r is BoardRect => !!r);
  if (!rects.length) return { x: 0, y: 0 };
  const u = union(rects)!;
  // Below everything when the board is already wide, else to the right.
  if (u.w > 1600) return { x: u.x, y: u.y + u.h + GAP * 3 };
  return { x: u.x + u.w + GAP * 3, y: u.y };
}
