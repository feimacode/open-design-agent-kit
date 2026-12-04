// Artifact libraries (openspec add-artifact-library, add-library-versions,
// add-library-lifecycle): marker, ids, index, settings, rules, versions,
// status, offers, adoption and the one-time import.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  assignMissingIds,
  buildLibraryIndex,
  checkLibraryRules,
  closingOffer,
  copyDesignIntoLibrary,
  defaultPlacement,
  designHistory,
  ensureLibrary,
  findWorkspaceLibrary,
  gatherOrphans,
  libraryForPath,
  libraryStatus,
  linkInPlace,
  listLibraries,
  listOrphans,
  loadLibraryIndex,
  newUlid,
  isUlid,
  pruneVersions,
  readDesignVersions,
  readSeenFile,
  readSettingsLayers,
  recordNotNow,
  recordSeenDesign,
  rememberLibrary,
  restoreVersion,
  routeByProduct,
  saveVersion,
  nameVersion,
  versionsToKeep,
  NestedLibraryError,
  type FoundLibrary,
  type VersionRecord,
} from '../../library';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

async function tmp(prefix: string): Promise<string> {
  return fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
}

/** Writes a registered design: entry, manifest (with id unless noId) and returns the manifest's id. */
async function design(workspaceRoot: string, entryPath: string, options: { title?: string; html?: string; id?: string | false; product?: string; supportingFiles?: string[] } = {}): Promise<string | undefined> {
  const abs = path.join(workspaceRoot, entryPath);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, options.html ?? `<!doctype html><title>${options.title ?? 'Design'}</title><h1>${options.title ?? 'Design'}</h1>`);
  const id = options.id === false ? undefined : options.id ?? newUlid();
  await writeArtifactManifest({
    workspaceRoot,
    entryPath,
    artifactManifest: { id, kind: 'html', renderer: 'html', exports: ['html'], title: options.title ?? 'Design', supportingFiles: options.supportingFiles, metadata: options.product ? { product: { id: options.product.toLowerCase(), name: options.product } } : undefined },
  });
  if (options.id === false) {
    // A manifest from before ids existed.
    const sidecar = `${abs}.artifact.json`;
    const manifest = JSON.parse(await fs.readFile(sidecar, 'utf8'));
    delete manifest.id;
    await fs.writeFile(sidecar, JSON.stringify(manifest, null, 2));
  }
  return id;
}

describe('library: marker and layout', () => {
  it('links a classic .open-design folder in place without moving files and gives designs ids', async () => {
    const ws = await tmp('lib-classic-');
    const config = await tmp('lib-config-');
    await design(ws, '.open-design/poster/poster.html', { id: false });
    const result = await linkInPlace({ designsDir: path.join(ws, '.open-design'), name: 'Repo designs', layout: 'hidden', workspaceRoot: ws, configDir: config });
    assert.strictEqual(result.created, true);
    assert.strictEqual(result.idsAssigned, 1);
    assert.ok(await fs.stat(path.join(ws, '.open-design/feima-library.json')));
    assert.ok(await fs.stat(path.join(ws, '.open-design/poster/poster.html')));
    const manifest = JSON.parse(await fs.readFile(path.join(ws, '.open-design/poster/poster.html.artifact.json'), 'utf8'));
    assert.ok(isUlid(manifest.id));
    const found = await findWorkspaceLibrary(ws);
    assert.strictEqual(found?.marker.layout, 'hidden');
    const versions = await readDesignVersions(found!.root, manifest.id);
    assert.strictEqual(versions?.versions[0].step, 'import');
    const listed = await listLibraries(config);
    assert.strictEqual(listed[0].isDefault, true);
  });

  it('finds a visible Open Design/ library from its connected folder', async () => {
    const ws = await tmp('lib-visible-');
    await ensureLibrary({ root: path.join(ws, 'Open Design'), name: 'Client work', layout: 'visible' });
    const found = await findWorkspaceLibrary(ws, 'Open Design');
    assert.strictEqual(found?.marker.name, 'Client work');
    assert.strictEqual(found?.marker.layout, 'visible');
  });

  it('refuses a library inside another library, naming both', async () => {
    const ws = await tmp('lib-nested-');
    await ensureLibrary({ root: ws, name: 'Outer', layout: 'visible' });
    await assert.rejects(() => ensureLibrary({ root: path.join(ws, 'inner'), name: 'Inner', layout: 'visible' }), (err: Error) => err instanceof NestedLibraryError && err.message.includes(ws));
    // A marker copied in by hand: a design inside it is refused.
    await fs.mkdir(path.join(ws, 'copied'), { recursive: true });
    await fs.writeFile(path.join(ws, 'copied/feima-library.json'), JSON.stringify({ id: 'lib_x', name: 'Copied', layout: 'visible' }));
    await assert.rejects(() => libraryForPath(path.join(ws, 'copied/a/a.html')), NestedLibraryError);
  });

  it('places a design with a product under <product>/<group>/<design>/', () => {
    assert.strictEqual(defaultPlacement({ designsDir: 'Open Design', design: 'Welcome', product: 'Bloom App', group: 'Onboarding' }), 'Open Design/bloom-app/onboarding/welcome');
    assert.strictEqual(defaultPlacement({ designsDir: '.open-design', design: 'Coffee poster' }), '.open-design/coffee-poster');
  });
});

