// Shared pieces of the board bridge (openspec add-board-bridge): what every
// mapper returns, colour matching, and turning imported elements into ops.
import { FILL_COLOURS, INK_COLOURS, type Board, type BoardElementBase } from '../schema';

export const BRIDGE_SERVICES = ['excalidraw', 'tldraw', 'mermaid', 'miro', 'claude-whiteboard', 'figjam'] as const;
export type BridgeService = (typeof BRIDGE_SERVICES)[number];

export interface NotCarried {
  /** The element on the side it came from (a kit id on export, the source id on import). */
  id?: string;
  reason: string;
}

/** An element read from another board, before it has a kit id: `ref` is its id there. */
export interface ImportedElement {
  ref: string;
  element: Record<string, unknown>;
  /** The ref of the section (frame) it sits in. */
  in?: string;
}

export interface ImportResult {
  title?: string;
  /** Elements back to front; arrows name their ends by ref. */
  elements: ImportedElement[];
  notCarried: NotCarried[];
  /** Ask the server to lay these out (Mermaid has no positions). */
  layout?: { kind: 'tree' | 'flow'; direction: 'right' | 'down' };
  /** Pages in the source (tldraw), by the ref elements name in `page: "$<ref>"`. */
  pages?: Array<{ ref: string; name: string }>;
}

export interface ExportResult {
  /** The file's text, or the payload for the agent to send. */
  content: string;
  mime: string;
  extension: string;
  notCarried: NotCarried[];
}

