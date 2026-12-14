// The browser preview's library views (openspec add-library-preview-views):
// the read-only library API on the preview server, and the index and History
// panel in the shell (pure parts; the real-browser run is in previewShell).
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ensureLibrary, newUlid, rememberLibrary, saveVersion, buildLibraryIndex, recordSeenDesign } from '../../library';
import { startPreviewServer, type PreviewServer } from '../../preview/server/previewServer';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

async function tmp(prefix: string): Promise<string> {
  return fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
}

async function design(workspaceRoot: string, entryPath: string, html: string, metadata?: Record<string, unknown>): Promise<string> {
  const abs = path.join(workspaceRoot, entryPath);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, html);
  const id = newUlid();
  await writeArtifactManifest({ workspaceRoot, entryPath, artifactManifest: { id, kind: 'html', renderer: 'html', exports: ['html'], title: path.basename(entryPath, '.html'), metadata } });
  return id;
}

async function getJson<T>(server: PreviewServer, route: string): Promise<{ status: number; body: T }> {
  const res = await fetch(`${server.shellBaseUrl}${route}`);
  return { status: res.status, body: (await res.json()) as T };
}

describe('preview library views', function () {
  this.timeout(20000);
  let server: PreviewServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it('shows "not in a library" for a plain folder and adds no library fields', async () => {
    const root = await tmp('pv-plain-');
    await design(root, '.open-design/poster/poster.html', '<h1>poster</h1>');
    server = await startPreviewServer({ workspaceRoot: root, assets: { shellJs: '', bridgeJs: '' }, configDir: await tmp('pv-cfg-') });
    const { body } = await getJson<{ library: unknown; artifacts: Array<{ versionCount: number; library: unknown }> }>(server, 'api/artifacts');
    assert.strictEqual(body.library, null);
    assert.strictEqual(body.artifacts[0].versionCount, 0);
    assert.strictEqual(body.artifacts[0].library, null);
  });

  it('serves the library header, product and group, origin, versions and history read-only', async () => {
    const root = await tmp('pv-lib-');
    const configDir = await tmp('pv-cfg-');
    const designsDir = path.join(root, '.open-design');
    await fs.mkdir(designsDir, { recursive: true });
    const { library } = await ensureLibrary({ root: designsDir, name: 'App designs', layout: 'hidden' });
    await rememberLibrary(configDir, library, { workspaceRoot: root });
    const entry = '.open-design/bloom-app/onboarding/welcome/welcome.html';
    const id = await design(root, entry, '<h1>v1</h1>', { origin: { path: '/home/me/old/.open-design/welcome', label: 'old/.open-design' } });
    const entryAbs = path.join(root, entry);
    await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    await fs.writeFile(entryAbs, '<h1>v2</h1>');
    await saveVersion({ library, designId: id, entryAbs, step: 'register', note: 'sent to client', check: { errors: 0, warnings: 1 } });
    await fs.writeFile(entryAbs, '<h1>v3</h1>');
    await saveVersion({ library, designId: id, entryAbs, step: 'check', check: { errors: 0, warnings: 0 } });

    server = await startPreviewServer({ workspaceRoot: root, assets: { shellJs: '', bridgeJs: '' }, configDir });
    const index = await getJson<{ library: { name: string; storage: string }; groups: Array<{ entries: Array<Record<string, unknown>> }>; artifacts: Array<Record<string, unknown>> }>(server, 'api/artifacts');
    assert.strictEqual(index.body.library.name, 'App designs');
    assert.strictEqual(index.body.library.storage, 'folder');
    const fields = index.body.groups[0].entries[0];
    assert.strictEqual(fields.designId, id);
    assert.strictEqual(fields.versionCount, 3);
    assert.strictEqual(fields.origin, 'old/.open-design');
    assert.strictEqual(fields.libraryProduct, 'Bloom app');
    assert.strictEqual(fields.libraryGroup, 'Onboarding');
    assert.strictEqual(index.body.artifacts[0].library, 'App designs');

    const before = await fs.readFile(path.join(designsDir, '.feima/versions/designs', `${id}.json`), 'utf8');
    const history = await getJson<{ versions: Array<{ number: number; step: string; note?: string; changes: { changed: string[] } }> }>(server, `api/artifacts/${id}/history`);
    assert.deepStrictEqual(
      history.body.versions.map((v) => v.number),
      [3, 2, 1],
    );
    assert.strictEqual(history.body.versions[1].note, 'sent to client');
    assert.ok(history.body.versions[0].changes.changed.length > 0);
    assert.strictEqual(await fs.readFile(path.join(designsDir, '.feima/versions/designs', `${id}.json`), 'utf8'), before, 'the history route changes no file');
    const none = await getJson<{ versions: unknown[] }>(server, `api/artifacts/${newUlid()}/history`);
    assert.strictEqual(none.status, 200);
    assert.deepStrictEqual(none.body.versions, [], 'a design with no saved versions has an empty history, not a 404');

    const v2 = (history.body.versions[1] as unknown as { id: string }).id;
    const preview = await getJson<{ designUrl: string }>(server, `api/version-preview?design=${id}&version=${encodeURIComponent(v2)}`);
    assert.strictEqual(preview.status, 200);
    assert.match(preview.body.designUrl, /\.feima\/cache\/preview\//);
    assert.match(await (await fetch(preview.body.designUrl)).text(), /<h1>v2<\/h1>/);
    assert.strictEqual(await fs.readFile(entryAbs, 'utf8'), '<h1>v3</h1>', 'the design itself is untouched');
    assert.strictEqual((await getJson(server, `api/version-preview?design=${id}&version=../../x`)).status, 404);
  });

  it('lists other libraries and a Recent view across them from cached indexes', async () => {
    const configDir = await tmp('pv-cfg-');
    const mine = await tmp('pv-mine-');
    const { library: myLibrary } = await ensureLibrary({ root: mine, name: 'My designs', layout: 'visible' });
    await rememberLibrary(configDir, myLibrary, { workspaceRoot: mine, makeDefault: true });
    await design(mine, 'flyer/flyer.html', '<h1>flyer</h1>');
    await buildLibraryIndex(myLibrary, { configDir });

    const repo = await tmp('pv-repo-');
    const designsDir = path.join(repo, '.open-design');
    await fs.mkdir(designsDir, { recursive: true });
    const { library: repoLibrary } = await ensureLibrary({ root: designsDir, name: 'Repo designs', layout: 'hidden' });
    await rememberLibrary(configDir, repoLibrary, { workspaceRoot: repo });
    await design(repo, '.open-design/screen/screen.html', '<h1>screen</h1>');

    const loose = await tmp('pv-loose-');
    await recordSeenDesign(configDir, { workspaceRoot: loose, designsDir: path.join(loose, '.open-design'), designId: newUlid(), inLibrary: false });

    server = await startPreviewServer({ workspaceRoot: repo, assets: { shellJs: '', bridgeJs: '' }, configDir });
    const libs = await getJson<{ libraries: Array<{ name: string; current: boolean; isDefault: boolean; designs?: number }> }>(server, 'api/libraries');
    const byName = Object.fromEntries(libs.body.libraries.map((l) => [l.name, l]));
    assert.strictEqual(byName['Repo designs'].current, true);
    assert.strictEqual(byName['My designs'].isDefault, true);
    assert.strictEqual(byName['My designs'].designs, 1);

    const recent = await getJson<{ recent: Array<{ title: string; libraryName: string; entryPath?: string }> }>(server, 'api/recent');
    const names = recent.body.recent.map((r) => r.libraryName);
    assert.ok(names.includes('My designs') && names.includes('Repo designs') && names.includes('Not in a library'), JSON.stringify(recent.body));
    assert.ok(recent.body.recent.find((r) => r.libraryName === 'Repo designs')?.entryPath, 'a design here opens');
    assert.strictEqual(recent.body.recent.find((r) => r.libraryName === 'My designs')?.entryPath, undefined, 'a design elsewhere is read-only');
  });
});
