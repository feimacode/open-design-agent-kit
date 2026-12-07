// Shared board rooms (openspec add-board-sharing): the room store, its HTTP
// routes on both hosts, and the owner's side from a local server and from a
// hosted project.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createBoard, emptyBoard, getBoardContext, httpRoomTransport, readBoard, readRoomFile, shareBoard, stopSharingBoard, updateRoomBoard, pullRoom } from '@feimacode/open-design-agent-kit-core';
import { loadConfig } from '../../config';
import { RoomStore } from '../../rooms';
import { startGateway, type Gateway } from '../../server';

function hostCall(url: string, host: string, method = 'GET', body?: unknown): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(url, { method, headers: { host, ...(data ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(data)) } : {}) } }, (res) => {
      let out = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => (out += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: out }));
    });
    req.on('error', reject);
    req.end(data);
  });
}

function boardWith(...texts: string[]) {
  const b = emptyBoard('Retro');
  b.elements = texts.map((text, i) => ({ id: `e${i + 1}`, type: 'note', text, x: i * 200, y: 0, w: 160, h: 100, page: 'p1', rev: 1 }));
  b.nextId = texts.length + 1;
  return b;
}

describe('board rooms: the store', () => {
  let dir: string;
  let store: RoomStore;
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-rooms-'));
    store = new RoomStore(dir, { baseUrl: 'https://usercontent.example' });
    await store.init();
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('makes edit and view links, and refuses a stale edit instead of overwriting', async () => {
    const made = await store.create({ board: boardWith('Went well', 'To change') });
    assert.match(made.editUrl, /^https:\/\/usercontent\.example\/b\/bre_[0-9a-f]{32}\/$/);
    assert.match(made.viewUrl, /\/b\/brv_[0-9a-f]{32}\/$/);
    const edit = made.editUrl.split('/b/')[1].slice(0, -1);
    const first = await store.request(edit, { name: 'Ana', request: { kind: 'ops', ops: [{ op: 'update', id: 'e1', rev: 1, set: { text: 'Went really well' } }] } });
    assert.ok(first.ok, JSON.stringify(first));
    const second = await store.request(edit, { name: 'Ben', request: { kind: 'ops', ops: [{ op: 'update', id: 'e1', rev: 1, set: { text: 'Lost edit' } }] } });
    assert.ok(!second.ok);
    if (!second.ok) assert.strictEqual(second.staleBy, 'Ana');
    const state = await store.read(made.id, made.agentToken);
    assert.strictEqual(state.board.elements[0].text, 'Went really well');
    assert.deepStrictEqual(state.participants.map((p) => p.name).sort(), ['Ana', 'Ben']);
  });

  it('lets a view link vote and comment but not change elements', async () => {
    const made = await store.create({ board: boardWith('Idea') });
    const view = made.viewUrl.split('/b/')[1].slice(0, -1);
    const change = await store.request(view, { name: 'Cy', request: { kind: 'ops', ops: [{ op: 'update', id: 'e1', rev: 1, set: { text: 'Hacked' } }] } });
    assert.ok(!change.ok);
    if (!change.ok) assert.match(change.errors.join(' '), /view link/);
    const vote = await store.request(view, { name: 'Cy', request: { kind: 'ops', ops: [{ op: 'add', element: { type: 'vote', on: 'e1' } }] } });
    assert.ok(vote.ok, JSON.stringify(vote));
    const comment = await store.request(view, { name: 'Cy', request: { kind: 'ask', text: 'Can we do this first?', selected: ['e1'] } });
    assert.ok(comment.ok);
    const state = await store.read(made.id, made.agentToken);
    assert.ok(state.board.elements.some((e) => e.type === 'vote'));
    assert.strictEqual(state.comments[0]?.author, 'Cy');
  });

  it('rotates links, drops the old ones, makes edit links view-only, and closes', async () => {
    const made = await store.create({ board: boardWith('A') });
    const edit = made.editUrl.split('/b/')[1].slice(0, -1);
    await assert.rejects(store.read(made.id, 'bra_wrong'), /token/);
    const rotated = await store.settings(made.id, made.agentToken, { rotate: 'edit', viewOnly: true });
    assert.notStrictEqual(rotated.editUrl, made.editUrl);
    await assert.rejects(store.open(edit), /no longer shared/);
    const fresh = rotated.editUrl.split('/b/')[1].slice(0, -1);
    assert.strictEqual((await store.open(fresh)).role, 'view');
    const last = await store.close(made.id, made.agentToken);
    assert.strictEqual(last.board.elements.length, 1);
    await assert.rejects(store.open(fresh), /no longer shared/);
  });

  it('refuses more than 800 elements and deletes rooms after 7 quiet days', async () => {
    const big = boardWith(...Array.from({ length: 801 }, (_, i) => `n${i}`));
    await assert.rejects(store.create({ board: big }), /800/);
    let now = Date.now();
    const timed = new RoomStore(dir, { baseUrl: 'https://u.example', now: () => now });
    await timed.init();
    const made = await timed.create({ board: boardWith('A') });
    now += 8 * 24 * 60 * 60 * 1000;
    assert.deepStrictEqual(await timed.sweep(), [made.id]);
  });
});

