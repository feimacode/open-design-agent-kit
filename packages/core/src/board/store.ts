// Boards on disk (openspec add-board-format): a board folder holds
// board.json (the source), index.html (rendered after every batch) and its
// assets, registered as an artifact with metadata.surface "board".
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exportsForKind } from '../export/exportFormats';
import { listCheckRuns, readCheckRunImage } from '../export/checkHistory';
import { readDesignRecords } from '../library/libraryIndex';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { readArtifactComments } from '../workspace/artifactComments';
import { applyOps, type ApplyInput, type ApplyResult } from './ops';
import { renderBoardHtml } from './render';
import { boardContext, type BoardView, type BoardCommentSummary } from './context';
import {
  BOARD_ENTRY,
  BOARD_FILE,
  BOARD_SKILL_ID,
  BOARD_SURFACE,
  BOARD_VIEW_FILE,
  BOARDS_DIR,
  emptyBoard,
  validateBoard,
  type Board,
  type BoardElementBase,
} from './schema';

export interface BoardRef {
  workspaceRoot: string;
  /** Workspace-relative: the board's index.html, its board.json or its folder. */
  entryPath: string;
}

/** Normalises a board reference to its index.html entry path, workspace-relative with forward slashes. */
export function boardEntryPath(entryPath: string): string {
  let p = entryPath.replace(/\\/g, '/').replace(/\/+$/, '');
  if (p.endsWith(`/${BOARD_FILE}`) || p === BOARD_FILE) p = path.posix.join(path.posix.dirname(p), BOARD_ENTRY);
  else if (!p.endsWith('.html')) p = path.posix.join(p, BOARD_ENTRY);
  return p;
}

function boardDir(entryPath: string): string {
  return path.posix.dirname(boardEntryPath(entryPath));
}

function abs(workspaceRoot: string, rel: string): string {
  const a = path.resolve(workspaceRoot, rel);
  const within = path.relative(path.resolve(workspaceRoot), a);
  if (within.startsWith('..') || path.isAbsolute(within)) throw new Error(`${rel} is outside the workspace.`);
  return a;
}

export function isBoardManifest(manifest: JsonRecord | null | undefined): boolean {
  const meta = manifest?.metadata;
  return !!meta && typeof meta === 'object' && (meta as JsonRecord).surface === BOARD_SURFACE;
}

/** Whether an entry is a board: registered with metadata.surface "board", or an index.html beside a board.json. */
export async function isBoard(workspaceRoot: string, entryPath: string): Promise<boolean> {
  const art = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  if (isBoardManifest(art?.manifest)) return true;
  if (!entryPath.replace(/\\/g, '/').endsWith(`/${BOARD_ENTRY}`)) return false;
  return fs
    .access(abs(workspaceRoot, path.posix.join(boardDir(entryPath), BOARD_FILE)))
    .then(() => true)
    .catch(() => false);
}

export async function readBoard(ref: BoardRef): Promise<{ board: Board; entryPath: string } | { error: string }> {
  const entryPath = boardEntryPath(ref.entryPath);
  const file = path.posix.join(boardDir(entryPath), BOARD_FILE);
  let raw: unknown;
  try {
    raw = JSON.parse(await fs.readFile(abs(ref.workspaceRoot, file), 'utf8'));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return { error: code === 'ENOENT' ? `There is no board at ${entryPath} (no ${file}). create_feima_design_board makes one.` : `Couldn't read ${file}: ${err instanceof Error ? err.message : String(err)}` };
  }
  const valid = validateBoard(raw);
  if (!valid.ok || !valid.board) return { error: `${file} isn't a valid board: ${valid.errors.slice(0, 5).join(' ')}` };
  return { board: valid.board, entryPath };
}

async function atomicWrite(file: string, content: string): Promise<void> {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, content, 'utf8');
  await fs.rename(tmp, file);
}

