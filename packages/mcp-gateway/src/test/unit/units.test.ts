// Unit tests for the gateway's pure parts (openspec add-mcp-gateway, add-gateway-sign-in, add-hosted-design-viewer).
import * as assert from 'node:assert';
import { generateKeyPairSync, sign } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { kitToolNames } from '@feimacode/open-design-agent-kit-mcp/src/session';
import { REMOTE_HIDDEN_TOOLS, remoteLimits } from '@feimacode/open-design-agent-kit-mcp/src/remote';
import { challengeHeader, protectedResourceMetadata, TokenVerifier } from '../../auth';
import { loadConfig, sameSite } from '../../config';
import { gatewayTools } from '../../gatewayTools';
import { GATEWAY_INSTRUCTIONS } from '../../guidance';
import { alwaysAJob, ExportJobs, Slots } from '../../jobs';
import { downloadUrl, verifyDownload } from '../../links';
import { safeUploadName, uploadUrl, verifyUpload } from '../../uploads';
import { PROJECT_HANDLE, ProjectStore, userKey } from '../../projects';
import { SessionTable } from '../../sessions';
import { withReportBar } from '../../viewer';
import { calledTools, countZombies } from '../../server';
import { BrowserSlots } from '@feimacode/open-design-agent-kit-core';
import { hideServerRoot } from '@feimacode/open-design-agent-kit-mcp/src/session';

const REF = 'odf_0123456789abcdef0123456789abcdef';

describe('download links', () => {
  it('sign, expire and refuse retargeting or traversal', () => {
    const url = new URL(downloadUrl('https://od.example', 'secret-secret-123', REF, 'poster/exports/poster.pdf', 2000));
    assert.ok(url.pathname.startsWith(`/files/${REF}/poster/`));
    assert.deepStrictEqual(verifyDownload('secret-secret-123', url.pathname, url.searchParams, 1000), { ok: true, ref: REF, rel: 'poster/exports/poster.pdf' });
    assert.strictEqual((verifyDownload('secret-secret-123', url.pathname, url.searchParams, 3000) as { status: number }).status, 410);
    assert.strictEqual((verifyDownload('other-secret-1234', url.pathname, url.searchParams, 1000) as { status: number }).status, 403);
    const moved = url.pathname.replace('poster.pdf', 'other.pdf');
    assert.strictEqual((verifyDownload('secret-secret-123', moved, url.searchParams, 1000) as { status: number }).status, 403);
    assert.strictEqual((verifyDownload('secret-secret-123', `/files/${REF}/../x`, url.searchParams, 1000) as { status: number }).status, 400);
    assert.strictEqual((verifyDownload('secret-secret-123', '/files/odp_handle/x.pdf', url.searchParams, 1000) as { status: number }).status, 400);
  });
});

describe('photo upload links', () => {
  it('signs the set, expires, and keeps names to a base name', () => {
    const url = new URL(uploadUrl('https://gw.example', 'secret-secret-123', REF, 'japan-2026', 2000));
    assert.deepStrictEqual(verifyUpload('secret-secret-123', url.pathname, url.searchParams, 1000), { ok: true, ref: REF, set: 'japan-2026' });
    assert.deepStrictEqual(verifyUpload('secret-secret-123', `${url.pathname}/IMG_0001.JPG`, url.searchParams, 1000), { ok: true, ref: REF, set: 'japan-2026', name: 'IMG_0001.JPG' });
    assert.strictEqual((verifyUpload('secret-secret-123', url.pathname, url.searchParams, 3000) as { status: number }).status, 410);
    assert.strictEqual((verifyUpload('secret-secret-123', url.pathname.replace('japan-2026', 'other'), url.searchParams, 1000) as { status: number }).status, 403);
    assert.strictEqual((verifyUpload('secret-secret-123', `/upload/${REF}/../x`, url.searchParams, 1000) as { status: number }).status, 400);
    assert.strictEqual(safeUploadName('../../etc/passwd'), 'passwd');
    assert.strictEqual(safeUploadName('.hidden.jpg'), 'hidden.jpg');
    assert.strictEqual(safeUploadName('a.jpg.part'), undefined);
    assert.strictEqual(safeUploadName('Café <1>.jpg'), 'Café _1_.jpg');
  });
});