function hexToRgb(hex: string): [number, number, number] | undefined {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return undefined;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function nearestWithDistance(rgb: [number, number, number], table: Record<string, string>): [string | undefined, number] {
  let best: string | undefined;
  let bestD = Infinity;
  for (const [name, value] of Object.entries(table)) {
    const v = hexToRgb(value)!;
    const d = (v[0] - rgb[0]) ** 2 + (v[1] - rgb[1]) ** 2 + (v[2] - rgb[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return [best, bestD];
}

function nearest(hex: string | undefined, table: Record<string, string>): string | undefined {
  const rgb = hex ? hexToRgb(hex) : undefined;
  return rgb ? nearestWithDistance(rgb, table)[0] : undefined;
}

/** The board fill nearest a colour from another tool (vivid colours map to their pale fill). */
export function nearestFill(hex: string | undefined): string | undefined {
  if (!hex || hex === 'transparent') return undefined;
  const rgb = hexToRgb(hex);
  if (!rgb) return undefined;
  // Try the colour as it is and lightened towards white, so a saturated tool colour lands on the matching pastel.
  const pale = rgb.map((c) => Math.round(c + (255 - c) * 0.6)) as [number, number, number];
  const [a, da] = nearestWithDistance(rgb, FILL_COLOURS);
  const [b, db] = nearestWithDistance(pale, FILL_COLOURS);
  return da <= db ? a : b;
}

export function nearestInk(hex: string | undefined): string | undefined {
  const name = nearest(hex, INK_COLOURS);
  return name === 'ink' ? undefined : name;
}

export function fillHex(name: unknown): string | undefined {
  return typeof name === 'string' ? FILL_COLOURS[name] : undefined;
}

export function inkHex(name: unknown): string {
  return (typeof name === 'string' && INK_COLOURS[name]) || INK_COLOURS.ink;
}

/** Text size name from a font size in px. */
export function sizeName(px: number | undefined): string | undefined {
  if (!px) return undefined;
  if (px >= 72) return 'huge';
  if (px >= 40) return 'title';
  if (px >= 24) return 'large';
  if (px <= 14) return 'small';
  return undefined;
}

export function plain(s: unknown): string {
  return typeof s === 'string' ? s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1') : '';
}

/** Words of a table as tab-separated lines (for targets with no tables). */
export function tableText(rows: unknown): string {
  return Array.isArray(rows) ? (rows as unknown[]).map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')).join('\t') : '')).join('\n') : '';
}

/** Elements on one page, back to front, with votes folded into counts. */
export function pageElements(board: Board, page?: string): { els: BoardElementBase[]; page: string; votes: Map<string, number> } {
  const pid = page ?? [...board.pages].sort((a, b) => a.at - b.at)[0].id;
  const votes = new Map<string, number>();
  for (const v of board.elements) if (v.type === 'vote' && typeof v.on === 'string') votes.set(v.on, (votes.get(v.on) ?? 0) + 1);
  return { els: board.elements.filter((e) => e.page === pid && e.type !== 'vote'), page: pid, votes };
}

/** A stable short id for export (targets often limit id characters). */
export function exportId(prefix: string, id: string): string {
  return `${prefix}${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;
}

/** Source id of an element imported from `service`, if it has one. */
export function sourceIdOf(el: BoardElementBase, service: string): string | undefined {
  const src = (el.extra as { source?: { service?: string; id?: string } } | undefined)?.source;
  return src && src.service === service && typeof src.id === 'string' ? src.id : undefined;
}

/**
 * Ops that bring an import onto a board: adds for new elements (keyed by
 * their ref, so arrows can name `$ref`), updates for ones already imported
 * from the same source (matched on extra.source), and a layout when the
 * source had no positions.
 */
export function importOps(board: Board | undefined, service: string, result: ImportResult): { ops: unknown[]; updated: number; added: number } {
  const existing = new Map<string, BoardElementBase>();
  if (board) for (const e of board.elements) {
    const sid = sourceIdOf(e, service);
    if (sid) existing.set(sid, e);
  }
  const kitRef = (ref: unknown): unknown => {
    if (typeof ref !== 'string') return ref;
    const e = existing.get(ref);
    return e ? e.id : `$${ref}`;
  };
  const ops: unknown[] = [];
  let updated = 0;
  let added = 0;
  const refs = new Set(result.elements.map((e) => e.ref));
  const known = (ref: unknown) => typeof ref !== 'string' || refs.has(ref) || existing.has(ref);
  // Pages: the first source page is the board's first page; others are added (or matched by name).
  const pageRef = new Map<string, string>();
  for (const [i, p] of (result.pages ?? []).entries()) {
    const same = board?.pages.find((bp) => bp.name === p.name);
    if (same) pageRef.set(p.ref, same.id);
    else if (i === 0) pageRef.set(p.ref, board ? board.pages[0].id : 'p1');
    else {
      ops.push({ op: 'page', name: p.name, key: p.ref });
      pageRef.set(p.ref, `$${p.ref}`);
    }
  }
  // Sections first, so members can go in them.
  const order = [...result.elements].sort((a, b) => Number(b.element.type === 'section') - Number(a.element.type === 'section'));
  // Arrows after the elements they join.
  order.sort((a, b) => Number(a.element.type === 'arrow') - Number(b.element.type === 'arrow'));
  for (const item of order) {
    const sourcePage = typeof item.element.page === 'string' && item.element.page.startsWith('$') ? pageRef.get(item.element.page.slice(1)) : undefined;
    const el: Record<string, unknown> = { ...item.element, page: sourcePage ?? (typeof item.element.page === 'string' && !item.element.page.startsWith('$') ? item.element.page : undefined), extra: { ...((item.element.extra as object) ?? {}), source: { service, id: item.ref } } };
    if (el.page === undefined) el.page = board ? board.pages[0].id : 'p1';
    if (el.type === 'arrow' && (!known(el.from) || !known(el.to))) continue;
    if (el.type === 'arrow') {
      el.from = kitRef(el.from);
      el.to = kitRef(el.to);
    }
    if (el.type === 'vote') el.on = kitRef(el.on);
    const prior = existing.get(item.ref);
    if (prior) {
      const set: Record<string, unknown> = { ...el };
      delete set.type;
      delete set.id;
      delete set.page;
      ops.push({ op: 'update', id: prior.id, rev: prior.rev, set });
      updated++;
    } else {
      ops.push({ op: 'add', key: item.ref, element: el, ...(item.in ? { in: kitRef(item.in) } : {}) });
      added++;
    }
  }
  if (result.layout && added) {
    const fresh = result.elements.filter((e) => e.element.type !== 'arrow' && !existing.has(e.ref));
    // Each section's members first, then everything at the top level (sections move with their members).
    for (const s of fresh.filter((e) => e.element.type === 'section')) {
      if (fresh.some((e) => e.in === s.ref)) ops.push({ op: 'layout', id: `$${s.ref}`, layout: result.layout });
    }
    const top = fresh.filter((e) => !e.in).map((e) => `$${e.ref}`);
    if (top.length > 1) ops.push({ op: 'layout', ids: top, layout: result.layout });
  }
  return { ops, updated, added };
}