/** Writes board.json, renders index.html and (re)writes the manifest. Returns whether index.html had been edited by hand. */
export async function writeBoard(ref: BoardRef, board: Board): Promise<{ handEdited: boolean }> {
  const entryPath = boardEntryPath(ref.entryPath);
  const dir = abs(ref.workspaceRoot, boardDir(entryPath));
  await fs.mkdir(dir, { recursive: true });
  const entryAbs = path.join(dir, BOARD_ENTRY);
  let handEdited = false;
  const previous = await fs.readFile(entryAbs, 'utf8').catch(() => undefined);
  const art = await readArtifact({ workspaceRoot: ref.workspaceRoot, entryPath }).catch(() => null);
  const prevMeta = art?.manifest?.metadata && typeof art.manifest.metadata === 'object' ? (art.manifest.metadata as JsonRecord) : {};
  const lastRender = (prevMeta.board as JsonRecord | undefined)?.renderedVersion;
  if (previous !== undefined && typeof lastRender === 'number') {
    const m = /<script type="application\/json" id="od-board-data">([^<]*)<\/script>/.exec(previous);
    let renderedVersion: number | undefined;
    try {
      renderedVersion = m ? (JSON.parse(m[1]) as { version?: number }).version : undefined;
    } catch {
      renderedVersion = undefined;
    }
    if (renderedVersion !== lastRender) handEdited = true;
  }
  await atomicWrite(path.join(dir, BOARD_FILE), JSON.stringify(board, null, 1) + '\n');
  await atomicWrite(entryAbs, renderBoardHtml(board));
  const supporting = (await fs.readdir(dir).catch(() => [] as string[])).filter((f) => f !== BOARD_ENTRY && !f.startsWith(`${BOARD_ENTRY}.`) && f !== 'exports' && !f.startsWith('.'));
  await writeArtifactManifest({
    workspaceRoot: ref.workspaceRoot,
    entryPath,
    artifactManifest: {
      kind: 'html',
      renderer: 'html',
      exports: exportsForKind('html') ?? [],
      title: board.title,
      sourceSkillId: BOARD_SKILL_ID,
      supportingFiles: supporting,
      metadata: {
        ...prevMeta,
        surface: BOARD_SURFACE,
        board: { file: BOARD_FILE, version: board.version, renderedVersion: board.version, elements: board.elements.length, pages: board.pages.length },
        ...(board.origin ? { origin: board.origin } : {}),
        ...(board.room ? { room: { url: board.room.url, id: board.room.id } } : {}),
      },
    },
  });
  return { handEdited };
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/g, '') || 'board'
  );
}

const locks = new Map<string, Promise<unknown>>();
/** One writer at a time per board in this process; ops from the canvas and the agent queue up. */
export async function withBoardLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const mine = new Promise<void>((r) => (release = r));
  const chained = prev.then(() => mine);
  locks.set(key, chained);
  await prev.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(key) === chained) locks.delete(key);
  }
}

export interface CreateBoardInput {
  workspaceRoot: string;
  outputDir: string;
  title: string;
  summary?: string;
  /** Folder name under boards/ (default from the title). */
  name?: string;
  /** A product folder to put the board under, when the library groups by product. */
  folder?: string;
  ops?: unknown[];
  by?: string;
}

export type BoardWriteResult =
  | { ok: true; entryPath: string; board: Board; added: string[]; changed: string[]; removed: string[]; keys: Record<string, string>; notes: string[]; handEdited?: boolean }
  | { ok: false; errors: string[]; stale: BoardElementBase[]; entryPath?: string };

export async function createBoard(input: CreateBoardInput): Promise<BoardWriteResult> {
  const title = (input.title ?? '').trim();
  if (!title) return { ok: false, errors: ['Pass title: what the board is about, e.g. "Onboarding ideas".'], stale: [] };
  const base = input.folder ? input.folder.replace(/\\/g, '/').replace(/\/+$/, '') : path.posix.join(input.outputDir, BOARDS_DIR);
  let slug = slugify(input.name ?? title);
  let n = 2;
  while (await fs.access(abs(input.workspaceRoot, path.posix.join(base, slug))).then(() => true, () => false)) slug = `${slugify(input.name ?? title)}-${n++}`;
  const entryPath = path.posix.join(base, slug, BOARD_ENTRY);
  let board = emptyBoard(title);
  if (input.summary) board.summary = input.summary;
  let result: ApplyResult | undefined;
  if (input.ops?.length) {
    result = applyOps(board, { ops: input.ops, by: input.by });
    if (!result.ok) return { ok: false, errors: result.errors, stale: [] };
    board = result.board;
    board.version = 1;
    board.changeLog = [];
  }
  await resolveLinks(input.workspaceRoot, input.outputDir, entryPath, board);
  await writeBoard({ workspaceRoot: input.workspaceRoot, entryPath }, board);
  return { ok: true, entryPath, board, added: result?.ok ? result.added : [], changed: [], removed: [], keys: result?.ok ? result.keys : {}, notes: result?.ok ? result.notes : [] };
}