describe('config', () => {
  it('needs a link secret and keeps the viewer off the gateway’s site', () => {
    assert.throws(() => loadConfig({}), /OPEN_DESIGN_LINK_SECRET/);
    assert.throws(
      () => loadConfig({ OPEN_DESIGN_LINK_SECRET: 'x'.repeat(16), OPEN_DESIGN_PUBLIC_URL: 'https://open-design.feimacode.com', OPEN_DESIGN_USERCONTENT_URL: 'https://view.feimacode.com' }),
      /different registrable domain/,
    );
    const c = loadConfig({ OPEN_DESIGN_LINK_SECRET: 'x'.repeat(16), OPEN_DESIGN_PUBLIC_URL: 'https://open-design.feimacode.com/', OPEN_DESIGN_AUTH_ISSUER: 'https://auth.feimacode.com/' });
    assert.strictEqual(c.publicUrl, 'https://open-design.feimacode.com');
    assert.strictEqual(c.authJwksUrl, 'https://auth.feimacode.com/.well-known/jwks.json');
    assert.strictEqual(c.exportWaitMs, 20000);
    assert.strictEqual(sameSite('https://a.example.com', 'https://b.example.com'), true);
    assert.strictEqual(sameSite('https://a.example.com', 'https://example-usercontent.com'), false);
  });
});

describe('guidance', () => {
  it('is short and names only tools that exist', () => {
    assert.ok(GATEWAY_INSTRUCTIONS.length < 3000, `instructions are ${GATEWAY_INSTRUCTIONS.length} characters`);
    const store = new ProjectStore(os.tmpdir(), remoteLimits({}));
    const gateway = gatewayTools({ store, jobs: new ExportJobs(1, 10), signInEnabled: true, caller: () => ({ ip: 'x' }) }).map((t) => t.tool.name);
    const known = new Set([...kitToolNames().filter((n) => !(n in REMOTE_HIDDEN_TOOLS)), ...gateway]);
    const named = [...GATEWAY_INSTRUCTIONS.matchAll(/\b([a-z]+(?:_[a-z0-9]+)+)\b/g)].map((m) => m[1]);
    assert.ok(named.length > 5);
    assert.deepStrictEqual(named.filter((n) => !known.has(n)), [], 'tools named in the instructions that the gateway does not offer');
  });

  it('gives every gateway tool a title and a read-only or destructive hint', () => {
    const store = new ProjectStore(os.tmpdir(), remoteLimits({}));
    for (const { tool } of gatewayTools({ store, jobs: new ExportJobs(1, 10), signInEnabled: true, caller: () => ({ ip: 'x' }) })) {
      assert.ok(tool.title && tool.annotations?.title, `${tool.name} has a title`);
      assert.ok(typeof tool.annotations?.readOnlyHint === 'boolean' && typeof tool.annotations?.destructiveHint === 'boolean', `${tool.name} has both hints`);
    }
  });
});

describe('export jobs', () => {
  it('run at most N at once', async () => {
    const slots = new Slots(2);
    let peak = 0;
    let running = 0;
    await Promise.all(
      [1, 2, 3, 4, 5].map(() =>
        slots.run(async () => {
          running += 1;
          peak = Math.max(peak, running);
          await new Promise((r) => setTimeout(r, 10));
          running -= 1;
        }),
      ),
    );
    assert.strictEqual(peak, 2);
  });

  it('return quick results directly and turn slow ones into jobs', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-jobs-'));
    const jobs = new ExportJobs(1, 50);
    const quick = await jobs.start(dir, { format: 'png' }, async () => ({ content: [{ type: 'text', text: 'done' }] }));
    assert.deepStrictEqual(quick, { result: { content: [{ type: 'text', text: 'done' }] } });
    const slow = await jobs.start(dir, { format: 'pdf' }, () => new Promise((r) => setTimeout(() => r({ content: [{ type: 'text', text: 'late' }] }), 120)));
    assert.ok('jobId' in slow);
    const id = (slow as { jobId: string }).jobId;
    assert.ok(['queued', 'running'].includes((await jobs.status(dir, id))!.status));
    await new Promise((r) => setTimeout(r, 200));
    const finished = await jobs.status(dir, id);
    assert.strictEqual(finished?.status, 'done');
    assert.strictEqual((finished?.result?.content[0] as { text: string }).text, 'late');
    assert.strictEqual(alwaysAJob({ format: 'pptx' }), true);
    assert.strictEqual(alwaysAJob({ format: 'png', data: 'a,b' }), true);
    assert.strictEqual(alwaysAJob({ format: 'pdf' }), false);
    assert.strictEqual(await jobs.status(dir, '../../etc'), undefined);
  });
});

