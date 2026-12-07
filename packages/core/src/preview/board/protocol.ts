// Messages between the board canvas (in the board page) and the server, carried
// by the preview bridge and the preview's own transport (openspec add-board-canvas).
// Plain data only: this file is bundled into the page.

export interface BoardViewReport {
  selected?: string[];
  editing?: string;
  page?: string;
  viewport?: { x: number; y: number; w: number; h: number };
}

export type BoardRequest =
  | { kind: 'load' }
  | { kind: 'since'; version: number }
  | { kind: 'ops'; ops: unknown[] }
  | { kind: 'view'; view: BoardViewReport }
  | { kind: 'ask'; text: string; selected?: string[] };

/** One element as the canvas needs it: the board's JSON for that element. */
export type ClientElement = Record<string, unknown> & { id: string; type: string; rev: number; x?: number; y?: number; w?: number; h?: number; page: string; text?: string; section?: string };

export interface ClientBoard {
  title: string;
  version: number;
  pages: Array<{ id: string; name: string; at: number }>;
  elements: ClientElement[];
  claims: Array<{ by: string; label?: string; until: string; ids?: string[]; region?: { x: number; y: number; w: number; h: number; page?: string } }>;
}

export interface PageRender {
  id: string;
  name: string;
  /** The page's plane: its elements and arrows, positioned in board coordinates. */
  html: string;
  bounds: { x: number; y: number; w: number; h: number };
}

export type BoardReply =
  | { ok: true; version: number; changed: boolean; board?: ClientBoard; pages?: PageRender[]; added?: string[]; keys?: Record<string, string>; message?: string }
  | { ok: false; version: number; errors: string[]; staleBy?: string; board?: ClientBoard; pages?: PageRender[] };

export const BOARD_POLL_MS = 2000;

/** What a shared board's view link may send: votes only (comments go through the Ask box). */
export function viewerMayDo(op: unknown): boolean {
  if (!op || typeof op !== 'object') return false;
  const o = op as { op?: unknown; element?: unknown };
  return o.op === 'add' && typeof o.element === 'object' && o.element !== null && (o.element as { type?: unknown }).type === 'vote';
}
