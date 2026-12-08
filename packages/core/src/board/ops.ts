// Board ops (openspec add-board-format): every write is a batch of ops,
// applied all or nothing. Ops on existing elements carry the revision they
// read; a stale one refuses the batch and returns the current elements.
import { GAP, SECTION_TITLE, autoSize, membersOf, rectOf, sectionOf, union, type BoardRect } from './geometry';
import { LAYOUT_KINDS, fitSection as fitSectionSafe, layoutItems, layoutSection, makeRoom, openGround, placeNear, translate, type LayoutSpec, type NearSpec } from './layout';
import {
  CLAIM_TTL_MS,
  MAX_CHANGE_LOG,
  MAX_ELEMENTS,
  isElementId,
  isRecord,
  newElementId,
  validateElement,
  type Board,
  type BoardClaim,
  type BoardElementBase,
  type Side,
} from './schema';

export type BoardOp =
  | { op: 'add'; element: Record<string, unknown>; key?: string; near?: NearSpec; in?: string }
  | { op: 'update'; id: string; rev?: number; set?: Record<string, unknown>; unset?: string[]; fit?: boolean }
  | { op: 'move'; id: string; rev?: number; x?: number; y?: number; dx?: number; dy?: number; near?: NearSpec; page?: string }
  | { op: 'remove'; id: string; rev?: number; withMembers?: boolean }
  | { op: 'order'; ids: string[]; to: 'front' | 'back' }
  | { op: 'group'; ids: string[]; title?: string; color?: string; key?: string; layout?: LayoutSpec }
  | { op: 'layout'; id?: string; ids?: string[]; rev?: number; layout: LayoutSpec }
  | { op: 'page'; name: string; key?: string };

export interface ApplyInput {
  ops: unknown[];
  /** "agent" or a person's display name. */
  by?: string;
  claim?: { label?: string; region?: { x: number; y: number; w: number; h: number; page?: string }; ids?: string[] };
  release?: boolean;
  now?: Date;
}

export type ApplyResult =
  | { ok: true; board: Board; added: string[]; changed: string[]; removed: string[]; keys: Record<string, string>; notes: string[] }
  | { ok: false; errors: string[]; stale: BoardElementBase[] };

const IMMUTABLE = new Set(['id', 'type', 'rev']);

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/** Applies a batch to a copy of the board; the original is untouched. */
/**
 * Field names agents guess for board elements, and the field the board reads
 * (openspec warn-board-unknown-fields). The guessed field is kept as written
 * (round trips keep unknown fields), but nothing reads it, so the reply says so.
 */
const LIKELY_FIELDS: Array<{ from: string[]; to: string; types?: string[]; not?: string[] }> = [
  { from: ['fill', 'colour', 'background', 'backgroundColor', 'bg'], to: 'color', not: ['table'] },
  { from: ['fill', 'colour', 'background', 'color'], to: 'fills', types: ['table'] },
  { from: ['textColor', 'fontColor', 'textColour'], to: 'ink' },
  { from: ['parent', 'group', 'container', 'sectionId'], to: 'section' },
  { from: ['label', 'content', 'body'], to: 'text', not: ['arrow', 'link', 'table', 'image', 'sketch', 'drawing', 'embed', 'vote'] },
  { from: ['name'], to: 'text', types: ['section'] },
  { from: ['url', 'link'], to: 'href', types: ['link'] },
  { from: ['name', 'label', 'text'], to: 'title', types: ['link'] },
  { from: ['shape'], to: 'kind', types: ['shape'] },
];

/** Notes for guessed field names on an element (or an update's set, with the element's type). */
export function unknownFieldNotes(fields: Record<string, unknown>, type: unknown, where: string): string[] {
  const out: string[] = [];
  for (const rule of LIKELY_FIELDS) {
    if (typeof type !== 'string') continue;
    if (rule.types && !rule.types.includes(type)) continue;
    if (rule.not?.includes(type)) continue;
    for (const f of rule.from) {
      if (fields[f] === undefined || fields[rule.to] !== undefined) continue;
      const how = rule.to === 'section' ? ' (or pass in: sectionId on the add op)' : '';
      out.push(`${where}: a ${type} has no ${f}; it was kept but nothing reads it. Did you mean ${rule.to}${how}?`);
    }
  }
  return out;
}