describe('projects', () => {
  it('isolate anonymous and user projects, claim, limit and sweep', async () => {
    let now = Date.parse('2026-11-01T00:00:00Z');
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-projects-'));
    const store = new ProjectStore(dir, { ...remoteLimits({}), projectsPerHour: 2, maxExports: 1 }, () => now);
    await store.init();
    const a = await store.create({ title: 'Poster' });
    assert.match(a.meta.id, PROJECT_HANDLE);
    const alice = { sub: 'alice', key: userKey('https://auth.example', 'alice') };
    const bob = { sub: 'bob', key: userKey('https://auth.example', 'bob') };
    const mine = await store.create({ user: alice });
    assert.ok(await store.find(mine.meta.id, alice));
    assert.strictEqual(await store.find(mine.meta.id, bob), undefined, "another user's project");
    assert.strictEqual(await store.find(mine.meta.id), undefined, 'a user project without sign-in');
    assert.ok(await store.find(a.meta.id, bob), 'anonymous projects open for anyone with the handle');
    assert.strictEqual(await store.countExport(a), true);
    assert.strictEqual(await store.countExport(a), false);
    assert.deepStrictEqual([store.allowNewProject('1.2.3.4'), store.allowNewProject('1.2.3.4'), store.allowNewProject('1.2.3.4')], [true, true, false]);
    const claimed = await store.claim(a.meta.id, alice);
    assert.ok(claimed);
    assert.strictEqual(await store.find(a.meta.id), undefined, 'the anonymous handle stops working');
    assert.deepStrictEqual((await store.list(alice)).map((p) => p.id).sort(), [a.meta.id, mine.meta.id].sort());
    assert.ok(await store.dirForFilesRef(a.meta.filesRef));
    const anon = await store.create({});
    now += 8 * 24 * 60 * 60 * 1000;
    assert.deepStrictEqual(await store.sweep(), [anon.meta.id]);
    now += 200 * 24 * 60 * 60 * 1000;
    assert.strictEqual((await store.sweep()).length, 2);
    assert.strictEqual(await store.dirForFilesRef(a.meta.filesRef), undefined);
  });
});

describe('sign-in', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig', alg: 'RS256' };
  const token = (claims: Record<string, unknown>, kid = 'k1'): string => {
    const head = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid })).toString('base64url');
    const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')}`;
  };
  const now = 1_800_000_000_000;
  const verifier = new TokenVerifier('https://auth.example', 'https://auth.example/jwks', async () => ({ keys: [jwk as never] }), () => now);
  const good = { iss: 'https://auth.example', sub: 'alice', aud: 'https://od.example/mcp', exp: now / 1000 + 600 };

  it('accepts tokens for this resource only', async () => {
    const ok = await verifier.check(token(good), 'https://od.example/mcp');
    assert.ok(ok.ok && ok.user.sub === 'alice');
    assert.deepStrictEqual(await verifier.check(token({ ...good, aud: 'vscode-client' }), 'https://od.example/mcp'), { ok: false, reason: 'token is for another service' });
    assert.deepStrictEqual(await verifier.check(token({ ...good, iss: 'https://evil.example' }), 'https://od.example/mcp'), { ok: false, reason: 'wrong issuer' });
    assert.deepStrictEqual(await verifier.check(token({ ...good, exp: now / 1000 - 1 }), 'https://od.example/mcp'), { ok: false, reason: 'expired' });
    const t = token(good);
    const tampered = `${t.split('.')[0]}.${Buffer.from(JSON.stringify({ ...good, sub: 'mallory' })).toString('base64url')}.${t.split('.')[2]}`;
    assert.deepStrictEqual(await verifier.check(tampered, 'https://od.example/mcp'), { ok: false, reason: 'bad signature' });
    assert.deepStrictEqual(await verifier.check('a.b', 'https://od.example/mcp'), { ok: false, reason: 'malformed token' });
  });

  it('describes itself for hosts', () => {
    const meta = protectedResourceMetadata('https://od.example/mcp', 'https://auth.example');
    assert.deepStrictEqual(meta.authorization_servers, ['https://auth.example']);
    assert.match(challengeHeader('https://od.example/.well-known/oauth-protected-resource'), /^Bearer resource_metadata="https:\/\/od\.example\/\.well-known\/oauth-protected-resource"/);
  });
});

