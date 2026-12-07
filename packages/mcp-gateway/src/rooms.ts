// Shared board rooms (openspec add-board-sharing): while a board is shared,
// the room is its live copy. People join with an edit or a view link on the
// user-content host (no cookies, no account); the owner's agent reads and
// writes with a third token that never appears in a page.
//
// <data>/rooms/<room id>/room.json   tokens (hashed), view-only, times, participants
// <data>/rooms/<room id>/ws/         a one-board workspace: board/board.json, board/index.html, images, comments
//
// Ops go through the same engine as everywhere else (core's updateBoard and
// handleBoardRequest), so revisions and refusals are the same for people and
// the agent. Changes reach open pages over an event stream; edits are posts.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import type { ServerResponse } from 'node:http';
import * as path from 'node:path';
import {
  boardEntryPath,
  handleBoardRequest,
  readArtifactComments,
  readBoard,
  ROOM_LIMITS,
  updateBoard,
  validateBoard,
  viewerMayDo,
  writeBoard,
  type Board,
  type BoardReply,
  type BoardRequest,
  type RoomLinks,
  type RoomOpsResult,
  type RoomParticipant,
  type RoomState,
  type RoomTransport,
} from '@feimacode/open-design-agent-kit-core';

export const ROOM_ID = /^odr_[0-9a-f]{32}$/;
const LINK_TOKEN = /^(bre|brv)_[0-9a-f]{32}$/;
const ENTRY = 'board/index.html';
const ASSET_PATH = /^[A-Za-z0-9][A-Za-z0-9 _.\-/]{0,200}\.(png|jpe?g|webp|gif|avif|svg)$/i;
const DAY = 24 * 60 * 60 * 1000;

interface RoomMeta {
  id: string;
  title: string;
  createdAt: string;
  lastActivity: string;
  agentHash: string;
  editHash: string;
  viewHash: string;
  /** Kept so the owner's controls can hand the links back; the links are the capability. */
  editToken: string;
  viewToken: string;
  viewOnly: boolean;
  participants: RoomParticipant[];
  createdBy?: string;
}

interface Listener {
  client: string;
  name: string;
  role: 'edit' | 'view';
  tokenHash: string;
  res: ServerResponse;
  heartbeat: NodeJS.Timeout;
}

export class RoomRefused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const hash = (token: string): string => createHash('sha256').update(token).digest('hex');
const token = (prefix: string, bytes = 16): string => `${prefix}_${randomBytes(bytes).toString('hex')}`;

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface RoomStoreOptions {
  /** The user-content origin the links are on. */
  baseUrl: string;
  days?: number;
  now?: () => number;
}

/** A small sliding-window limiter: at most `max` hits per `windowMs` per key. */
class Window {
  private readonly hits = new Map<string, number[]>();
  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}
  take(key: string, now: number): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 10_000) this.hits.clear();
    return true;
  }
}

export class RoomStore {
  private readonly byToken = new Map<string, { id: string; role: 'edit' | 'view' }>();
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly locks = new Map<string, Promise<unknown>>();
  private readonly opsLimit = new Window(60, 10_000);
  private readonly presenceLimit = new Window(12, 1_000);
  private readonly createLimit = new Window(20, 60 * 60 * 1000);
  private readonly now: () => number;
  readonly days: number;

  constructor(
    readonly dataDir: string,
    private readonly options: RoomStoreOptions,
  ) {
    this.now = options.now ?? Date.now;
    this.days = options.days ?? ROOM_LIMITS.days;
  }

  private root(): string {
    return path.join(this.dataDir, 'rooms');
  }
  private dir(id: string): string {
    if (!ROOM_ID.test(id)) throw new RoomRefused('No such room.', 404);
    return path.join(this.root(), id);
  }
  private ws(id: string): string {
    return path.join(this.dir(id), 'ws');
  }

  async init(): Promise<void> {
    await fs.mkdir(this.root(), { recursive: true });
    for (const name of await fs.readdir(this.root()).catch(() => [] as string[])) {
      if (!ROOM_ID.test(name)) continue;
      const meta = await this.meta(name).catch(() => undefined);
      if (meta) this.index(meta);
    }
  }

  private index(meta: RoomMeta): void {
    this.byToken.set(meta.editHash, { id: meta.id, role: 'edit' });
    this.byToken.set(meta.viewHash, { id: meta.id, role: 'view' });
  }

  private unindex(meta: RoomMeta): void {
    this.byToken.delete(meta.editHash);
    this.byToken.delete(meta.viewHash);
  }