describe('board rooms over HTTP', function () {
  this.timeout(60000);
  let dataDir: string;
  let workspace: string;
  let gw: Gateway;
  let base: string;

  before(async () => {
    process.env.OPEN_DESIGN_PREVIEW = 'off';
    dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-gateway-rooms-'));
    workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'od-local-'));
    const config = loadConfig({ OPEN_DESIGN_LINK_SECRET: 'test-link-secret-0123456789', OPEN_DESIGN_REMOTE_DATA_DIR: dataDir, PORT: '1', HOST: '127.0.0.1', OPEN_DESIGN_USERCONTENT_URL: 'http://localhost' });
    config.port = 0;
    gw = await startGateway(config, 'test');
    base = `http://127.0.0.1:${gw.port}`;
  });
  after(async () => {
    await gw?.close();
    await fs.rm(workspace, { recursive: true, force: true });
  });

  it('shares a local board, takes a person’s edit, follows it on read and pulls it back on stop', async () => {
    const made = await createBoard({ workspaceRoot: workspace, outputDir: 'designs', title: 'Workshop', ops: [{ op: 'add', element: { type: 'note', text: 'First idea' } }] });
    assert.ok(made.ok);
    if (!made.ok) return;
    const ref = { workspaceRoot: workspace, entryPath: made.entryPath };
    const shared = await shareBoard({ ...ref, server: base });
    assert.ok(shared.ok, shared.ok ? '' : shared.error);
    if (!shared.ok) return;
    assert.ok(await readRoomFile(ref));
    const board = await readBoard(ref);
    assert.ok(!('error' in board) && board.board.room?.url === shared.links.editUrl);

    const token = new URL(shared.links.editUrl).pathname.split('/')[2];
    const page = await hostCall(`${base}/b/${token}/`, 'localhost');
    assert.strictEqual(page.status, 200);
    assert.match(page.body, /__odRoom=\{"role":"edit"/);
    assert.match(page.body, /room\.js/);
    assert.match(String(page.headers['x-robots-tag']), /noindex/);
    assert.strictEqual(page.headers['set-cookie'], undefined);
    const onGatewayHost = await fetch(`${base}/b/${token}/`);
    assert.strictEqual(onGatewayHost.status, 404, 'rooms run on the user-content host only');

    const load = JSON.parse((await hostCall(`${base}/b/${token}/api`, 'localhost', 'POST', { name: 'Dana', request: { kind: 'load' } })).body);
    const id = load.board.elements[0].id;
    const edit = await hostCall(`${base}/b/${token}/api`, 'localhost', 'POST', { name: 'Dana', request: { kind: 'ops', ops: [{ op: 'update', id, rev: load.board.elements[0].rev, set: { text: 'Dana’s idea' } }] } });
    assert.strictEqual(edit.status, 200, edit.body);

    const pulled = await pullRoom(ref);
    assert.ok(pulled && !('error' in pulled));
    assert.match(await getBoardContext(ref), /Dana’s idea/);
    const agent = await updateRoomBoard({ ...ref, ops: [{ op: 'add', element: { type: 'note', text: 'Agent note' } }] });
    assert.ok(agent?.ok, JSON.stringify(agent));

    const stopped = await stopSharingBoard(ref);
    assert.ok(stopped.ok);
    if (!stopped.ok) return;
    assert.ok(stopped.board.elements.some((e) => e.text === 'Agent note'));
    assert.strictEqual(stopped.board.room, undefined);
    assert.strictEqual(await readRoomFile(ref), undefined);
    assert.strictEqual((await hostCall(`${base}/b/${token}/`, 'localhost')).status, 404);
  });

  it('refuses the agent API without the room’s token', async () => {
    const t = httpRoomTransport(base);
    const made = await t.create({ board: boardWith('x'), assets: {} });
    await assert.rejects(t.read(made.id, 'bra_nope'), /token/);
    const ok = await t.read(made.id, made.agentToken);
    assert.strictEqual(ok.board.elements.length, 1);
  });

  it('shares a hosted project’s board through the tools, in-process', async () => {
    const client = new Client({ name: 'chatgpt', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      const created = await client.callTool({ name: 'create_feima_design_board', arguments: { project, title: 'Hosted retro', ops: [{ op: 'add', element: { type: 'note', text: 'Hello' } }] } });
      const entryPath = /Board created: (\S+)/.exec((created.content as Array<{ text: string }>)[0].text)![1];
      const shared = await client.callTool({ name: 'share_feima_design_board', arguments: { project, entryPath } });
      const text = (shared.content as Array<{ text: string }>)[0].text;
      assert.match(text, /Edit link .*http:\/\/localhost\/b\/bre_/);
      assert.match(text, /View link .*http:\/\/localhost\/b\/brv_/);
      const read = await client.callTool({ name: 'get_feima_design_board', arguments: { project, entryPath } });
      assert.match((read.content as Array<{ text: string }>)[0].text, /Shared as a live room/);
      const stop = await client.callTool({ name: 'stop_sharing_feima_design_board', arguments: { project, entryPath } });
      assert.match((stop.content as Array<{ text: string }>)[0].text, /Stopped sharing/);
    } finally {
      await client.close();
    }
  });
});