describe('library: index and ids', () => {
  it('keeps a design id when its folder is renamed and rebuilds the index with one design', async () => {
    const root = await tmp('lib-index-');
    const { library } = await ensureLibrary({ root, name: 'My designs', layout: 'visible' });
    const id = await design(root, 'old-name/poster.html', { title: 'Coffee poster' });
    let index = await loadLibraryIndex(library);
    assert.deepStrictEqual(index.records.filter((r) => r.kind === 'design').map((r) => r.path), ['old-name/poster.html']);
    await fs.rename(path.join(root, 'old-name'), path.join(root, 'new-name'));
    index = await loadLibraryIndex(library);
    const designs = index.records.filter((r) => r.kind === 'design');
    assert.strictEqual(designs.length, 1);
    assert.strictEqual(designs[0].id, id);
    assert.strictEqual(designs[0].path, 'new-name/poster.html');
  });

  it('rebuilds a deleted index with the same designs, and lists portfolio projects', async () => {
    const root = await tmp('lib-rebuild-');
    const { library } = await ensureLibrary({ root, name: 'My designs', layout: 'visible' });
    await design(root, 'a/a.html');
    await design(root, 'b/b.html');
    await fs.mkdir(path.join(root, 'portfolio/projects/bloom'), { recursive: true });
    await fs.writeFile(path.join(root, 'portfolio/projects/bloom/project.json'), JSON.stringify({ slug: 'bloom', title: 'Bloom', role: 'Lead', privacy: 'public', assets: [] }));
    const first = await buildLibraryIndex(library);
    await fs.rm(path.join(root, '.feima/index.json'));
    const second = await loadLibraryIndex(library);
    assert.deepStrictEqual(second.records.map((r) => r.id).sort(), first.records.map((r) => r.id).sort());
    assert.ok(second.records.some((r) => r.kind === 'portfolio-project' && r.title === 'Bloom'));
  });

  it('assigns ids only where missing', async () => {
    const root = await tmp('lib-ids-');
    const { library } = await ensureLibrary({ root, name: 'L', layout: 'visible' });
    const kept = await design(root, 'a/a.html');
    await design(root, 'b/b.html', { id: false });
    assert.strictEqual(await assignMissingIds(library), 1);
    const a = JSON.parse(await fs.readFile(path.join(root, 'a/a.html.artifact.json'), 'utf8'));
    assert.strictEqual(a.id, kept);
  });
});

describe('library: settings layers and the per-user store', () => {
  it('lets the folder override the library design system, and the library override the user', async () => {
    const ws = await tmp('lib-settings-');
    const config = await tmp('lib-settings-config-');
    await fs.writeFile(path.join(config, 'settings.json'), JSON.stringify({ designSystemId: 'user-default', keepVersions: 20 }));
    const { library } = await ensureLibrary({ root: path.join(ws, '.open-design'), name: 'L', layout: 'hidden', settings: { defaultDesignSystemId: 'user:client-x' } });
    let s = await readSettingsLayers({ configDir: config, library, workspaceRoot: ws });
    assert.strictEqual(s.designSystemId, 'user:client-x');
    assert.strictEqual(s.from.designSystemId, 'library');
    assert.strictEqual(s.keepVersions, 20);
    await fs.writeFile(path.join(ws, '.open-design/config.json'), JSON.stringify({ activeDesignSystemId: 'stripe' }));
    s = await readSettingsLayers({ configDir: config, library, workspaceRoot: ws });
    assert.strictEqual(s.designSystemId, 'stripe');
    assert.strictEqual(s.from.designSystemId, 'folder');
  });

  it('shows a listed library whose folder is gone as not found', async () => {
    const config = await tmp('lib-gone-');
    const root = await tmp('lib-gone-root-');
    const { library } = await ensureLibrary({ root, name: 'Gone', layout: 'visible' });
    await rememberLibrary(config, library);
    await fs.rm(root, { recursive: true });
    const listed = await listLibraries(config);
    assert.strictEqual(listed.length, 1);
    assert.strictEqual(listed[0].found, false);
  });
});