describe('viewer and requests', () => {
  it('adds the report bar once, before the last </body>', () => {
    const html = withReportBar('<html><body><p>x</p></body></html>', 'support@example.com', 'odv_1');
    assert.strictEqual(html.match(/data-od-report/g)?.length, 1);
    assert.ok(html.indexOf('data-od-report') < html.lastIndexOf('</body>'));
  });

  it('finds the tools a JSON-RPC body calls', () => {
    assert.deepStrictEqual(calledTools({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_feima_design_projects' } }), ['list_feima_design_projects']);
    assert.deepStrictEqual(calledTools([{ method: 'tools/list' }, { method: 'tools/call', params: { name: 'a_b' } }]), ['a_b']);
    assert.deepStrictEqual(calledTools(undefined), []);
  });
});

describe('browser limits and process hygiene', () => {
  it('queues browsers beyond the limit and lets the next one start when one closes', async () => {
    const slots = new BrowserSlots({ OPEN_DESIGN_BROWSER_LIMIT: '2' });
    const a = await slots.acquire();
    const b = await slots.acquire();
    let started = false;
    const c = slots.acquire().then((free) => {
      started = true;
      return free;
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.strictEqual(started, false);
    assert.deepStrictEqual(slots.busy, { running: 2, waiting: 1 });
    a();
    a(); // freeing twice frees once
    const freeC = await c;
    assert.deepStrictEqual(slots.busy, { running: 2, waiting: 0 });
    b();
    freeC();
    assert.deepStrictEqual(slots.busy, { running: 0, waiting: 0 });
  });

  it('answers "busy" instead of waiting forever', async () => {
    const slots = new BrowserSlots({ OPEN_DESIGN_BROWSER_LIMIT: '1', OPEN_DESIGN_BROWSER_WAIT_SECONDS: '0.05' });
    const held = await slots.acquire();
    await assert.rejects(slots.acquire(), /busy/);
    assert.deepStrictEqual(slots.busy, { running: 1, waiting: 0 });
    held();
  });

  it('has no limit when none is set', async () => {
    const slots = new BrowserSlots({});
    const frees = await Promise.all([1, 2, 3, 4, 5].map(() => slots.acquire()));
    assert.strictEqual(slots.busy.running, 5);
    frees.forEach((f) => f());
  });

  it('counts only zombies left to this process', async () => {
    const proc = await fs.mkdtemp(path.join(os.tmpdir(), 'od-proc-'));
    const stat = async (pid: number, line: string) => {
      await fs.mkdir(path.join(proc, String(pid)));
      await fs.writeFile(path.join(proc, String(pid), 'stat'), line);
    };
    await stat(1, '1 (node) S 0 1 1');
    await stat(40, '40 (chrome) Z 1 40 40');
    await stat(41, '41 (chrome_crashpad) Z 1 41 41');
    await stat(42, '42 (a (weird) name) Z 1 42 42');
    await stat(50, '50 (chrome) Z 7 50 50');
    await stat(51, '51 (chrome) S 1 51 51');
    await fs.mkdir(path.join(proc, 'self'));
    assert.strictEqual(await countZombies(proc, 1), 3);
    assert.strictEqual(await countZombies(path.join(proc, 'missing'), 1), undefined);
  });

  it('turns the project folder into relative paths in tool replies', () => {
    const root = '/data/anon/odp_1/files';
    assert.strictEqual(hideServerRoot(`Wrote a/b.html (3 bytes) at ${root}/a/b.html.`, root), 'Wrote a/b.html (3 bytes) at a/b.html.');
    assert.strictEqual(hideServerRoot(`Workspace: ${root}`, `${root}/`), 'Workspace: the project folder');
    assert.strictEqual(hideServerRoot('nothing here', root), 'nothing here');
  });
});

describe('mcp sessions', () => {
  const fake = () => {
    const closed: string[] = [];
    const make = (name: string) => ({ name, close: async () => void closed.push(name) });
    return { closed, make };
  };

  it('drops a session idle past its time, on use and on sweep', async () => {
    let now = 0;
    const { closed, make } = fake();
    const table = new SessionTable<ReturnType<typeof make>>(1000, 10, () => now);
    table.add('a', make('a'));
    table.add('b', make('b'));
    now = 900;
    assert.ok(table.get('a'));
    now = 1500;
    assert.strictEqual(table.get('b'), undefined);
    assert.strictEqual(await table.sweep(), 0);
    now = 2000;
    assert.strictEqual(await table.sweep(), 1);
    assert.deepStrictEqual(closed.sort(), ['a', 'b']);
    assert.strictEqual(table.size, 0);
  });

  it('closes the least recently used session when full', () => {
    let now = 0;
    const { closed, make } = fake();
    const table = new SessionTable<ReturnType<typeof make>>(60_000, 2, () => now);
    table.add('a', make('a'));
    now = 1;
    table.add('b', make('b'));
    now = 2;
    table.get('a');
    table.add('c', make('c'));
    assert.deepStrictEqual(closed, ['b']);
    assert.ok(table.get('a') && table.get('c'));
    assert.strictEqual(table.size, 2);
  });

  it('reads its limits from the environment', () => {
    const c = loadConfig({ OPEN_DESIGN_LINK_SECRET: 'x'.repeat(16), OPEN_DESIGN_SESSION_IDLE_MINUTES: '10', OPEN_DESIGN_MAX_SESSIONS: '50' });
    assert.strictEqual(c.sessionIdleMs, 600_000);
    assert.strictEqual(c.maxSessions, 50);
    const d = loadConfig({ OPEN_DESIGN_LINK_SECRET: 'x'.repeat(16) });
    assert.strictEqual(d.sessionIdleMs, 30 * 60_000);
    assert.strictEqual(d.maxSessions, 500);
  });
});
