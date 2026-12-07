// Shared boards (openspec add-board-sharing): while a board is shared, a room
// on the gateway is the live copy. The owner's library keeps the board with
// `room` set and a hidden .room.json (the room's server, id and agent token);
// reads pull the room's state back, and ops go to the room.
//
// The transport is an interface so the hosted gateway can serve its own rooms
// in-process; a local server reaches the gateway over HTTPS.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { ArtifactComment } from '../workspace/artifactComments';
import { mergeArtifactComments, readArtifactComments } from '../workspace/artifactComments';
import type { BoardReply, BoardRequest } from '../preview/board/protocol';
import { validateBoard, type Board, type BoardElementBase } from './schema';
import { boardEntryPath, readBoard, withBoardLock, writeBoard, type BoardRef, type BoardWriteResult } from './store';

export const ROOM_FILE = '.room.json';
/** Room limits (design.md): people at once, elements, uploaded assets. */
export const ROOM_LIMITS = { people: 20, elements: 800, assetBytes: 25 * 1024 * 1024, days: 7 } as const;
const ASSET_EXT = /\.(png|jpe?g|webp|gif|avif|svg)$/i;

export interface RoomLinks {
  id: string;
  editUrl: string;
  viewUrl: string;
  viewOnly: boolean;
}

export interface RoomParticipant {
  name: string;
  role: 'edit' | 'view' | 'agent';
  firstSeen: string;
  lastSeen: string;
}

export interface RoomState extends RoomLinks {
  board: Board;
  comments: ArtifactComment[];
  participants: RoomParticipant[];
}

export type RoomOpsResult =
  | { ok: true; board: Board; added: string[]; changed: string[]; removed: string[]; keys: Record<string, string>; notes: string[] }
  | { ok: false; errors: string[]; stale: BoardElementBase[] };

/** How the owner's side reaches its room. */
export interface RoomTransport {
  create(input: { board: Board; assets: Record<string, string>; by?: string }): Promise<RoomLinks & { agentToken: string }>;
  read(id: string, token: string): Promise<RoomState>;
  ops(id: string, token: string, input: { ops: unknown[]; claim?: unknown; release?: boolean; by?: string }): Promise<RoomOpsResult>;
  /** The canvas's own requests (load, since, ops, view, ask), for a local preview of a shared board. */
  request(id: string, token: string, input: { request: BoardRequest; by?: string }): Promise<BoardReply>;
  settings(id: string, token: string, input: { viewOnly?: boolean; rotate?: 'edit' | 'view' | 'both' }): Promise<RoomLinks & { participants: RoomParticipant[] }>;
  /** Ends the room and returns its last state. */
  close(id: string, token: string): Promise<RoomState>;
}

export interface RoomFile {
  id: string;
  server: string;
  agentToken: string;
  editUrl: string;
  viewUrl: string;
  viewOnly?: boolean;
  sharedAt: string;
}

export class RoomError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

/** The gateway that hosts rooms for a local server. */
export function defaultRoomServer(env: NodeJS.ProcessEnv = process.env): string {
  return (env.OPEN_DESIGN_ROOMS_URL ?? 'https://open-design.feimacode.com').trim().replace(/\/+$/, '');
}