describe('library: manifest ids', () => {
  it('writes an id on the first manifest and keeps it and createdAt when any tool rewrites it', async () => {
    const ws = await tmp('lib-manifest-id-');
    await fs.mkdir(path.join(ws, 'd'), { recursive: true });
    await fs.writeFile(path.join(ws, 'd/d.html'), 'x');
    const first = await writeArtifactManifest({ workspaceRoot: ws, entryPath: 'd/d.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'D' } });
    assert.ok(isUlid(first.id));
    const second = await writeArtifactManifest({ workspaceRoot: ws, entryPath: 'd/d.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'D again' } });
    assert.strictEqual(second.id, first.id);
    assert.strictEqual(second.createdAt, first.createdAt);
  });
});

describe('library: register rules', () => {
  it('reports an image outside the library and refuses reserved folders', async () => {
    const root = await tmp('lib-rules-');
    await fs.mkdir(path.join(root, 'poster'), { recursive: true });
    await fs.writeFile(path.join(root, 'poster/poster.html'), '<img src="../../Pictures/photo.jpg"><img src="assets/ok.png"><a href="https://x.test">x</a>');
    const findings = await checkLibraryRules({ libraryRoot: root, entryAbs: path.join(root, 'poster/poster.html') });
    assert.ok(findings.some((f) => f.id === 'library-outside-path' && f.message.includes('Pictures/photo.jpg')));
    assert.ok(!findings.some((f) => f.message.includes('ok.png')));
    const reserved = await checkLibraryRules({ libraryRoot: root, entryAbs: path.join(root, 'portfolio/x.html') });
    assert.ok(reserved.some((f) => f.id === 'library-reserved-folder' && f.severity === 'error'));
    const bad = await checkLibraryRules({ libraryRoot: root, entryAbs: path.join(root, 'what?/x.html') });
    assert.ok(bad.some((f) => f.id === 'library-name-portable'));
  });
});

describe('library: versions', () => {
  async function lib(): Promise<{ library: FoundLibrary; root: string }> {
    const root = await tmp('lib-versions-');
    const { library } = await ensureLibrary({ root, name: 'V', layout: 'visible' });
    return { library, root };
  }

  it('saves only the changed entry as new content, and records an unchanged export on the latest version', async () => {
    const { library, root } = await lib();
    const id = (await design(root, 'p/p.html', { html: '<h1>Old headline</h1>' }))!;
    const entryAbs = path.join(root, 'p/p.html');
    const first = await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    assert.strictEqual(first.saved, true);
    await fs.writeFile(entryAbs, '<h1>New headline</h1>');
    const second = await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    assert.strictEqual(second.saved, true);
    assert.deepStrictEqual(second.changes.changed, ['p/p.html']);
    assert.strictEqual(second.newObjects, 1);
    const exported = await saveVersion({ library, designId: id, entryAbs, step: 'export', detail: 'pdf' });
    assert.strictEqual(exported.saved, false);
    assert.strictEqual(exported.version.events?.[0].step, 'export');
    const history = await designHistory(root, id);
    assert.strictEqual(history.length, 2);
    assert.strictEqual(history[0].number, 2);
  });

  it('does not save a version when only the manifest timestamp changed', async () => {
    const { library, root } = await lib();
    const id = (await design(root, 'p/p.html'))!;
    const entryAbs = path.join(root, 'p/p.html');
    await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    await design(root, 'p/p.html', { id });
    const again = await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    assert.strictEqual(again.saved, false);
  });

  it('restores an earlier version as a new one, keeps later comments, and the restore can be undone', async () => {
    const { library, root } = await lib();
    const id = (await design(root, 'p/p.html', { html: 'v1' }))!;
    const entryAbs = path.join(root, 'p/p.html');
    const v1 = await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    await fs.writeFile(entryAbs, 'v2');
    await fs.writeFile(`${entryAbs}.comments.json`, JSON.stringify([{ id: 'c1', note: 'later' }]));
    const v2 = await saveVersion({ library, designId: id, entryAbs, step: 'register' });
    const restored = await restoreVersion({ library, designId: id, versionId: v1.version.id });
    assert.strictEqual(await fs.readFile(entryAbs, 'utf8'), 'v1');
    assert.strictEqual(restored.saved.version.step, 'restore');
    assert.ok((await fs.readFile(`${entryAbs}.comments.json`, 'utf8')).includes('later'));
    await restoreVersion({ library, designId: id, versionId: v2.version.id });
    assert.strictEqual(await fs.readFile(entryAbs, 'utf8'), 'v2');
    assert.strictEqual((await designHistory(root, id)).length, 4);
  });

  it('keeps versions 1, 10 and 31 to 80 of 80 when version 10 is named', () => {
    const versions: VersionRecord[] = Array.from({ length: 80 }, (_, i) => ({ id: `v${i + 1}`, designId: 'd', createdAt: '', step: 'register', files: {}, note: i === 9 ? 'sent to client' : undefined }));
    const kept = versionsToKeep(versions, 50).map((v) => Number(v.id.slice(1)));
    assert.deepStrictEqual(kept, [1, 10, ...Array.from({ length: 50 }, (_, i) => 31 + i)]);
  });

  it('prunes old versions and only the stored files no kept version uses', async () => {
    const { library, root } = await lib();
    const id = (await design(root, 'p/p.html', { html: 'x0' }))!;
    const entryAbs = path.join(root, 'p/p.html');
    for (let i = 0; i < 6; i++) {
      await fs.writeFile(entryAbs, `x${i}`);
      const saved = await saveVersion({ library, designId: id, entryAbs, step: 'register' });
      if (i === 2) await nameVersion(root, id, saved.version.id, 'sent to client');
    }
    const result = await pruneVersions(root, 2);
    assert.strictEqual(result.removedVersions, 2);
    const after = (await readDesignVersions(root, id))!.versions;
    assert.deepStrictEqual(after.map((v) => v.note ?? ''), ['', 'sent to client', '', '']);
    // Every kept version can still be restored.
    await restoreVersion({ library, designId: id, versionId: after[1].id });
    assert.strictEqual(await fs.readFile(entryAbs, 'utf8'), 'x2');
  });
});

describe('library: lifecycle', () => {
  it('makes no offer for the first design in a folder and offers a library on the second', async () => {
    const config = await tmp('lib-offer-');
    const ws = await tmp('lib-offer-ws-');
    const status = await libraryStatus({ workspaceRoot: ws, configDir: config });
    assert.strictEqual(status.status, 'none');
    let seen = await recordSeenDesign(config, { workspaceRoot: ws, designId: 'd1', inLibrary: false });
    assert.strictEqual(closingOffer({ status, designId: 'd1', seen }).kind, 'none');
    seen = await recordSeenDesign(config, { workspaceRoot: ws, designId: 'd2', inLibrary: false });
    assert.strictEqual(closingOffer({ status, designId: 'd2', seen }).kind, 'set-up');
  });

  it('remembers "not now" per folder, until a trigger recurs', async () => {
    const config = await tmp('lib-notnow-');
    const ws = await tmp('lib-notnow-ws-');
    await recordSeenDesign(config, { workspaceRoot: ws, designId: 'd1', inLibrary: false });
    await recordSeenDesign(config, { workspaceRoot: ws, designId: 'd2', inLibrary: false });
    await recordNotNow(config, ws, new Date('2026-12-04T00:00:00Z'));
    const seen = (await readSeenFile(config)).folders[0];
    const status = { status: 'none' as const };
    assert.strictEqual(closingOffer({ status, designId: 'd3', seen, now: new Date('2026-12-05T00:00:00Z') }).kind, 'none');
    assert.strictEqual(closingOffer({ status, designId: 'd3', seen, now: new Date('2026-12-05T00:00:00Z'), text: 'I also want it on my laptop' }).kind, 'set-up');
    assert.strictEqual(closingOffer({ status, designId: 'd3', seen, now: new Date('2027-01-10T00:00:00Z') }).kind, 'set-up');
  });

  it('reports available with My designs as a candidate in a repo with no library', async () => {
    const config = await tmp('lib-avail-');
    const home = await tmp('lib-avail-home-');
    const repo = await tmp('lib-avail-repo-');
    const { library } = await ensureLibrary({ root: home, name: 'My designs', layout: 'visible' });
    await rememberLibrary(config, library);
    const status = await libraryStatus({ workspaceRoot: repo, configDir: config });
    assert.strictEqual(status.status, 'available');
    assert.strictEqual(status.candidates?.[0].name, 'My designs');
    assert.strictEqual(closingOffer({ status, designId: 'x' }).kind, 'add');
  });

  it('routes "another screen for the Bloom app" to the library that has Bloom app', async () => {
    const config = await tmp('lib-route-');
    const repo = await tmp('lib-route-repo-');
    const other = await tmp('lib-route-other-');
    const { library } = await linkInPlace({ designsDir: path.join(repo, '.open-design'), name: 'Bloom repo', layout: 'hidden', workspaceRoot: repo, configDir: config });
    await design(repo, '.open-design/bloom/home.html', { product: 'Bloom app' });
    await buildLibraryIndex(library, { configDir: config });
    const match = await routeByProduct({ brief: 'Another screen for the Bloom app: settings', configDir: config, libraries: await listLibraries(config) });
    assert.strictEqual(match?.product, 'Bloom app');
    const status = await libraryStatus({ workspaceRoot: other, configDir: config, brief: 'another screen for the bloom app' });
    assert.strictEqual(status.route?.library.name, 'Bloom repo');
    assert.strictEqual(status.route?.workspaceRoot, repo);
    assert.ok(!(await routeByProduct({ brief: 'a coffee poster', configDir: config, libraries: await listLibraries(config) })));
  });

  it('copies a design in with its assets, rewrites paths, records origin, and a second copy becomes a version', async () => {
    const src = await tmp('lib-copy-src-');
    const target = await tmp('lib-copy-target-');
    const config = await tmp('lib-copy-config-');
    await fs.mkdir(path.join(src, 'shared'), { recursive: true });
    await fs.writeFile(path.join(src, 'shared/logo.png'), 'png');
    await design(src, '.open-design/poster/poster.html', { id: false, html: '<img src="../../shared/logo.png"><link href="style.css" rel="stylesheet">', supportingFiles: ['style.css'] });
    await fs.writeFile(path.join(src, '.open-design/poster/style.css'), 'body{}');
    await fs.writeFile(path.join(src, '.open-design/poster/poster.html.comments.json'), '[]');
    const { library } = await ensureLibrary({ root: target, name: 'My designs', layout: 'visible' });
    const first = await copyDesignIntoLibrary({ sourceEntry: path.join(src, '.open-design/poster/poster.html'), sourceWorkspaceRoot: src, target: library, targetWorkspaceRoot: target, product: 'Cafe', configDir: config });
    assert.strictEqual(first.status, 'copied');
    assert.strictEqual(first.entry, 'cafe/poster/poster.html');
    const html = await fs.readFile(path.join(target, first.entry), 'utf8');
    assert.ok(html.includes('src="assets/logo.png"'), html);
    assert.ok(await fs.stat(path.join(target, 'cafe/poster/assets/logo.png')));
    assert.ok(await fs.stat(path.join(target, 'cafe/poster/style.css')));
    assert.ok(await fs.stat(path.join(target, 'cafe/poster/poster.html.comments.json')));
    const manifest = JSON.parse(await fs.readFile(path.join(target, `${first.entry}.artifact.json`), 'utf8'));
    assert.strictEqual(manifest.metadata.origin.path, path.join(src, '.open-design/poster/poster.html'));
    assert.strictEqual((await designHistory(target, first.designId))[0].step, 'import');
    // The original stays.
    assert.ok(await fs.stat(path.join(src, '.open-design/poster/poster.html')));
    await fs.writeFile(path.join(src, '.open-design/poster/style.css'), 'body{color:red}');
    const second = await copyDesignIntoLibrary({ sourceEntry: path.join(src, '.open-design/poster/poster.html'), sourceWorkspaceRoot: src, target: library, targetWorkspaceRoot: target, product: 'Cafe' });
    assert.strictEqual(second.status, 'version');
    assert.strictEqual(second.designId, first.designId);
    const index = await buildLibraryIndex(library);
    assert.strictEqual(index.records.filter((r) => r.kind === 'design').length, 1);
    assert.strictEqual((await designHistory(target, first.designId)).length, 2);
  });

  it('gives a different design with the same name a suffix', async () => {
    const a = await tmp('lib-suffix-a-');
    const b = await tmp('lib-suffix-b-');
    const target = await tmp('lib-suffix-t-');
    await design(a, '.open-design/poster/poster.html');
    await design(b, '.open-design/poster/poster.html');
    const { library } = await ensureLibrary({ root: target, name: 'L', layout: 'visible' });
    await copyDesignIntoLibrary({ sourceEntry: path.join(a, '.open-design/poster/poster.html'), sourceWorkspaceRoot: a, target: library, targetWorkspaceRoot: target });
    const second = await copyDesignIntoLibrary({ sourceEntry: path.join(b, '.open-design/poster/poster.html'), sourceWorkspaceRoot: b, target: library, targetWorkspaceRoot: target });
    assert.strictEqual(second.entry, 'poster-2/poster.html');
  });

  it('gathers orphans from seen folders newest first, keeps originals and skips duplicates', async () => {
    const config = await tmp('lib-gather-');
    const f1 = await tmp('lib-gather-1-');
    const f2 = await tmp('lib-gather-2-');
    const home = await tmp('lib-gather-home-');
    await design(f1, '.open-design/a/a.html', { title: 'A' });
    await design(f1, '.open-design/b/b.html', { title: 'B' });
    await design(f2, 'Open Design/c/c.html', { title: 'C' });
    const { library } = await ensureLibrary({ root: home, name: 'My designs', layout: 'visible' });
    const orphans = await listOrphans({ folders: [f1, f2], knownHomes: [home] });
    assert.strictEqual(orphans.reduce((n, g) => n + g.designs.length, 0), 3);
    const first = await gatherOrphans({ orphans, target: library, targetWorkspaceRoot: home, configDir: config });
    assert.strictEqual(first.copied.length, 3);
    assert.ok(await fs.stat(path.join(f1, '.open-design/a/a.html')));
    const again = await gatherOrphans({ orphans, target: library, targetWorkspaceRoot: home });
    assert.strictEqual(again.skipped.length, 3);
    assert.strictEqual(again.copied.length, 0);
  });
});

describe('library: moving a whole library', () => {
  it('writes the default .gitignore when a library is made', async () => {
    const root = await tmp('lib-ignore-');
    const { library } = await ensureLibrary({ root: path.join(root, '.open-design'), name: 'App designs', layout: 'hidden' });
    const ignore = await fs.readFile(path.join(library.root, '.gitignore'), 'utf8');
    for (const line of ['.feima/index.json', '.feima/cache/', '.feima/versions/objects/', '.checks/', 'exports/']) assert.ok(ignore.includes(line), line);
  });

  it('keeps ids, versions and its place on the list when the folder moves', async () => {
    const configDir = await tmp('lib-move-cfg-');
    const repo = await tmp('lib-move-repo-');
    const { library } = await ensureLibrary({ root: path.join(repo, '.open-design'), name: 'Bloom', layout: 'hidden' });
    await rememberLibrary(configDir, library, { workspaceRoot: repo });
    const entry = '.open-design/bloom-app/onboarding/welcome/welcome.html';
    const id = (await design(repo, entry, { title: 'Welcome' }))!;
    await saveVersion({ library, designId: id, entryAbs: path.join(repo, entry), step: 'register' });

    // The whole designs folder becomes a library of its own somewhere else.
    const dest = path.join(await tmp('lib-move-dest-'), 'Bloom designs');
    await fs.rename(library.root, dest);
    const status = await libraryStatus({ workspaceRoot: dest, designsDir: dest, configDir });
    assert.strictEqual(status.status, 'linked');
    const listed = await listLibraries(configDir);
    assert.strictEqual(listed.length, 1, 'still one library, found by id');
    assert.strictEqual(listed[0].path, dest);
    assert.strictEqual(listed[0].found, true);

    const moved = (await findWorkspaceLibrary(dest, dest))!;
    const index = await loadLibraryIndex(moved, { configDir });
    const record = index.records.find((r) => r.kind === 'design')!;
    assert.strictEqual(record.id, id);
    assert.strictEqual(record.path, 'bloom-app/onboarding/welcome/welcome.html');
    assert.strictEqual(record.product, 'Bloom app');
    assert.strictEqual((await designHistory(dest, id)).length, 1);
  });
});
