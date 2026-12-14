// The server side of the board canvas (openspec add-board-canvas): one entry
// point every host's transport calls (the browser preview's POST /api/board,
// the MCP App's app-only tools, the VS Code extension host).
import { randomUUID } from 'node:crypto';
import { readBoard, updateBoard, writeBoardView } from '../../board/store';
import { renderPage, voteCounts } from '../../board/render';
import { boardEntryPath } from '../../board/store';
import type { Board } from '../../board/schema';
import { mergeArtifactComments } from '../../workspace/artifactComments';
import { roomCanvasRequest, type RoomTransport } from '../../board/room';
import type { BoardReply, BoardRequest, ClientBoard, PageRender } from './protocol';

export interface BoardApiInput {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  request: unknown;
  /** Who is editing: the person's name where the host knows it. */
  by?: string;
  host?: 'browser' | 'mcp-app' | 'vscode';
  /** A shared board's room transport (the hosted gateway's own); by default HTTPS to the room's server. */
  rooms?: RoomTransport;
}

const MAX_OPS = 200;

function clientBoard(board: Board): ClientBoard {
  return {
    title: board.title,
    version: board.version,
    pages: board.pages.map((p) => ({ id: p.id, name: p.name, at: p.at })),
    elements: board.elements as ClientBoard['elements'],
    claims: (board.claims ?? []).filter((c) => Date.parse(c.until) > Date.now()),
  };
}

function pagesOf(board: Board): PageRender[] {
  const votes = voteCounts(board);
  return [...board.pages]
    .sort((a, b) => a.at - b.at)
    .map((p) => {
      const { html, bounds } = renderPage(board, p.id, { votes });
      return { id: p.id, name: p.name, html, bounds };
    });
}

function full(board: Board): { board: ClientBoard; pages: PageRender[] } {
  return { board: clientBoard(board), pages: pagesOf(board) };
}

export function isBoardRequest(v: unknown): v is BoardRequest {
  if (!v || typeof v !== 'object') return false;
  const k = (v as { kind?: unknown }).kind;
  return k === 'load' || k === 'since' || k === 'ops' || k === 'view' || k === 'ask';
}

export async function handleBoardRequest(input: BoardApiInput): Promise<BoardReply> {
  const ref = { workspaceRoot: input.workspaceRoot, entryPath: boardEntryPath(input.entryPath) };
  const request = input.request;
  if (!isBoardRequest(request)) return { ok: false, version: 0, errors: ['Not a board request.'] };
  const by = typeof input.by === 'string' && input.by.trim() ? input.by.trim().slice(0, 60) : 'person';
  // A shared board: the room is the live copy (openspec add-board-sharing).
  // The owner's view and Ask stay here, for their own agent.
  const shared = request.kind === 'view' || request.kind === 'ask' ? undefined : await roomCanvasRequest(ref, input.rooms, request, by === 'person' ? undefined : by);
  if (shared) return shared;
  switch (request.kind) {
    case 'load': {
      const read = await readBoard(ref);
      if ('error' in read) return { ok: false, version: 0, errors: [read.error] };
      return { ok: true, version: read.board.version, changed: true, ...full(read.board) };
    }
    case 'since': {
      const read = await readBoard(ref);
      if ('error' in read) return { ok: false, version: 0, errors: [read.error] };
      // Claims expire without a version change, so a board with claims is always sent.
      const changed = read.board.version !== request.version;
      if (!changed && !(read.board.claims ?? []).length) return { ok: true, version: read.board.version, changed: false };
      return { ok: true, version: read.board.version, changed, ...full(read.board) };
    }
    case 'ops': {
      if (!Array.isArray(request.ops) || request.ops.length > MAX_OPS) return { ok: false, version: 0, errors: [`Send between 1 and ${MAX_OPS} ops.`] };
      const result = await updateBoard({ ...ref, outputDir: input.outputDir, ops: request.ops, by });
      if (!result.ok) {
        const read = await readBoard(ref);
        const staleBy = result.stale.map((e) => (typeof e.by === 'string' ? e.by : '')).find(Boolean);
        if ('error' in read) return { ok: false, version: 0, errors: result.errors };
        return { ok: false, version: read.board.version, errors: result.errors, staleBy, ...full(read.board) };
      }
      return { ok: true, version: result.board.version, changed: true, added: result.added, keys: result.keys, ...full(result.board) };
    }
    case 'view': {
      const v = request.view ?? {};
      const clean = {
        by,
        selected: Array.isArray(v.selected) ? v.selected.filter((s): s is string => typeof s === 'string').slice(0, 50) : undefined,
        editing: typeof v.editing === 'string' ? v.editing : undefined,
        page: typeof v.page === 'string' ? v.page : undefined,
        viewport:
          v.viewport && [v.viewport.x, v.viewport.y, v.viewport.w, v.viewport.h].every((n) => Number.isFinite(n))
            ? { x: Math.round(v.viewport.x), y: Math.round(v.viewport.y), w: Math.round(v.viewport.w), h: Math.round(v.viewport.h) }
            : undefined,
      };
      await writeBoardView(ref, clean);
      const read = await readBoard(ref);
      return { ok: true, version: 'error' in read ? 0 : read.board.version, changed: false };
    }
    case 'ask': {
      const text = typeof request.text === 'string' ? request.text.trim().slice(0, 2000) : '';
      if (!text) return { ok: false, version: 0, errors: ['Write what you want first.'] };
      const selected = Array.isArray(request.selected) ? request.selected.filter((s): s is string => typeof s === 'string') : [];
      const now = new Date().toISOString();
      const first = selected[0];
      // The same comment Comment mode writes (openspec fix-board-comment-picking): anchored to the board element.
      const before = await readBoard(ref);
      const e = first && !('error' in before) ? before.board.elements.find((x) => x.id === first) : undefined;
      const words = e ? String(e.text ?? e.title ?? e.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) : '';
      // No selection: about the whole board (an empty anchor still marks it a board comment).
      const board = e ? { elementId: e.id, type: e.type, page: e.page, ...(words ? { text: words } : {}) } : {};
      await mergeArtifactComments(
        input.workspaceRoot,
        ref.entryPath,
        [
          {
            id: `c-${randomUUID().slice(0, 8)}`,
            elementId: first,
            selector: first ? `[data-od-id="${first}"]` : 'body',
            htmlHint: '',
            note: selected.length > 1 ? `${text} (selected: ${selected.join(', ')})` : text,
            board,
            kind: 'ask' as const,
            status: 'open',
            createdAt: now,
            updatedAt: now,
            host: input.host,
            author: by === 'person' ? undefined : by,
          },
        ],
        [],
      );
      const read = await readBoard(ref);
      return { ok: true, version: 'error' in read ? 0 : read.board.version, changed: false, message: 'Saved for your agent as a comment on the board.' };
    }
  }
}
