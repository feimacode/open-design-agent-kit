// Present rooms (openspec add-presenter-mode): a phone remote and a follow-along link over the gateway.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { presentRoomClient } from '@feimacode/open-design-agent-kit-core';
import { loadConfig } from '../../config';
import { PresentRoomStore } from '../../presentRooms';
import { startGateway, type Gateway } from '../../server';

function call(url: string, host: string, method = 'GET', body?: unknown): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(url, { method, headers: { host, ...(data ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(data)) } : {}) } }, (res) => {
      let out = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => (out += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: out }));
    });
    req.on('error', reject);
    req.end(data);
  });
}

/** Reads an event stream until `want` events arrived. */
function stream(url: string, host: string, want: number): Promise<Array<{ event: string; data: unknown }>> {
  return new Promise((resolve, reject) => {
    const events: Array<{ event: string; data: unknown }> = [];
    const req = http.request(url, { headers: { host } }, (res) => {
      let buf = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => {
        buf += c;
        let cut: number;
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, cut);
          buf = buf.slice(cut + 2);
          const event = /^event: (.+)$/m.exec(chunk)?.[1];
          const data = /^data: (.+)$/m.exec(chunk)?.[1];
          if (event && data) events.push({ event, data: JSON.parse(data) });
          if (events.length >= want) {
            req.destroy();
            resolve(events);
          }
        }
      });
    });
    req.on('error', (e) => (events.length >= want ? undefined : reject(e)));
    req.end();
  });
}

describe('present rooms: the store', () => {
  it('closes rooms after their hours and refuses unknown links', () => {
    let now = Date.now();
    const store = new PresentRoomStore({ baseUrl: 'https://u.example', now: () => now });
    const made = store.create({ title: 'Q3', count: 12 }, 'ip');
    assert.match(made.remoteUrl, /^https:\/\/u\.example\/p\/ppr_[0-9a-f]{32}\/$/);
    assert.throws(() => store.open('ppr_' + '0'.repeat(32)), /ended/);
    assert.throws(() => store.state(made.id, 'wrong', {}), /token/);
    now += 5 * 3600_000;
    assert.deepStrictEqual(store.sweep(), [made.id]);
  });
});

describe('present rooms over HTTP', function () {
  this.timeout(30000);
  let gw: Gateway;
  let base: string;
  let dataDir: string;

  before(async () => {
    process.env.OPEN_DESIGN_PREVIEW = 'off';
    dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-gateway-present-'));
    const config = loadConfig({ OPEN_DESIGN_LINK_SECRET: 'test-link-secret-0123456789', OPEN_DESIGN_REMOTE_DATA_DIR: dataDir, PORT: '1', HOST: '127.0.0.1', OPEN_DESIGN_USERCONTENT_URL: 'http://localhost' });
    config.port = 0;
    gw = await startGateway(config, 'test');
    base = `http://127.0.0.1:${gw.port}`;
  });
  after(async () => {
    await gw?.close();
    await fs.rm(dataDir, { recursive: true, force: true });
  });

  it('moves the slides from a phone, sends reactions, and keeps notes off the follow link', async () => {
    const client = presentRoomClient(base);
    const room = await client.create({ title: 'Q3 review', count: 5 });
    const remote = new URL(room.remoteUrl).pathname;
    const follow = new URL(room.followUrl).pathname;

    const page = await call(`${base}${remote}`, 'localhost');
    assert.strictEqual(page.status, 200);
    assert.match(page.body, /Remote for/);
    assert.match((await call(`${base}${follow}`, 'localhost')).body, /Following/);

    // The presenter's state: notes reach the remote only.
    const remoteEvents = stream(`${base}${remote}events`, 'localhost', 2);
    const followEvents = stream(`${base}${follow}events`, 'localhost', 2);
    await new Promise((r) => setTimeout(r, 200));
    await client.state(room.id, room.token, { index: 2, count: 5, blank: false, startedAt: 1, notes: 'Say the number slowly.', title: 'Retention' });
    const r = await remoteEvents;
    const f = await followEvents;
    assert.deepStrictEqual((r[1].data as { notes: string }).notes, 'Say the number slowly.');
    assert.deepStrictEqual(f[1].data, { index: 2, count: 5, blank: false });

    // Commands and reactions reach the presenter.
    const got: unknown[] = [];
    const abort = new AbortController();
    const owner = client.events(room.id, room.token, abort.signal, (e) => got.push(e)).catch(() => undefined);
    await new Promise((r2) => setTimeout(r2, 200));
    assert.strictEqual((await call(`${base}${remote}command`, 'localhost', 'POST', { action: 'next' })).status, 200);
    assert.strictEqual((await call(`${base}${follow}command`, 'localhost', 'POST', { action: 'next' })).status, 403);
    assert.strictEqual((await call(`${base}${follow}react`, 'localhost', 'POST', { emoji: '👏' })).status, 200);
    assert.strictEqual((await call(`${base}${follow}react`, 'localhost', 'POST', { emoji: '<script>' })).status, 400);
    for (let i = 0; i < 30 && got.length < 2; i++) await new Promise((r2) => setTimeout(r2, 50));
    assert.deepStrictEqual(got, [
      { kind: 'command', command: { action: 'next' } },
      { kind: 'reaction', emoji: '👏' },
    ]);

    // Ending closes the links.
    await client.close(room.id, room.token);
    abort.abort();
    await owner;
    assert.strictEqual((await call(`${base}${remote}`, 'localhost')).status, 404);
    // The API lives on the gateway's host, the pages on the user-content host only.
    assert.strictEqual((await call(`${base}${remote}`, '127.0.0.1')).status, 404);
  });
});
