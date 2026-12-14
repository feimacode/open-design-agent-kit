// The board format (openspec add-board-format): `board.json` is the source of
// truth for a board; `index.html` is rendered from it. One neutral element
// model that maps to Claude Whiteboards, Miro, tldraw and Excalidraw
// (add-board-bridge). Unknown fields are kept on read and write.

export const BOARD_FORMAT_VERSION = 1;
export const BOARD_FILE = 'board.json';
export const BOARD_ENTRY = 'index.html';
export const BOARD_VIEW_FILE = '.view.json';
export const BOARD_SURFACE = 'board';
export const BOARD_SKILL_ID = 'feima-design-board';
export const BOARDS_DIR = 'boards';
export const MAX_ELEMENTS = 800;
export const MAX_CHANGE_LOG = 200;
export const CLAIM_TTL_MS = 2 * 60 * 1000;

export const ELEMENT_TYPES = ['note', 'shape', 'text', 'section', 'arrow', 'table', 'image', 'sketch', 'drawing', 'embed', 'link', 'vote'] as const;
export type ElementType = (typeof ELEMENT_TYPES)[number];

export const SHAPE_KINDS = ['rect', 'rounded', 'pill', 'ellipse', 'diamond', 'hexagon', 'database', 'document', 'cloud', 'person', 'parallelogram'] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];

/** Named fills: a design system can restyle them without editing elements. */
export const FILL_COLOURS: Record<string, string> = {
  yellow: '#fff3a8',
  peach: '#ffd9b8',
  pink: '#ffd1dc',
  green: '#cdeccf',
  blue: '#cfe3ff',
  purple: '#e2d6ff',
  white: '#ffffff',
  grey: '#ececec',
};
/** Named ink for words, lines and outlines. */
export const INK_COLOURS: Record<string, string> = {
  ink: '#1f1f1f',
  terracotta: '#c0573e',
  blue: '#2f6fd6',
  green: '#2e8a4b',
  purple: '#7b4fd1',
  grey: '#777777',
};

export const TEXT_SIZES: Record<string, number> = { small: 14, body: 16, large: 28, title: 48, huge: 96 };
export type TextSize = 'small' | 'body' | 'large' | 'title' | 'huge';
export const SIDES = ['top', 'right', 'bottom', 'left'] as const;
export type Side = (typeof SIDES)[number];