/** Rooms over HTTPS: the gateway's /rooms API with the room's agent token. */
export function httpRoomTransport(server: string, fetchImpl: typeof fetch = fetch): RoomTransport {
  const base = server.replace(/\/+$/, '');
  const call = async <T>(method: string, route: string, token: string | undefined, body?: unknown): Promise<T> => {
    let res: Response;
    try {
      res = await fetchImpl(`${base}${route}`, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (err) {
      throw new RoomError(`Couldn't reach ${base} (${err instanceof Error ? err.message : String(err)}). Some company networks block it; the board stays on this computer.`);
    }
    const text = await res.text();
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = undefined;
    }
    if (!res.ok) {
      const message = json && typeof json === 'object' && typeof (json as { error?: unknown }).error === 'string' ? (json as { error: string }).error : `${res.status} ${text.slice(0, 200)}`;
      throw new RoomError(message, res.status);
    }
    return json as T;
  };
  return {
    create: (input) => call('POST', '/rooms', undefined, input),
    read: (id, token) => call('GET', `/rooms/${encodeURIComponent(id)}`, token),
    ops: (id, token, input) => call('POST', `/rooms/${encodeURIComponent(id)}/ops`, token, input),
    request: (id, token, input) => call('POST', `/rooms/${encodeURIComponent(id)}/request`, token, input),
    settings: (id, token, input) => call('POST', `/rooms/${encodeURIComponent(id)}/settings`, token, input),
    close: (id, token) => call('DELETE', `/rooms/${encodeURIComponent(id)}`, token),
  };
}

/** The transport for a room: the one given (the gateway's own, in-process), else HTTPS to the room's server. */
function transportFor(room: RoomFile, given?: RoomTransport): RoomTransport {
  return given ?? httpRoomTransport(room.server);
}

function boardFolder(ref: BoardRef): string {
  return path.resolve(ref.workspaceRoot, path.posix.dirname(boardEntryPath(ref.entryPath)));
}

export async function readRoomFile(ref: BoardRef): Promise<RoomFile | undefined> {
  try {
    const raw = JSON.parse(await fs.readFile(path.join(boardFolder(ref), ROOM_FILE), 'utf8')) as RoomFile;
    return raw && typeof raw.id === 'string' && typeof raw.agentToken === 'string' && typeof raw.server === 'string' ? raw : undefined;
  } catch {
    return undefined;
  }
}

async function writeRoomFile(ref: BoardRef, room: RoomFile | undefined): Promise<void> {
  const file = path.join(boardFolder(ref), ROOM_FILE);
  if (!room) await fs.rm(file, { force: true });
  else await fs.writeFile(file, JSON.stringify(room, null, 1) + '\n', { encoding: 'utf8', mode: 0o600 });
}

/** The board's images and other files, as base64 by board-relative path (no exports, no hidden files). */
export async function collectBoardAssets(dir: string, max = ROOM_LIMITS.assetBytes): Promise<{ assets: Record<string, string>; skipped: string[] }> {
  const assets: Record<string, string> = {};
  const skipped: string[] = [];
  let total = 0;
  const walk = async (rel: string): Promise<void> => {
    for (const entry of await fs.readdir(path.join(dir, rel), { withFileTypes: true }).catch(() => [])) {
      if (entry.name.startsWith('.') || entry.name === 'exports' || entry.name === 'node_modules') continue;
      const r = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(r);
      else if (entry.isFile() && ASSET_EXT.test(entry.name)) {
        const data = await fs.readFile(path.join(dir, r));
        if (total + data.length > max) {
          skipped.push(r);
          continue;
        }
        total += data.length;
        assets[r] = data.toString('base64');
      }
    }
  };
  await walk('');
  return { assets, skipped };
}

/** A board as it goes to a room: without the owner's room record or change log noise. */
function forRoom(board: Board): Board {
  const copy = JSON.parse(JSON.stringify(board)) as Board;
  delete copy.room;
  return copy;
}

async function adoptRoomState(ref: BoardRef, state: { board: Board; comments?: ArtifactComment[] }, room: RoomFile | undefined): Promise<Board> {
  const valid = validateBoard(state.board);
  if (!valid.ok || !valid.board) throw new RoomError(`The room sent a board that isn't valid: ${valid.errors.slice(0, 3).join(' ')}`);
  const board = valid.board;
  if (room) board.room = { url: room.editUrl, viewUrl: room.viewUrl, id: room.id };
  else delete board.room;
  const entryPath = boardEntryPath(ref.entryPath);
  await withBoardLock(`${path.resolve(ref.workspaceRoot)}::${entryPath}`, () => writeBoard({ workspaceRoot: ref.workspaceRoot, entryPath }, board));
  if (state.comments?.length) {
    const mine = new Set((await readArtifactComments(ref.workspaceRoot, entryPath)).map((c) => c.id));
    const fresh = state.comments.filter((c) => !mine.has(c.id));
    if (fresh.length) await mergeArtifactComments(ref.workspaceRoot, entryPath, fresh, []);
  }
  return board;
}

export type ShareResult = { ok: true; links: RoomLinks; created: boolean; skipped: string[]; server: string } | { ok: false; error: string };

/** Shares a board: makes its room (or returns the room it has) with an edit and a view link. */
export async function shareBoard(input: BoardRef & { transport?: RoomTransport; server: string; viewOnly?: boolean; by?: string }): Promise<ShareResult> {
  const entryPath = boardEntryPath(input.entryPath);
  const ref = { workspaceRoot: input.workspaceRoot, entryPath };
  const transport = input.transport ?? httpRoomTransport(input.server);
  const existing = await readRoomFile(ref);
  if (existing) {
    try {
      const state = await transport.read(existing.id, existing.agentToken);
      await adoptRoomState(ref, state, existing);
      let links: RoomLinks = state;
      if (input.viewOnly !== undefined && input.viewOnly !== state.viewOnly) links = await transport.settings(existing.id, existing.agentToken, { viewOnly: input.viewOnly });
      await writeRoomFile(ref, { ...existing, editUrl: links.editUrl, viewUrl: links.viewUrl, viewOnly: links.viewOnly });
      return { ok: true, links, created: false, skipped: [], server: existing.server };
    } catch (err) {
      if (!(err instanceof RoomError && (err.status === 404 || err.status === 410))) return { ok: false, error: err instanceof Error ? err.message : String(err) };
      // The room expired: share again from the library's copy.
      await writeRoomFile(ref, undefined);
    }
  }
  const read = await readBoard(ref);
  if ('error' in read) return { ok: false, error: read.error };
  if (read.board.elements.length > ROOM_LIMITS.elements) return { ok: false, error: `A shared board holds up to ${ROOM_LIMITS.elements} elements; this one has ${read.board.elements.length}. Split it into two boards, or remove what's done.` };
  const { assets, skipped } = await collectBoardAssets(boardFolder(ref));
  let made: RoomLinks & { agentToken: string };
  try {
    made = await transport.create({ board: forRoom(read.board), assets, by: input.by });
    if (input.viewOnly) Object.assign(made, await transport.settings(made.id, made.agentToken, { viewOnly: true }));
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  const room: RoomFile = { id: made.id, server: input.server, agentToken: made.agentToken, editUrl: made.editUrl, viewUrl: made.viewUrl, viewOnly: made.viewOnly, sharedAt: new Date().toISOString() };
  await writeRoomFile(ref, room);
  await withBoardLock(`${path.resolve(ref.workspaceRoot)}::${entryPath}`, async () => {
    const again = await readBoard(ref);
    if ('error' in again) return;
    again.board.room = { url: room.editUrl, viewUrl: room.viewUrl, id: room.id };
    await writeBoard(ref, again.board);
  });
  return { ok: true, links: { id: made.id, editUrl: made.editUrl, viewUrl: made.viewUrl, viewOnly: made.viewOnly }, created: true, skipped, server: input.server };
}

/** Pulls a shared board's room state into the library copy. Undefined when the board isn't shared. */
export async function pullRoom(ref: BoardRef, given?: RoomTransport): Promise<{ board: Board; room: RoomFile; participants: RoomParticipant[] } | { error: string; expired?: boolean } | undefined> {
  const room = await readRoomFile(ref);
  if (!room) return undefined;
  const transport = transportFor(room, given);
  try {
    const state = await transport.read(room.id, room.agentToken);
    const board = await adoptRoomState(ref, state, room);
    return { board, room, participants: state.participants };
  } catch (err) {
    if (err instanceof RoomError && (err.status === 404 || err.status === 410)) {
      await forgetRoom(ref);
      return { error: 'The shared room has expired or was stopped; the board is back in your library as it was when last read.', expired: true };
    }
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

async function forgetRoom(ref: BoardRef): Promise<void> {
  await writeRoomFile(ref, undefined);
  const entryPath = boardEntryPath(ref.entryPath);
  await withBoardLock(`${path.resolve(ref.workspaceRoot)}::${entryPath}`, async () => {
    const read = await readBoard({ workspaceRoot: ref.workspaceRoot, entryPath });
    if ('error' in read || !read.board.room) return;
    delete read.board.room;
    await writeBoard({ workspaceRoot: ref.workspaceRoot, entryPath }, read.board);
  });
}

/** One batch of ops on a shared board, applied in the room; the library copy follows. */
export async function updateRoomBoard(input: BoardRef & { transport?: RoomTransport; ops: unknown[]; claim?: unknown; release?: boolean; by?: string }): Promise<BoardWriteResult | undefined> {
  const entryPath = boardEntryPath(input.entryPath);
  const ref = { workspaceRoot: input.workspaceRoot, entryPath };
  const room = await readRoomFile(ref);
  if (!room) return undefined;
  let result: RoomOpsResult;
  try {
    result = await transportFor(room, input.transport).ops(room.id, room.agentToken, { ops: input.ops, claim: input.claim, release: input.release, by: input.by });
  } catch (err) {
    if (err instanceof RoomError && (err.status === 404 || err.status === 410)) {
      await forgetRoom(ref);
      return { ok: false, errors: ['The shared room has expired or was stopped, so nothing was changed. The board is in your library again; send the batch again to change it there.'], stale: [], entryPath };
    }
    return { ok: false, errors: [err instanceof Error ? err.message : String(err)], stale: [], entryPath };
  }
  if (!result.ok) return { ...result, entryPath };
  const board = await adoptRoomState(ref, { board: result.board }, room);
  return { ...result, board, entryPath };
}

/** Forwards a canvas request on a shared board to its room (the local preview of a shared board). */
export async function roomCanvasRequest(ref: BoardRef, given: RoomTransport | undefined, request: BoardRequest, by?: string): Promise<BoardReply | undefined> {
  const room = await readRoomFile(ref);
  if (!room) return undefined;
  try {
    return await transportFor(room, given).request(room.id, room.agentToken, { request, by });
  } catch (err) {
    return { ok: false, version: 0, errors: [err instanceof Error ? err.message : String(err)] };
  }
}

export type StopResult = { ok: true; board: Board; participants: RoomParticipant[] } | { ok: false; error: string };

/** Stops sharing: the room's last state comes back to the library and the links stop working. */
export async function stopSharingBoard(input: BoardRef & { transport?: RoomTransport }): Promise<StopResult> {
  const ref = { workspaceRoot: input.workspaceRoot, entryPath: boardEntryPath(input.entryPath) };
  const room = await readRoomFile(ref);
  if (!room) return { ok: false, error: "This board isn't shared." };
  try {
    const state = await transportFor(room, input.transport).close(room.id, room.agentToken);
    await writeRoomFile(ref, undefined);
    const board = await adoptRoomState(ref, state, undefined);
    return { ok: true, board, participants: state.participants };
  } catch (err) {
    if (err instanceof RoomError && (err.status === 404 || err.status === 410)) {
      await forgetRoom(ref);
      const read = await readBoard(ref);
      return 'error' in read ? { ok: false, error: read.error } : { ok: true, board: read.board, participants: [] };
    }
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Owner controls: view-only, link rotation, who joined. */
export async function roomSettings(input: BoardRef & { transport?: RoomTransport; viewOnly?: boolean; rotate?: 'edit' | 'view' | 'both' }): Promise<{ ok: true; links: RoomLinks; participants: RoomParticipant[] } | { ok: false; error: string }> {
  const ref = { workspaceRoot: input.workspaceRoot, entryPath: boardEntryPath(input.entryPath) };
  const room = await readRoomFile(ref);
  if (!room) return { ok: false, error: "This board isn't shared. share_feima_design_board shares it." };
  try {
    const out = await transportFor(room, input.transport).settings(room.id, room.agentToken, { viewOnly: input.viewOnly, rotate: input.rotate });
    await writeRoomFile(ref, { ...room, editUrl: out.editUrl, viewUrl: out.viewUrl, viewOnly: out.viewOnly });
    await withBoardLock(`${path.resolve(ref.workspaceRoot)}::${ref.entryPath}`, async () => {
      const read = await readBoard(ref);
      if ('error' in read) return;
      read.board.room = { url: out.editUrl, viewUrl: out.viewUrl, id: room.id };
      await writeBoard(ref, read.board);
    });
    return { ok: true, links: out, participants: out.participants };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function formatParticipants(people: RoomParticipant[]): string {
  if (!people.length) return 'Nobody has joined yet.';
  return `Joined: ${people.map((p) => `${p.name}${p.role === 'view' ? ' (view)' : p.role === 'agent' ? ' (agent)' : ''}`).join(', ')}.`;
}