export interface UpdateBoardInput extends BoardRef, Omit<ApplyInput, 'ops'> {
  outputDir: string;
  ops: unknown[];
}

export async function updateBoard(input: UpdateBoardInput): Promise<BoardWriteResult> {
  const entryPath = boardEntryPath(input.entryPath);
  return withBoardLock(`${path.resolve(input.workspaceRoot)}::${entryPath}`, async () => {
    const read = await readBoard({ workspaceRoot: input.workspaceRoot, entryPath });
    if ('error' in read) return { ok: false, errors: [read.error], stale: [], entryPath };
    const result = applyOps(read.board, { ops: input.ops, by: input.by, claim: input.claim, release: input.release, now: input.now });
    if (!result.ok) return { ...result, entryPath };
    await resolveLinks(input.workspaceRoot, input.outputDir, entryPath, result.board, new Set(result.added.concat(result.changed)));
    const { handEdited } = await writeBoard({ workspaceRoot: input.workspaceRoot, entryPath }, result.board);
    notifyBoardChanged(input.workspaceRoot, entryPath, result.board.version);
    return { ...result, entryPath, handEdited };
  });
}

/** Fills in link cards that name a kit design: its title, entry and latest check screenshot as a thumbnail. */
export async function resolveLinks(workspaceRoot: string, outputDir: string, entryPath: string, board: Board, only?: Set<string>): Promise<void> {
  const links = board.elements.filter((e) => e.type === 'link' && typeof e.design === 'string' && (!only || only.has(e.id)));
  if (!links.length) return;
  let records: Awaited<ReturnType<typeof readDesignRecords>> = [];
  try {
    records = await readDesignRecords(path.resolve(workspaceRoot, outputDir));
  } catch {
    records = [];
  }
  const dir = boardDir(entryPath);
  for (const link of links) {
    const ref = String(link.design);
    const rec = records.find((r) => r.id === ref) ?? records.find((r) => path.posix.join(outputDir, r.path) === ref.replace(/\\/g, '/') || r.path === ref);
    const entry = rec ? path.posix.join(outputDir, rec.path) : ref.endsWith('.html') ? ref.replace(/\\/g, '/') : undefined;
    if (!entry) continue;
    if (typeof link.title !== 'string' && rec) link.title = rec.title;
    link.entry = entry;
    if (rec && link.design !== rec.id) link.design = rec.id;
    if (typeof link.thumbnail !== 'string') {
      const runs = await listCheckRuns(workspaceRoot, outputDir, entry);
      const run = runs.find((r) => r.images.length);
      if (run) {
        const img = await readCheckRunImage(workspaceRoot, outputDir, entry, run.id, run.images[0].file);
        if (img) {
          const rel = `assets/link-${link.id}.jpg`;
          await fs.mkdir(abs(workspaceRoot, path.posix.join(dir, 'assets')), { recursive: true });
          await fs.writeFile(abs(workspaceRoot, path.posix.join(dir, rel)), img);
          link.thumbnail = rel;
        }
      }
    }
  }
}

type BoardListener = (event: { workspaceRoot: string; entryPath: string; version: number }) => void;
const boardListeners = new Set<BoardListener>();
/** The browser preview listens, to push new versions to open canvases. */
export function onBoardChanged(listener: BoardListener): () => void {
  boardListeners.add(listener);
  return () => boardListeners.delete(listener);
}
export function notifyBoardChanged(workspaceRoot: string, entryPath: string, version: number): void {
  for (const l of boardListeners) {
    try {
      l({ workspaceRoot, entryPath, version });
    } catch {
      // a listener's problem is not the writer's
    }
  }
}