export interface BoardElementBase {
  id: string;
  type: ElementType;
  rev: number;
  page: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** The section this element sits in, when it was placed in one. */
  section?: string;
  /** Group ids: elements that move together. */
  groups?: string[];
  locked?: boolean;
  /** Who wrote it last: "agent" or a person's display name. */
  by?: string;
  /** Kept for round trips with other boards (add-board-bridge): { source: { service, id } } and fields a format can't hold. */
  extra?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface BoardPage {
  id: string;
  name: string;
  at: number;
}

export interface BoardClaim {
  by: string;
  label?: string;
  region?: { x: number; y: number; w: number; h: number; page?: string };
  ids?: string[];
  until: string;
}

export interface ChangeLogEntry {
  version: number;
  by: string;
  at: string;
  added: string[];
  changed: string[];
  removed: string[];
  votes?: string[];
}

export interface Board {
  formatVersion: number;
  title: string;
  summary?: string;
  version: number;
  nextId: number;
  pages: BoardPage[];
  /** Back to front. */
  elements: BoardElementBase[];
  claims?: BoardClaim[];
  changeLog?: ChangeLogEntry[];
  /** When the board is shared as a room (add-board-sharing). */
  room?: { url: string; viewUrl?: string; id: string };
  /** Imported boards (add-board-bridge). */
  origin?: { service: string; url?: string; importedAt: string };
  [key: string]: unknown;
}

export function emptyBoard(title: string): Board {
  return { formatVersion: BOARD_FORMAT_VERSION, title, version: 1, nextId: 1, pages: [{ id: 'p1', name: 'Page 1', at: 1 }], elements: [], claims: [], changeLog: [] };
}

const ID_RE = /^[A-Za-z0-9_.~:@+-]{1,40}$/;
export function isElementId(id: unknown): id is string {
  return typeof id === 'string' && ID_RE.test(id) && !/^\.+$/.test(id);
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export function fillColour(name: unknown, fallback = FILL_COLOURS.yellow): string {
  if (typeof name !== 'string') return fallback;
  if (/^#[0-9a-fA-F]{6}$/.test(name)) return name;
  return FILL_COLOURS[name] ?? fallback;
}

export function inkColour(name: unknown, fallback = INK_COLOURS.ink): string {
  if (typeof name !== 'string') return fallback;
  if (/^#[0-9a-fA-F]{6}$/.test(name)) return name;
  return INK_COLOURS[name] ?? fallback;
}

export function textSizePx(size: unknown, fallback = 16): number {
  if (typeof size === 'number' && size >= 8 && size <= 200) return size;
  return typeof size === 'string' && TEXT_SIZES[size] ? TEXT_SIZES[size] : fallback;
}

/** Default font size of an element's words, by type. */
export function elementFontPx(el: BoardElementBase): number {
  if (el.type === 'text') return textSizePx(el.size, 16);
  if (el.type === 'section') return 16;
  return textSizePx(el.size, 15);
}

/** Words an element shows, for outlines, checks and search. */
export function elementWords(el: BoardElementBase): string {
  if (typeof el.text === 'string') return el.text;
  if (el.type === 'link' && typeof el.title === 'string') return el.title;
  if (el.type === 'table' && Array.isArray(el.rows)) return (el.rows as unknown[]).map((r) => (Array.isArray(r) ? r.join(' | ') : '')).join('\n');
  if (el.type === 'image' && typeof el.alt === 'string') return el.alt;
  if (el.type === 'sketch' && typeof el.title === 'string') return el.title;
  if (el.type === 'embed' && typeof el.title === 'string') return el.title;
  if (el.type === 'drawing' && typeof el.title === 'string') return el.title;
  return '';
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

/** Checks one element's own fields (not its links to others). */
export function validateElement(el: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const id = String(el.id ?? '?');
  if (!isElementId(el.id)) errors.push(`Element id ${JSON.stringify(el.id)} is not a valid id (1 to 40 letters, digits or _.~:@+-).`);
  if (!ELEMENT_TYPES.includes(el.type as ElementType)) errors.push(`${id}: type must be one of ${ELEMENT_TYPES.join(', ')}.`);
  for (const k of ['x', 'y', 'w', 'h'] as const) {
    if (el[k] !== undefined && (typeof el[k] !== 'number' || !Number.isFinite(el[k] as number))) errors.push(`${id}: ${k} must be a number.`);
  }
  for (const k of ['w', 'h'] as const) {
    if (typeof el[k] === 'number' && (el[k] as number) <= 0) errors.push(`${id}: ${k} must be above 0.`);
  }
  if (el.type === 'shape' && el.kind !== undefined && !SHAPE_KINDS.includes(el.kind as ShapeKind)) errors.push(`${id}: kind must be one of ${SHAPE_KINDS.join(', ')}.`);
  if (el.type === 'arrow') {
    const endOk = (v: unknown) => isElementId(v) || (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number'));
    if (!endOk(el.from)) errors.push(`${id}: an arrow needs from: an element id or [x, y].`);
    if (!endOk(el.to)) errors.push(`${id}: an arrow needs to: an element id or [x, y].`);
    for (const s of ['fromSide', 'toSide'] as const) if (el[s] !== undefined && !SIDES.includes(el[s] as Side)) errors.push(`${id}: ${s} must be top, right, bottom or left.`);
  }
  if (el.type === 'table' && el.rows !== undefined && !(Array.isArray(el.rows) && (el.rows as unknown[]).every((r) => Array.isArray(r)))) errors.push(`${id}: rows must be a list of rows, each a list of cells.`);
  if (el.type === 'link' && typeof el.design !== 'string' && typeof el.href !== 'string') errors.push(`${id}: a link needs design (a kit design id or entry path) or href.`);
  if (el.type === 'vote' && !isElementId(el.on)) errors.push(`${id}: a vote needs on: the id of the element voted for.`);
  if (el.type === 'image' && typeof el.src !== 'string') errors.push(`${id}: an image needs src (a file in the board folder or a data: URI).`);
  if (el.type === 'sketch' && typeof el.html !== 'string') errors.push(`${id}: a sketch needs html (the rough screen).`);
  if (el.type === 'drawing' && typeof el.svg !== 'string') errors.push(`${id}: a drawing needs svg.`);
  if (el.type === 'embed' && typeof el.html !== 'string') errors.push(`${id}: an embed needs html.`);
  if (el.text !== undefined && typeof el.text !== 'string') errors.push(`${id}: text must be a string.`);
  if (typeof el.text === 'string' && el.text.length > 4000) errors.push(`${id}: text is over 4,000 characters.`);
  for (const big of ['html', 'svg'] as const) {
    if (typeof el[big] === 'string' && (el[big] as string).length > 200_000) errors.push(`${id}: ${big} is over 200 KB.`);
  }
  return errors;
}

/** Validates a whole board, including links between elements. */
export function validateBoard(raw: unknown): ValidationResult & { board?: Board } {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ['A board must be a JSON object.'] };
  if (typeof raw.title !== 'string') errors.push('title must be a string.');
  if (!Array.isArray(raw.elements)) errors.push('elements must be a list.');
  if (!Array.isArray(raw.pages) || !(raw.pages as unknown[]).length) errors.push('pages must be a list with at least one page.');
  if (errors.length) return { ok: false, errors };
  const board = raw as unknown as Board;
  if (typeof board.version !== 'number') board.version = 1;
  if (typeof board.nextId !== 'number') board.nextId = 1;
  if (typeof board.formatVersion !== 'number') board.formatVersion = BOARD_FORMAT_VERSION;
  const ids = new Set<string>();
  const pageIds = new Set(board.pages.map((p) => p.id));
  for (const el of board.elements) {
    errors.push(...validateElement(el));
    if (ids.has(el.id)) errors.push(`Element id ${el.id} is used twice.`);
    ids.add(el.id);
    if (typeof el.rev !== 'number') el.rev = 1;
    if (typeof el.page !== 'string') el.page = board.pages[0].id;
    if (!pageIds.has(el.page)) errors.push(`${el.id}: page ${el.page} does not exist.`);
  }
  for (const el of board.elements) {
    if (el.type === 'arrow') {
      for (const end of [el.from, el.to]) if (typeof end === 'string' && !ids.has(end)) errors.push(`${el.id}: arrow end ${end} does not exist.`);
    }
    if (el.type === 'vote' && typeof el.on === 'string' && !ids.has(el.on)) errors.push(`${el.id}: vote is on ${el.on}, which does not exist.`);
    if (typeof el.section === 'string' && !ids.has(el.section)) delete el.section;
  }
  if (board.elements.length > MAX_ELEMENTS) errors.push(`A board holds at most ${MAX_ELEMENTS} elements; this one has ${board.elements.length}.`);
  return errors.length ? { ok: false, errors } : { ok: true, errors: [], board };
}

/** Raises nextId above every e<number> id on the board. */
export function syncNextId(board: Board): void {
  let max = board.nextId - 1;
  for (const el of board.elements) {
    const m = /^e(\d+)$/.exec(el.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  board.nextId = max + 1;
}

export function newElementId(board: Board): string {
  syncNextId(board);
  return `e${board.nextId++}`;
}