  private async meta(id: string): Promise<RoomMeta> {
    try {
      return JSON.parse(await fs.readFile(path.join(this.dir(id), 'room.json'), 'utf8')) as RoomMeta;
    } catch {
      throw new RoomRefused('This board is no longer shared at this link.', 404);
    }
  }

  private async saveMeta(meta: RoomMeta): Promise<void> {
    const file = path.join(this.dir(meta.id), 'room.json');
    const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(meta, null, 1));
    await fs.rename(tmp, file);
  }

  /** One change at a time per room (meta and board). */
  private async locked<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(id) ?? Promise.resolve();
    const run = prev.catch(() => undefined).then(fn);
    const tail = run.catch(() => undefined);
    this.locks.set(id, tail);
    try {
      return await run;
    } finally {
      if (this.locks.get(id) === tail) this.locks.delete(id);
    }
  }

  links(meta: RoomMeta): RoomLinks {
    const base = this.options.baseUrl.replace(/\/+$/, '');
    return { id: meta.id, editUrl: `${base}/b/${meta.editToken}/`, viewUrl: `${base}/b/${meta.viewToken}/`, viewOnly: meta.viewOnly };
  }

  // ── The owner's side ──

  async create(input: { board?: unknown; assets?: unknown; by?: unknown }, ip = 'local'): Promise<RoomLinks & { agentToken: string }> {
    if (!this.createLimit.take(ip, this.now())) throw new RoomRefused('Too many shared boards from this address in the last hour. Try again later.', 429);
    const valid = validateBoard(input.board);
    if (!valid.ok || !valid.board) throw new RoomRefused(`Not a valid board: ${valid.errors.slice(0, 3).join(' ')}`, 400);
    const board = valid.board;
    if (board.elements.length > ROOM_LIMITS.elements) throw new RoomRefused(`A shared board holds up to ${ROOM_LIMITS.elements} elements.`, 413);
    delete board.room;
    const assets = input.assets && typeof input.assets === 'object' ? (input.assets as Record<string, unknown>) : {};
    let total = 0;
    const files: Array<[string, Buffer]> = [];
    for (const [rel, data] of Object.entries(assets)) {
      if (typeof data !== 'string' || !ASSET_PATH.test(rel) || rel.split('/').some((p) => p === '..' || p.startsWith('.'))) continue;
      const buf = Buffer.from(data, 'base64');
      total += buf.length;
      if (total > ROOM_LIMITS.assetBytes) throw new RoomRefused(`A shared board holds up to ${ROOM_LIMITS.assetBytes / 1024 / 1024} MB of images.`, 413);
      files.push([rel, buf]);
    }
    const id = token('odr');
    const agent = token('bra', 32);
    const edit = token('bre');
    const view = token('brv');
    const now = new Date(this.now()).toISOString();
    const meta: RoomMeta = { id, title: board.title, createdAt: now, lastActivity: now, agentHash: hash(agent), editHash: hash(edit), viewHash: hash(view), editToken: edit, viewToken: view, viewOnly: false, participants: [], createdBy: typeof input.by === 'string' ? input.by.slice(0, 60) : undefined };
    const ws = path.join(this.root(), id, 'ws');
    await fs.mkdir(path.join(ws, 'board'), { recursive: true });
    for (const [rel, buf] of files) {
      const dest = path.resolve(ws, 'board', rel);
      if (!dest.startsWith(path.join(ws, 'board') + path.sep)) continue;
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, buf);
    }
    await writeBoard({ workspaceRoot: ws, entryPath: ENTRY }, board);
    await this.saveMeta(meta);
    this.index(meta);
    return { ...this.links(meta), agentToken: agent };
  }

  /** The room id when `agentToken` is that room's agent token. */
  async checkAgent(id: string, agentToken: string): Promise<RoomMeta> {
    const meta = await this.meta(id);
    if (!agentToken || !sameHash(meta.agentHash, hash(agentToken))) throw new RoomRefused('Not this room’s token.', 403);
    return meta;
  }

  private async state(meta: RoomMeta): Promise<RoomState> {
    const read = await readBoard({ workspaceRoot: this.ws(meta.id), entryPath: ENTRY });
    if ('error' in read) throw new RoomRefused(read.error, 500);
    const comments = await readArtifactComments(this.ws(meta.id), boardEntryPath(ENTRY)).catch(() => []);
    return { ...this.links(meta), board: read.board, comments, participants: meta.participants };
  }

  async read(id: string, agentToken: string): Promise<RoomState> {
    const meta = await this.checkAgent(id, agentToken);
    return this.state(meta);
  }

  private tooBig(board: Board, ops: unknown[]): boolean {
    const adds = ops.filter((o) => o && typeof o === 'object' && (o as { op?: unknown }).op === 'add').length;
    return board.elements.length + adds > ROOM_LIMITS.elements;
  }

  async ops(id: string, agentToken: string, input: { ops?: unknown; claim?: unknown; release?: unknown; by?: unknown }): Promise<RoomOpsResult> {
    const meta = await this.checkAgent(id, agentToken);
    if (!Array.isArray(input.ops)) throw new RoomRefused('Pass ops: an array.', 400);
    const ops = input.ops;
    return this.locked(id, async () => {
      const ws = this.ws(id);
      const read = await readBoard({ workspaceRoot: ws, entryPath: ENTRY });
      if (!('error' in read) && this.tooBig(read.board, ops)) return { ok: false, errors: [`A shared board holds up to ${ROOM_LIMITS.elements} elements.`], stale: [] };
      const by = typeof input.by === 'string' && input.by.trim() ? input.by.trim().slice(0, 60) : 'agent';
      const result = await updateBoard({ workspaceRoot: ws, outputDir: '.', entryPath: ENTRY, ops, by: 'agent', claim: input.claim as never, release: input.release === true });
      await this.seen(meta, by === 'agent' ? 'Agent' : by, 'agent');
      if (!result.ok) return { ok: false, errors: result.errors, stale: result.stale };
      this.broadcast(id, 'version', String(result.board.version));
      return { ok: true, board: result.board, added: result.added, changed: result.changed, removed: result.removed, keys: result.keys, notes: result.notes };
    });
  }

  async settings(id: string, agentToken: string, input: { viewOnly?: unknown; rotate?: unknown }): Promise<RoomLinks & { participants: RoomParticipant[] }> {
    await this.checkAgent(id, agentToken);
    return this.locked(id, async () => {
      const meta = await this.meta(id);
      if (typeof input.viewOnly === 'boolean') meta.viewOnly = input.viewOnly;
      const rotate = input.rotate === 'edit' || input.rotate === 'view' || input.rotate === 'both' ? input.rotate : undefined;
      const dropped: string[] = [];
      this.unindex(meta);
      if (rotate === 'edit' || rotate === 'both') {
        dropped.push(meta.editHash);
        meta.editToken = token('bre');
        meta.editHash = hash(meta.editToken);
      }
      if (rotate === 'view' || rotate === 'both') {
        dropped.push(meta.viewHash);
        meta.viewToken = token('brv');
        meta.viewHash = hash(meta.viewToken);
      }
      this.index(meta);
      await this.saveMeta(meta);
      for (const l of [...(this.listeners.get(id) ?? [])]) {
        if (dropped.includes(l.tokenHash)) this.drop(id, l, true);
        else if (meta.viewOnly && l.role === 'edit') this.send(l, 'version', 'view-only');
      }
      return { ...this.links(meta), participants: meta.participants };
    });
  }

  async close(id: string, agentToken: string): Promise<RoomState> {
    const meta = await this.checkAgent(id, agentToken);
    return this.locked(id, async () => {
      const state = await this.state(meta);
      await this.remove(meta);
      return state;
    });
  }

  private async remove(meta: RoomMeta): Promise<void> {
    this.unindex(meta);
    for (const l of [...(this.listeners.get(meta.id) ?? [])]) this.drop(meta.id, l, true);
    this.listeners.delete(meta.id);
    await fs.rm(this.dir(meta.id), { recursive: true, force: true });
  }

  /** The gateway's own rooms, for hosted projects: the same calls as the HTTPS API, in-process. */
  transport(ip = 'hosted'): RoomTransport {
    return {
      create: (input) => this.create(input, ip),
      read: (id, t) => this.read(id, t),
      ops: (id, t, input) => this.ops(id, t, input),
      request: (id, t, input) => this.agentRequest(id, t, input),
      settings: (id, t, input) => this.settings(id, t, input),
      close: (id, t) => this.close(id, t),
    };
  }

  /** A canvas request from the owner's own preview of a shared board. */
  async agentRequest(id: string, agentToken: string, input: { request?: unknown; by?: unknown }): Promise<BoardReply> {
    const meta = await this.checkAgent(id, agentToken);
    const name = typeof input.by === 'string' && input.by.trim() ? input.by.trim().slice(0, 60) : 'Owner';
    return this.apply(meta, 'edit', name, input.request);
  }

  // ── People's side (the room page) ──

  /** The room and role a link token opens; a view-only room opens edit links as view. */
  async open(linkToken: string): Promise<{ meta: RoomMeta; role: 'edit' | 'view' }> {
    if (!LINK_TOKEN.test(linkToken)) throw new RoomRefused('This board is no longer shared at this link.', 404);
    const found = this.byToken.get(hash(linkToken));
    if (!found) throw new RoomRefused('This board is no longer shared at this link.', 404);
    const meta = await this.meta(found.id);
    return { meta, role: meta.viewOnly ? 'view' : found.role };
  }

  async page(linkToken: string): Promise<{ html: string; role: 'edit' | 'view'; title: string }> {
    const { meta, role } = await this.open(linkToken);
    const html = await fs.readFile(path.join(this.ws(meta.id), ENTRY), 'utf8');
    return { html, role, title: meta.title };
  }

  async asset(linkToken: string, rel: string): Promise<string | undefined> {
    const { meta } = await this.open(linkToken);
    if (!ASSET_PATH.test(rel) || rel.split('/').some((p) => p === '..' || p.startsWith('.'))) return undefined;
    const base = path.join(this.ws(meta.id), 'board');
    const file = path.resolve(base, rel);
    if (!file.startsWith(base + path.sep)) return undefined;
    return (await fs.stat(file).catch(() => undefined))?.isFile() ? file : undefined;
  }

  /** POST /b/<token>/api: the canvas's load, since, ops, view and ask. */
  async request(linkToken: string, body: { request?: unknown; name?: unknown }): Promise<BoardReply> {
    const { meta, role } = await this.open(linkToken);
    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 40) : 'Guest';
    return this.apply(meta, role, name, body.request);
  }

  private async apply(meta: RoomMeta, role: 'edit' | 'view', name: string, request: unknown): Promise<BoardReply> {
    const r = request as BoardRequest | undefined;
    const kind = r && typeof r === 'object' ? r.kind : undefined;
    if (kind === 'ops') {
      if (!this.opsLimit.take(`${meta.id}:${name}`, this.now())) return { ok: false, version: 0, errors: ['Too many changes at once. Wait a moment.'] };
      const ops = Array.isArray((r as { ops?: unknown }).ops) ? ((r as { ops: unknown[] }).ops) : [];
      if (role === 'view' && !ops.every(viewerMayDo)) return { ok: false, version: 0, errors: ['This is a view link: you can vote and comment. Editing needs the edit link.'] };
      return this.locked(meta.id, async () => {
        const read = await readBoard({ workspaceRoot: this.ws(meta.id), entryPath: ENTRY });
        if (!('error' in read) && this.tooBig(read.board, ops)) return { ok: false, version: read.board.version, errors: [`A shared board holds up to ${ROOM_LIMITS.elements} elements.`] };
        const reply = await handleBoardRequest({ workspaceRoot: this.ws(meta.id), outputDir: '.', entryPath: ENTRY, request: r, by: name, host: 'browser' });
        await this.seen(meta, name, role);
        if (reply.ok) this.broadcast(meta.id, 'version', String(reply.version));
        return reply;
      });
    }
    if (kind === 'view') return { ok: true, version: 0, changed: false };
    const reply = await handleBoardRequest({ workspaceRoot: this.ws(meta.id), outputDir: '.', entryPath: ENTRY, request: r, by: name, host: 'browser' });
    if (kind === 'ask' && reply.ok) {
      await this.seen(meta, name, role);
      return { ...reply, message: 'Comment added. Everyone on the board, and the owner’s agent, will see it.' };
    }
    if (kind === 'load') await this.seen(meta, name, role);
    return reply;
  }

  private async seen(meta: RoomMeta, name: string, role: RoomParticipant['role']): Promise<void> {
    await this.locked(`${meta.id}:meta`, async () => {
      const fresh = await this.meta(meta.id).catch(() => undefined);
      if (!fresh) return;
      const now = new Date(this.now()).toISOString();
      const p = fresh.participants.find((x) => x.name === name && x.role === role);
      if (p) p.lastSeen = now;
      else if (fresh.participants.length < 200) fresh.participants.push({ name, role, firstSeen: now, lastSeen: now });
      fresh.lastActivity = now;
      await this.saveMeta(fresh);
    });
  }

  /** POST /b/<token>/presence: a cursor or selection, passed on and never stored. */
  async presence(linkToken: string, body: Record<string, unknown>): Promise<void> {
    const { meta, role } = await this.open(linkToken);
    const client = typeof body.client === 'string' ? body.client.slice(0, 20) : '';
    if (!client || !this.presenceLimit.take(`${meta.id}:${client}`, this.now())) return;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : undefined);
    const event = {
      client,
      name: typeof body.name === 'string' ? body.name.trim().slice(0, 40) || 'Guest' : 'Guest',
      role,
      x: num(body.x),
      y: num(body.y),
      page: typeof body.page === 'string' ? body.page.slice(0, 20) : undefined,
      selected: Array.isArray(body.selected) ? body.selected.filter((s): s is string => typeof s === 'string').slice(0, 50) : undefined,
    };
    this.broadcast(meta.id, 'presence', JSON.stringify(event), client);
  }

  /** GET /b/<token>/events: versions, presence and leaves as server-sent events. */
  async events(linkToken: string, query: URLSearchParams, res: ServerResponse): Promise<void> {
    const { meta, role } = await this.open(linkToken);
    const set = this.listeners.get(meta.id) ?? new Set<Listener>();
    if (set.size >= ROOM_LIMITS.people) throw new RoomRefused(`This board has ${ROOM_LIMITS.people} people on it already. Try again later.`, 429);
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', connection: 'keep-alive' });
    res.write(`retry: 3000\n\n`);
    const listener: Listener = {
      client: (query.get('client') ?? '').slice(0, 20) || randomBytes(4).toString('hex'),
      name: (query.get('name') ?? 'Guest').slice(0, 40),
      role,
      tokenHash: hash(linkToken),
      res,
      heartbeat: setInterval(() => res.write(': keep-alive\n\n'), 25_000),
    };
    listener.heartbeat.unref();
    set.add(listener);
    this.listeners.set(meta.id, set);
    res.on('close', () => this.drop(meta.id, listener, false));
  }

  private send(l: Listener, event: string, data: string): void {
    l.res.write(`event: ${event}\ndata: ${data.replace(/\n/g, '\\n')}\n\n`);
  }

  private broadcast(id: string, event: string, data: string, except?: string): void {
    for (const l of this.listeners.get(id) ?? []) if (l.client !== except) this.send(l, event, data);
  }

  private drop(id: string, l: Listener, closed: boolean): void {
    const set = this.listeners.get(id);
    if (!set?.delete(l)) return;
    clearInterval(l.heartbeat);
    if (closed) {
      this.send(l, 'closed', '1');
      l.res.end();
    }
    this.broadcast(id, 'leave', l.client);
  }

  /** People connected to each room now (for /healthz and tests). */
  connected(id: string): number {
    return this.listeners.get(id)?.size ?? 0;
  }

  /** Removes rooms with no activity for `days` days. */
  async sweep(): Promise<string[]> {
    const removed: string[] = [];
    for (const name of await fs.readdir(this.root()).catch(() => [] as string[])) {
      if (!ROOM_ID.test(name)) continue;
      const meta = await this.meta(name).catch(() => undefined);
      if (!meta) {
        await fs.rm(path.join(this.root(), name), { recursive: true, force: true });
        continue;
      }
      if (this.connected(name) === 0 && this.now() - Date.parse(meta.lastActivity) > this.days * DAY) {
        await this.remove(meta);
        removed.push(name);
      }
    }
    return removed;
  }
}

/** The room page: the board's own page with the room script and a report link. */
export function roomPageHtml(html: string, input: { role: 'edit' | 'view'; base: string; title: string; reportEmail: string }): string {
  const config = JSON.stringify({ role: input.role, base: input.base, title: input.title }).replace(/</g, '\\u003c');
  const subject = encodeURIComponent(`Report shared Feima Design board ${input.base}`);
  const tail =
    `<script>window.__odRoom=${config}</script><script src="${input.base}room.js"></script>` +
    `<div data-od-report style="position:fixed;right:8px;bottom:8px;z-index:2147483647;font:12px system-ui,sans-serif;background:rgba(0,0,0,.6);color:#fff;padding:4px 8px;border-radius:6px">` +
    `Shared with Feima Design · <a href="mailto:${input.reportEmail}?subject=${subject}" style="color:#fff">Report this board</a></div>`;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${tail}</body>`) : html + tail;
}
