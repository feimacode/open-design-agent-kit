// Folder sync between an agent's sandbox and the hosted design folder (openspec add-chatgpt-folder-sync).
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { downloadChatGptFile } from '../../import/intake';
import { readSyncBundle, safeSyncPath, syncHash, syncAgeNote, syncDesignFolder, SYNC_STATE_FILE } from '../../sync/folderSync';

const link = (rel: string): string => `https://dl.example/${rel}`;
const files = (m: Record<string, string>) => Object.entries(m).map(([p, text]) => ({ path: p, sha256: syncHash(text), size: text.length }));
const buf = (m: Record<string, string>) => new Map(Object.entries(m).map(([p, t]) => [p, Buffer.from(t)]));

describe('folder sync', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-sync-'));
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  const v1 = { 'poster.html': '<h1>One</h1>', 'style.css': 'h1{color:red}', 'assets/logo.svg': '<svg/>' };

  it('asks for every file on the first sync', async () => {
    const r = await syncDesignFolder({ designDir: dir, files: files(v1), link });
    assert.deepStrictEqual(r.need, ['assets/logo.svg', 'poster.html', 'style.css']);
    assert.deepStrictEqual(r.missingHere, []);
  });

  it('writes what was sent and then needs nothing; a second round sends only the change', async () => {
    let r = await syncDesignFolder({ designDir: dir, files: files(v1), incoming: buf(v1), link });
    assert.deepStrictEqual(r.need, []);
    assert.strictEqual(await fs.readFile(path.join(dir, 'assets/logo.svg'), 'utf8'), '<svg/>');
    const v2 = { ...v1, 'poster.html': '<h1>Two</h1>' };
    r = await syncDesignFolder({ designDir: dir, files: files(v2), link });
    assert.deepStrictEqual(r.need, ['poster.html']);
    r = await syncDesignFolder({ designDir: dir, files: files(v2), incoming: buf({ 'poster.html': v2['poster.html'] }), link });
    assert.deepStrictEqual(r.need, []);
    assert.deepStrictEqual(r.written, ['poster.html']);
  });

  it('sends server-made exports down as links, never asks for them, and offers them once', async () => {
    await syncDesignFolder({ designDir: dir, files: files(v1), incoming: buf(v1), link });
    await fs.mkdir(path.join(dir, 'exports'), { recursive: true });
    await fs.writeFile(path.join(dir, 'exports/poster.pdf'), 'pdf');
    let r = await syncDesignFolder({ designDir: dir, files: [...files(v1), { path: 'exports/poster.pdf', sha256: syncHash('old') }], link });
    assert.deepStrictEqual(r.need, []);
    assert.deepStrictEqual(r.changedHere, [{ path: 'exports/poster.pdf', link: 'https://dl.example/exports/poster.pdf' }]);
    assert.deepStrictEqual(r.ignored, ['exports/poster.pdf']);
    r = await syncDesignFolder({ designDir: dir, files: files(v1), link });
    assert.deepStrictEqual(r.changedHere, []);
  });

  it('sends a server edit down when the agent did not change that file', async () => {
    await syncDesignFolder({ designDir: dir, files: files(v1), incoming: buf(v1), link });
    await fs.writeFile(path.join(dir, 'style.css'), 'h1{color:blue}');
    await fs.writeFile(path.join(dir, 'poster.comments.json'), '[]');
    const r = await syncDesignFolder({ designDir: dir, files: files(v1), link });
    assert.deepStrictEqual(r.need, []);
    assert.deepStrictEqual(r.changedHere.map((c) => [c.path, c.text]).sort(), [['poster.comments.json', '[]'], ['style.css', 'h1{color:blue}']]);
  });

  it('lets the folder win a conflict and returns the server copy marked', async () => {
    await syncDesignFolder({ designDir: dir, files: files(v1), incoming: buf(v1), link });
    await fs.writeFile(path.join(dir, 'poster.html'), '<h1>Server</h1>');
    const mine = { ...v1, 'poster.html': '<h1>Mine</h1>' };
    const r = await syncDesignFolder({ designDir: dir, files: files(mine), incoming: buf({ 'poster.html': mine['poster.html'] }), link });
    assert.strictEqual(await fs.readFile(path.join(dir, 'poster.html'), 'utf8'), '<h1>Mine</h1>');
    assert.deepStrictEqual(r.changedHere, [{ path: 'poster.html', text: '<h1>Server</h1>', conflict: true }]);
  });

  it('lists files the agent lost as missingHere, and deletes only on request', async () => {
    await syncDesignFolder({ designDir: dir, files: files(v1), incoming: buf(v1), link });
    const fewer = { 'poster.html': v1['poster.html'] };
    let r = await syncDesignFolder({ designDir: dir, files: files(fewer), link });
    assert.deepStrictEqual(r.missingHere.map((m) => m.path).sort(), ['assets/logo.svg', 'style.css']);
    assert.strictEqual(r.missingHere.find((m) => m.path === 'style.css')!.text, 'h1{color:red}');
    r = await syncDesignFolder({ designDir: dir, files: files(fewer), deleted: ['style.css'], link });
    assert.deepStrictEqual(r.deleted, ['style.css']);
    assert.deepStrictEqual(r.missingHere.map((m) => m.path), ['assets/logo.svg']);
  });

  it('refuses paths that leave the folder or touch the sync record', () => {
    assert.throws(() => safeSyncPath('../other/index.html'), /leaves/);
    assert.throws(() => safeSyncPath('/etc/passwd'), /absolute/);
    assert.throws(() => safeSyncPath(SYNC_STATE_FILE), /sync record/);
    assert.strictEqual(safeSyncPath('./a\\b.css'), 'a/b.css');
  });

  it('reads a bundle zipped from the folder itself, and refuses an escaping entry whole', async () => {
    const zip = new JSZip();
    zip.file('coffee/coffee.html', '<p>hi</p>');
    zip.file('coffee/assets/a.css', 'p{}');
    const entries = await readSyncBundle(await zip.generateAsync({ type: 'nodebuffer' }), 'coffee');
    assert.deepStrictEqual([...entries.keys()].sort(), ['assets/a.css', 'coffee.html']);
    const bad = new JSZip();
    bad.file('ok.html', 'x');
    bad.file('xx/other/index.html', 'x');
    // JSZip won't write "../" itself, so patch the name in the bytes, as a hostile zip would have it.
    const bytes = Buffer.from((await bad.generateAsync({ type: 'nodebuffer' })).toString('latin1').split('xx/other/').join('../other/'), 'latin1');
    await assert.rejects(readSyncBundle(bytes, 'coffee'), /leaves the design folder/);
  });

  it('says how long ago the folder was synced', async () => {
    assert.strictEqual(await syncAgeNote(dir), undefined);
    await syncDesignFolder({ designDir: dir, files: [], link, now: new Date('2026-12-15T10:00:00Z') });
    assert.match((await syncAgeNote(dir, new Date('2026-12-15T10:30:00Z')))!, /30 minutes ago/);
  });

  it('downloads a ChatGPT file only from an allowed host', async () => {
    const fetchImpl = (async () => new Response('zipbytes')) as unknown as typeof fetch;
    const allowHost = (h: string) => h.endsWith('.oaiusercontent.com');
    const ok = await downloadChatGptFile({ download_url: 'https://sdmntpraustraliaeast.oaiusercontent.com/files/x/raw', file_id: 'f' }, { fetchImpl, maxBytes: 100, allowHost });
    assert.strictEqual(ok.data.toString(), 'zipbytes');
    await assert.rejects(downloadChatGptFile({ download_url: 'https://evil.example/x', file_id: 'f' }, { fetchImpl, maxBytes: 100, allowHost }), /ChatGPT's own file host/);
  });
});