export async function writeBoardView(ref: BoardRef, view: Omit<BoardView, 'at'> & { at?: string }): Promise<void> {
  const file = abs(ref.workspaceRoot, path.posix.join(boardDir(ref.entryPath), BOARD_VIEW_FILE));
  const clean: BoardView = { at: view.at ?? new Date().toISOString() };
  if (Array.isArray(view.selected)) clean.selected = view.selected.filter((s) => typeof s === 'string').slice(0, 50);
  if (view.viewport && typeof view.viewport === 'object') clean.viewport = view.viewport;
  if (typeof view.page === 'string') clean.page = view.page;
  if (typeof view.editing === 'string') clean.editing = view.editing;
  if (typeof view.by === 'string') clean.by = view.by.slice(0, 60);
  await atomicWrite(file, JSON.stringify(clean) + '\n');
}

export async function readBoardView(ref: BoardRef): Promise<BoardView | undefined> {
  try {
    return JSON.parse(await fs.readFile(abs(ref.workspaceRoot, path.posix.join(boardDir(ref.entryPath), BOARD_VIEW_FILE)), 'utf8')) as BoardView;
  } catch {
    return undefined;
  }
}

/** Comments on a board, anchored to element ids where the preview recorded one. */
export async function boardComments(ref: BoardRef): Promise<BoardCommentSummary[]> {
  const comments = await readArtifactComments(ref.workspaceRoot, boardEntryPath(ref.entryPath)).catch(() => []);
  return comments.map((c) => ({ id: c.id, on: c.elementId, author: (c as { author?: string }).author, text: c.note, status: c.status }));
}

export async function getBoardContext(input: BoardRef & { detail?: 'outline' | 'full'; ids?: string[]; sinceVersion?: number; page?: string }): Promise<string> {
  const read = await readBoard(input);
  if ('error' in read) return read.error;
  const [view, comments] = await Promise.all([readBoardView({ workspaceRoot: input.workspaceRoot, entryPath: read.entryPath }), boardComments({ workspaceRoot: input.workspaceRoot, entryPath: read.entryPath })]);
  return boardContext({ board: read.board, entryPath: read.entryPath, detail: input.detail, ids: input.ids, sinceVersion: input.sinceVersion, page: input.page, view, comments });
}

/** The reply to a write: what changed, with the new revisions so the agent can keep going without a read. */
export function formatBoardWrite(result: BoardWriteResult, verb: 'created' | 'updated'): string {
  if (!result.ok) {
    const lines = [`Nothing was changed${result.entryPath ? ` on ${result.entryPath}` : ''}: ${result.errors.join(' ')}`];
    if (result.stale.length) {
      lines.push('Current state of the elements that changed since you read them:');
      lines.push('```json', JSON.stringify(result.stale), '```');
      lines.push('Send the batch again with these revisions, keeping the other person\'s change.');
    }
    return lines.join('\n');
  }
  const b = result.board;
  const revs = (ids: string[]) =>
    ids
      .map((id) => b.elements.find((e) => e.id === id))
      .filter((e): e is BoardElementBase => !!e)
      .map((e) => `${e.id} r${e.rev}`)
      .join(', ');
  const lines = [`Board ${verb}: ${result.entryPath} (version ${b.version}, ${b.elements.length} elements).`];
  if (result.added.length) lines.push(`Added: ${revs(result.added)}.`);
  if (result.changed.length) lines.push(`Changed: ${revs(result.changed)}.`);
  if (result.removed.length) lines.push(`Removed: ${result.removed.join(', ')}.`);
  const keys = Object.entries(result.keys);
  if (keys.length) lines.push(`Keys: ${keys.map(([k, v]) => `$${k} = ${v}`).join(', ')}.`);
  if (result.handEdited) lines.push('Note: index.html had been edited by hand; it is rendered from board.json, so that edit was replaced. Change the board with ops instead.');
  lines.push(...result.notes);
  const claims = (b.claims ?? []).filter((c) => Date.parse(c.until) > Date.now());
  if (claims.length) lines.push(`Active claim${claims.length === 1 ? '' : 's'}: ${claims.map((c) => c.by).join(', ')}. Pass release: true with your last write.`);
  return lines.join('\n');
}