export function applyOps(original: Board, input: ApplyInput): ApplyResult {
  const board = clone(original);
  const now = input.now ?? new Date();
  const by = typeof input.by === 'string' && input.by.trim() ? input.by.trim().slice(0, 60) : 'agent';
  const errors: string[] = [];
  const stale: BoardElementBase[] = [];
  const keys: Record<string, string> = {};
  const added = new Set<string>();
  const changed = new Set<string>();
  const removed = new Set<string>();
  const votes: string[] = [];
  const notes: string[] = [];
  const byId = () => new Map(board.elements.map((e) => [e.id, e]));
  let index = byId();

  const resolve = (ref: unknown): unknown => {
    if (typeof ref === 'string' && ref.startsWith('$')) return keys[ref.slice(1)] ?? ref;
    return ref;
  };
  const resolveDeep = (v: Record<string, unknown>) => {
    for (const k of ['from', 'to', 'on', 'section'] as const) if (v[k] !== undefined) v[k] = resolve(v[k]);
  };
  const touch = (id: string) => {
    if (!added.has(id)) changed.add(id);
  };
  /** Checks the revision an op read; ops on elements added in this batch need none. */
  const checkRev = (id: string, rev: unknown, what: string): BoardElementBase | undefined => {
    const el = index.get(id);
    if (!el) {
      errors.push(`${what}: there is no element ${id}.`);
      return undefined;
    }
    if (added.has(id)) return el;
    if (typeof rev !== 'number') {
      errors.push(`${what} ${id}: pass rev, the revision you read (it is ${el.rev}). Read the board again if you haven't seen it.`);
      return undefined;
    }
    if (rev !== el.rev) {
      const current = original.elements.find((e) => e.id === id);
      if (current && !stale.some((s) => s.id === id)) stale.push(clone(current));
      errors.push(`${what} ${id}: it changed since you read it (you read rev ${rev}, it is rev ${el.rev}${el.by ? `, last changed by ${el.by}` : ''}).`);
      return undefined;
    }
    if (el.locked && what !== 'update') {
      errors.push(`${what} ${id}: it is locked on the board; a person can unlock it.`);
      return undefined;
    }
    return el;
  };

  // Claims: drop expired ones, then add or extend this writer's.
  board.claims = (board.claims ?? []).filter((c) => Date.parse(c.until) > now.getTime());
  if (input.claim) {
    const c: BoardClaim = { by, until: new Date(now.getTime() + CLAIM_TTL_MS).toISOString() };
    if (typeof input.claim.label === 'string') c.label = input.claim.label.slice(0, 80);
    if (isRecord(input.claim.region) && ['x', 'y', 'w', 'h'].every((k) => typeof (input.claim!.region as Record<string, unknown>)[k] === 'number')) c.region = { ...input.claim.region };
    if (Array.isArray(input.claim.ids)) c.ids = input.claim.ids.filter(isElementId);
    if (!c.region && !c.ids?.length) errors.push('claim needs region { x, y, w, h } or ids.');
    board.claims = board.claims.filter((x) => x.by !== by);
    board.claims.push(c);
  } else {
    for (const c of board.claims) if (c.by === by) c.until = new Date(now.getTime() + CLAIM_TTL_MS).toISOString();
  }

  const ops = Array.isArray(input.ops) ? input.ops : [];
  ops.forEach((raw, i) => {
    const where = `ops[${i}]`;
    if (!isRecord(raw) || typeof raw.op !== 'string') {
      errors.push(`${where}: each op needs op (add, update, move, remove, order, group, layout or page).`);
      return;
    }
    const op = raw as Record<string, unknown>;
    switch (op.op) {
      case 'page': {
        if (typeof op.name !== 'string' || !op.name.trim()) {
          errors.push(`${where}: a page needs name.`);
          return;
        }
        let n = board.pages.length + 1;
        while (board.pages.some((p) => p.id === `p${n}`)) n++;
        const id = `p${n}`;
        board.pages.push({ id, name: op.name.trim().slice(0, 60), at: Math.max(0, ...board.pages.map((p) => p.at)) + 1 });
        if (typeof op.key === 'string') keys[op.key] = id;
        return;
      }
      case 'add': {
        if (!isRecord(op.element)) {
          errors.push(`${where}: add needs element.`);
          return;
        }
        const el = clone(op.element) as Record<string, unknown>;
        resolveDeep(el);
        // Sections keep their title in text; agents often write title.
        if (el.type === 'section' && typeof el.title === 'string' && typeof el.text !== 'string') {
          el.text = el.title;
          delete el.title;
        }
        if (typeof el.page === 'string') el.page = resolve(el.page);
        let id = typeof el.id === 'string' ? el.id : undefined;
        if (id !== undefined && (!isElementId(id) || index.has(id))) {
          errors.push(`${where}: id ${id} is taken or not valid; leave id out and one is made.`);
          return;
        }
        if (!id) id = newElementId(board);
        el.id = id;
        el.rev = 1;
        el.by = by;
        const sectionId = resolve(op.in) as string | undefined;
        if (sectionId !== undefined) {
          const s = index.get(sectionId);
          if (!s || s.type !== 'section') {
            errors.push(`${where}: in names ${sectionId}, which is not a section.`);
            return;
          }
          el.section = s.id;
          el.page = s.page;
        }
        if (typeof el.page !== 'string') el.page = board.pages[0].id;
        if (!board.pages.some((p) => p.id === el.page)) {
          errors.push(`${where}: page ${String(el.page)} does not exist.`);
          return;
        }
        const problems = validateElement(el);
        if (problems.length) {
          errors.push(...problems.map((p) => `${where}: ${p}`));
          return;
        }
        notes.push(...unknownFieldNotes(el, el.type, where));
        if (el.type === 'arrow') {
          for (const end of [el.from, el.to]) if (typeof end === 'string' && !index.has(end)) errors.push(`${where}: arrow end ${end} does not exist.`);
        }
        if (el.type === 'vote') {
          if (typeof el.on !== 'string' || !index.has(el.on)) {
            errors.push(`${where}: the vote is on ${String(el.on)}, which does not exist.`);
            return;
          }
          votes.push(id);
        }
        const element = el as BoardElementBase;
        board.elements.push(element);
        index = byId();
        added.add(id);
        if (typeof op.key === 'string') keys[op.key] = id;
        if (element.type === 'arrow' || element.type === 'vote') return;
        autoSize(element);
        const nearSpec = isRecord(op.near) ? ({ ...op.near, id: resolve((op.near as Record<string, unknown>).id) } as NearSpec) : undefined;
        if (nearSpec) {
          const anchor = index.get(nearSpec.id);
          if (!anchor) {
            errors.push(`${where}: near names ${nearSpec.id}, which does not exist.`);
            return;
          }
          placeNear(board, element, anchor, nearSpec);
          const side = (nearSpec.side === 'below' ? 'bottom' : nearSpec.side === 'above' ? 'top' : nearSpec.side ?? 'right') as Side;
          for (const id2 of makeRoom(board, element, side)) touch(id2);
        } else if (typeof element.x !== 'number' || typeof element.y !== 'number') {
          if (element.section) {
            const s = index.get(element.section)!;
            const spot = nextSlot(board, s, element);
            element.x = spot.x;
            element.y = spot.y;
          } else {
            const spot = openGround(board, element.page, element.w as number, element.h as number);
            element.x = spot.x;
            element.y = spot.y;
          }
        } else if (element.type !== 'section' && !element.section) {
          const s = sectionOf(board, element);
          if (s) element.section = s.id;
        }
        if (element.section) {
          const s = index.get(element.section);
          if (s) for (const id2 of fitSectionSafe(board, s)) touch(id2);
        }
        return;
      }
      case 'update': {
        const id = resolve(op.id) as string;
        const el = checkRev(id, op.rev, 'update');
        if (!el) return;
        const set = isRecord(op.set) ? clone(op.set) : {};
        if (el.locked && set.locked !== false) {
          errors.push(`update ${id}: it is locked on the board; a person can unlock it.`);
          return;
        }
        resolveDeep(set);
        if (el.type === 'section' && typeof set.title === 'string' && set.text === undefined) {
          set.text = set.title;
          delete set.title;
        }
        for (const k of Object.keys(set)) {
          if (IMMUTABLE.has(k)) {
            errors.push(`${where}: ${k} can't be changed.`);
            return;
          }
        }
        notes.push(...unknownFieldNotes(set, el.type, where));
        const next: Record<string, unknown> = { ...el, ...set };
        if (Array.isArray(op.unset)) for (const k of op.unset) if (typeof k === 'string' && !IMMUTABLE.has(k) && k !== 'page') delete next[k];
        if (op.fit === true) {
          delete next.w;
          delete next.h;
          if (next.type === 'text' && typeof next.wrap === 'number') next.w = next.wrap;
        }
        const problems = validateElement(next);
        if (problems.length) {
          errors.push(...problems.map((p) => `${where}: ${p}`));
          return;
        }
        if (next.type === 'arrow') for (const end of [next.from, next.to]) if (typeof end === 'string' && !index.has(end)) errors.push(`${where}: arrow end ${end} does not exist.`);
        for (const k of Object.keys(el)) delete (el as Record<string, unknown>)[k];
        Object.assign(el, next);
        el.by = by;
        if (op.fit === true) autoSize(el);
        touch(id);
        const s = sectionOf(board, el);
        if (s && el.type !== 'section') for (const id2 of fitSectionSafe(board, s)) touch(id2);
        return;
      }
      case 'move': {
        const id = resolve(op.id) as string;
        const el = checkRev(id, op.rev, 'move');
        if (!el) return;
        if (typeof op.page === 'string') {
          const page = resolve(op.page) as string;
          if (!board.pages.some((p) => p.id === page)) {
            errors.push(`${where}: page ${page} does not exist.`);
            return;
          }
          el.page = page;
          delete el.section;
        }
        const r = rectOf(el);
        let dx = typeof op.dx === 'number' ? op.dx : 0;
        let dy = typeof op.dy === 'number' ? op.dy : 0;
        let side: Side = dx < 0 ? 'left' : dy > 0 ? 'bottom' : dy < 0 ? 'top' : 'right';
        if (isRecord(op.near)) {
          const spec = { ...op.near, id: resolve((op.near as Record<string, unknown>).id) } as NearSpec;
          const anchor = index.get(spec.id);
          if (!anchor) {
            errors.push(`${where}: near names ${spec.id}, which does not exist.`);
            return;
          }
          const probe = clone(el);
          placeNear(board, probe, anchor, spec);
          dx = (probe.x as number) - (el.x as number);
          dy = (probe.y as number) - (el.y as number);
          side = (spec.side === 'below' ? 'bottom' : spec.side === 'above' ? 'top' : spec.side ?? 'right') as Side;
          if (probe.section && el.type !== 'section') el.section = probe.section;
        } else if (r) {
          if (typeof op.x === 'number') dx = op.x - r.x;
          if (typeof op.y === 'number') dy = op.y - r.y;
        }
        for (const id2 of translate(board, el, dx, dy)) touch(id2);
        if (el.type !== 'section') {
          // Re-home: the section it now sits in.
          delete el.section;
          const s = sectionOf(board, el);
          if (s) el.section = s.id;
        }
        el.by = by;
        for (const id2 of makeRoom(board, el, side)) touch(id2);
        const s = sectionOf(board, el);
        if (s) for (const id2 of fitSectionSafe(board, s)) touch(id2);
        return;
      }
      case 'remove': {
        const id = resolve(op.id) as string;
        const el = checkRev(id, op.rev, 'remove');
        if (!el) return;
        const gone = new Set<string>([id]);
        if (el.type === 'section') {
          for (const m of membersOf(board, el)) {
            if (op.withMembers === true) gone.add(m.id);
            else {
              delete m.section;
              touch(m.id);
            }
          }
        }
        // Arrows and votes on what goes, go with it.
        let grew = true;
        while (grew) {
          grew = false;
          for (const e of board.elements) {
            if (gone.has(e.id)) continue;
            if ((e.type === 'arrow' && (gone.has(e.from as string) || gone.has(e.to as string))) || (e.type === 'vote' && gone.has(e.on as string))) {
              gone.add(e.id);
              grew = true;
            }
          }
        }
        board.elements = board.elements.filter((e) => !gone.has(e.id));
        for (const g of gone) {
          if (added.has(g)) added.delete(g);
          else removed.add(g);
          changed.delete(g);
        }
        index = byId();
        return;
      }
      case 'order': {
        const ids = Array.isArray(op.ids) ? (op.ids as unknown[]).map(resolve).filter((x): x is string => typeof x === 'string') : [];
        const missing = ids.filter((x) => !index.has(x));
        if (!ids.length || missing.length) {
          errors.push(`${where}: order needs ids that exist${missing.length ? ` (${missing.join(', ')} don't)` : ''}.`);
          return;
        }
        const moving = board.elements.filter((e) => ids.includes(e.id));
        const rest = board.elements.filter((e) => !ids.includes(e.id));
        board.elements = op.to === 'back' ? [...moving, ...rest] : [...rest, ...moving];
        for (const x of ids) touch(x);
        return;
      }
      case 'group': {
        const ids = Array.isArray(op.ids) ? (op.ids as unknown[]).map(resolve).filter((x): x is string => typeof x === 'string') : [];
        const els = ids.map((x) => index.get(x)).filter((e): e is BoardElementBase => !!e && e.type !== 'arrow' && e.type !== 'vote');
        if (!els.length || els.length !== ids.length) {
          errors.push(`${where}: group needs ids of placed elements that exist.`);
          return;
        }
        const pages = new Set(els.map((e) => e.page));
        if (pages.size > 1) {
          errors.push(`${where}: a group's elements must be on one page.`);
          return;
        }
        for (const e of els) autoSize(e);
        const u = union(els.map(rectOf).filter((r): r is BoardRect => !!r))!;
        const sid = newElementId(board);
        const section: BoardElementBase = { id: sid, type: 'section', rev: 1, page: els[0].page, x: u.x - GAP, y: u.y - SECTION_TITLE - 8, w: u.w + GAP * 2, h: u.h + SECTION_TITLE + 8 + GAP, text: typeof op.title === 'string' ? op.title : '', by };
        if (typeof op.color === 'string') section.color = op.color;
        const outer = sectionOf(board, els[0]);
        if (outer && els.every((e) => sectionOf(board, e)?.id === outer.id)) section.section = outer.id;
        // Sections go behind everything but other sections.
        const firstNonSection = board.elements.findIndex((e) => e.type !== 'section');
        board.elements.splice(firstNonSection < 0 ? board.elements.length : firstNonSection, 0, section);
        index = byId();
        added.add(sid);
        if (typeof op.key === 'string') keys[op.key] = sid;
        for (const e of els) {
          e.section = sid;
          touch(e.id);
        }
        if (isRecord(op.layout) && LAYOUT_KINDS.includes((op.layout as unknown as LayoutSpec).kind)) for (const x of layoutSection(board, section, op.layout as unknown as LayoutSpec, els.map((e) => e.id))) touch(x);
        for (const x of makeRoom(board, section, 'right')) touch(x);
        if (section.section) {
          const s = index.get(section.section);
          if (s) for (const x of fitSectionSafe(board, s)) touch(x);
        }
        return;
      }
      case 'layout': {
        const spec = op.layout as LayoutSpec | undefined;
        if (!isRecord(spec) || !LAYOUT_KINDS.includes(spec.kind)) {
          errors.push(`${where}: layout needs layout.kind: ${LAYOUT_KINDS.join(', ')}.`);
          return;
        }
        if (op.id !== undefined) {
          const id = resolve(op.id) as string;
          const s = checkRev(id, op.rev, 'layout');
          if (!s) return;
          if (s.type !== 'section') {
            errors.push(`${where}: layout with id needs a section; pass ids to lay out loose elements.`);
            return;
          }
          const items = Array.isArray(op.ids) ? (op.ids as unknown[]).map(resolve).filter((x): x is string => typeof x === 'string') : undefined;
          s.layout = spec;
          touch(s.id);
          for (const x of layoutSection(board, s, spec, items)) touch(x);
          for (const x of makeRoom(board, s, 'right')) touch(x);
          return;
        }
        const ids = Array.isArray(op.ids) ? (op.ids as unknown[]).map(resolve).filter((x): x is string => typeof x === 'string') : [];
        const els = ids.map((x) => index.get(x)).filter((e): e is BoardElementBase => !!e);
        if (!els.length || els.length !== ids.length) {
          errors.push(`${where}: layout needs id (a section) or ids that exist.`);
          return;
        }
        for (const e of els) autoSize(e);
        const placed = els.filter((e) => typeof e.x === 'number' && typeof e.y === 'number');
        const origin = placed.length ? { x: Math.min(...placed.map((e) => e.x as number)), y: Math.min(...placed.map((e) => e.y as number)) } : openGround(board, els[0].page, 400, 300);
        for (const x of layoutItems(board, els, spec, origin)) touch(x);
        const holders = new Set(els.map((e) => sectionOf(board, e)?.id).filter((x): x is string => !!x));
        for (const h of holders) {
          const s = index.get(h);
          if (s) for (const x of fitSectionSafe(board, s)) touch(x);
        }
        return;
      }
      default:
        errors.push(`${where}: unknown op ${String(op.op)}.`);
    }
  });

  if (board.elements.length > MAX_ELEMENTS) errors.push(`A board holds at most ${MAX_ELEMENTS} elements; this batch would make ${board.elements.length}.`);
  if (errors.length) return { ok: false, errors, stale };

  for (const id of changed) {
    const el = board.elements.find((e) => e.id === id);
    if (el) el.rev = (typeof el.rev === 'number' ? el.rev : 1) + 1;
  }
  if (input.release) board.claims = (board.claims ?? []).filter((c) => c.by !== by);
  const anything = added.size || changed.size || removed.size;
  if (anything) {
    board.version += 1;
    const entry = { version: board.version, by, at: now.toISOString(), added: [...added], changed: [...changed], removed: [...removed], ...(votes.length ? { votes } : {}) };
    board.changeLog = [...(board.changeLog ?? []), entry].slice(-MAX_CHANGE_LOG);
  } else if (!input.claim && !input.release) {
    notes.push('Nothing changed.');
  }
  return { ok: true, board, added: [...added], changed: [...changed], removed: [...removed], keys, notes };
}

/** The next free spot in a section: the next cell of its layout, else after its last member. */
function nextSlot(board: Board, section: BoardElementBase, el: BoardElementBase): { x: number; y: number } {
  const members = membersOf(board, section).filter((m) => m.id !== el.id);
  const left = (section.x as number) + GAP;
  const top = (section.y as number) + SECTION_TITLE + 8;
  if (!members.length) return { x: left, y: top };
  const rects = members.map(rectOf).filter((r): r is BoardRect => !!r);
  const u = union(rects)!;
  const lastRowTop = Math.max(...rects.map((r) => r.y));
  const rowRects = rects.filter((r) => r.y >= lastRowTop - 4);
  const rowRight = Math.max(...rowRects.map((r) => r.x + r.w));
  const maxWidth = Math.max((section.w as number) - GAP * 2, u.w);
  if (rowRight + GAP + (el.w as number) - left <= Math.max(maxWidth, 3 * ((el.w as number) + GAP))) return { x: rowRight + GAP, y: lastRowTop };
  return { x: left, y: u.y + u.h + GAP };
}
