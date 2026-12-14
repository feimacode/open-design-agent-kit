// Claude Design canvas import (openspec add-claude-design-import), against a
// fixture canvas written in the format the Design type describes.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { formatCanvasImportResult, importClaudeDesignCanvas, parseCanvasJson, runRenderVals } from '../../import/claudeDesignCanvas';
import { validateMoments } from '../../generation/moments';
import { readArtifact } from '../../vendored/artifactCreate';

const URL = 'https://claude.ai/artifact/abc123';

const MAIN = `<!doctype html><html><head><style>.hero{background:url(/_blob/bg1) center/cover}</style><script src="https://cdn.example/support.js?v=7"></script></head><body>
<x-dc data-props='{"title":{"default":"Rosa"},"open":true,"dishes":[{"name":"Gnocchi"},{"name":"Ragu"}]}'>
<section class="hero"><h1>{{title}}</h1><p>{{tagline}}</p><img src="/_blob/logo1" alt="logo"><img src="/_blob/gone9" alt="missing"></section>
<sc-if test="open"><p class="open">Open today</p></sc-if>
<sc-if test="!open"><p class="closed">Closed</p></sc-if>
<ul><sc-for each="dishes" as="d"><li>{{d.name}}</li></sc-for></ul>
<dc-import src="Badge" label="{{title}} since 1987"></dc-import><dc-import src="../../../secret"></dc-import>
<a href="Menu.dc.html">See the menu</a>
<sc-widget>kept text</sc-widget>
</x-dc>
<script>class DCLogic { constructor(p) { this.p = p; } renderVals(p) { return { tagline: p.title + "'s kitchen" }; } }</script>
</body></html>`;
const MENU = `<!doctype html><html><head></head><body><x-dc data-props='{}'><h1>Menu</h1><button data-dc-goto="Book">Book a table</button></x-dc></body></html>`;
const BOOK = `<!doctype html><html><head></head><body><x-dc data-props='{"n":2}'><h1>Booked for {{n}}</h1></x-dc><script>class DCLogic { renderVals() { throw new Error('kaput'); } }</script></body></html>`;
const BADGE = `<x-dc data-props='{"label":"x"}'><span class="badge">{{label}}</span></x-dc>`;

async function fixture(root: string): Promise<string> {
  const folder = path.join(root, 'canvas-files');
  await fs.mkdir(path.join(folder, 'project'), { recursive: true });
  await fs.writeFile(
    path.join(folder, 'project', 'canvas.json'),
    JSON.stringify({ title: "Rosa's site", boards: [{ name: 'Book', w: 390, h: 844 }, { name: 'Main', w: 1440, h: 900, is_interactive: true }, { name: 'Menu', expand: 'fill' }], order: ['Main', 'Menu', 'Book'] }),
  );
  await fs.writeFile(path.join(folder, 'project', 'Main.dc.html'), MAIN);
  await fs.writeFile(path.join(folder, 'project', 'Menu.dc.html'), MENU);
  await fs.writeFile(path.join(folder, 'project', 'Book.dc.html'), BOOK);
  await fs.writeFile(path.join(folder, 'project', 'Badge.dc.html'), BADGE);
  await fs.writeFile(path.join(folder, 'bg1.jpg'), 'jpg');
  await fs.writeFile(path.join(folder, 'logo1.png'), 'png');
  return 'canvas-files';
}

describe('Claude Design canvas import', () => {
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-canvas-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('reads canvas.json boards as a list or a map, in order', () => {
    const list = parseCanvasJson({ boards: [{ name: 'B' }, { name: 'A', w: 100, h: 50, expand: 'fill' }], order: ['A', 'B'] });
    assert.ok(!('error' in list));
    assert.deepStrictEqual(list.boards.map((b) => [b.name, b.file, b.fluid]), [['A', 'A.dc.html', true], ['B', 'B.dc.html', false]]);
    const map = parseCanvasJson({ boards: { Home: { w: 10 } }, release: 3 });
    assert.ok(!('error' in map));
    assert.strictEqual(map.boards[0].width, 10);
    assert.strictEqual(map.release, '3');
    assert.ok('error' in parseCanvasJson({ boards: [] }));
  });

  it('runs renderVals in a sandbox without require or network, and stops a loop', () => {
    assert.deepStrictEqual(runRenderVals('class DCLogic { renderVals(p) { return { x: p.a * 2 }; } }', { a: 2 }), { ok: true, vals: { x: 4 } });
    const req = runRenderVals('class DCLogic { renderVals() { return { f: typeof require + typeof fetch + typeof process }; } }', {});
    assert.ok(req.ok);
    assert.strictEqual(req.vals.f, 'undefinedundefinedundefined');
    const escape = runRenderVals('class DCLogic { renderVals() { return { p: typeof this.constructor.constructor("return typeof process")() }; } }', {});
    assert.ok(!escape.ok || escape.vals.p !== 'object', 'no way back to the host');
    const loop = runRenderVals('class DCLogic { renderVals() { for(;;){} } }', {});
    assert.ok(!loop.ok);
    assert.match(loop.error, /timed out/i);
  });

  it('turns each artboard into a plain design: holes, conditions, repeats, children, uploads and links', async () => {
    const folder = await fixture(root);
    const r = await importClaudeDesignCanvas({ workspaceRoot: root, folder, url: URL });
    assert.ok(r.ok, r.ok ? '' : r.error);
    assert.strictEqual(r.dir, '.open-design/imports/rosa-s-site');
    assert.deepStrictEqual(r.designs.map((d) => [d.board, d.status]), [['Main', 'new'], ['Menu', 'new'], ['Book', 'new']]);
    const main = await fs.readFile(path.join(root, r.dir, 'main.html'), 'utf8');
    assert.match(main, /<h1>Rosa<\/h1>/);
    assert.match(main, /<p>Rosa's kitchen<\/p>/);
    assert.match(main, /Open today/);
    assert.doesNotMatch(main, /Closed|<sc-|<x-dc|<dc-import|class DCLogic|support\.js/);
    assert.match(main, /<li>Gnocchi<\/li><li>Ragu<\/li>/);
    assert.match(main, /<span class="badge">Rosa since 1987<\/span>/);
    assert.match(main, /url\(uploads\/bg1\.jpg\)/);
    assert.match(main, /src="uploads\/logo1\.png"/);
    assert.match(main, /src="data:image\/svg\+xml,[^"]*Missing%20upload%20gone9/);
    assert.match(main, /<a href="menu\.html" data-od-goto="menu">See the menu<\/a>/);
    assert.match(main, /kept text/);
    assert.match(main, /body\{width:1440px;min-height:900px;\}/);
    await fs.stat(path.join(root, r.dir, 'uploads', 'logo1.png'));
    const menu = await fs.readFile(path.join(root, r.dir, 'menu.html'), 'utf8');
    assert.match(menu, /<button onclick="location\.href='book\.html'" data-od-goto="book">Book a table<\/button>/);
    assert.doesNotMatch(menu, /data-od-canvas-size/, 'a fill artboard is a fluid page');

    const mainFindings = r.designs[0].findings.map((f) => f.message).join(' ');
    assert.match(mainFindings, /<sc-widget> is a canvas element the importer doesn't know/);
    assert.match(mainFindings, /the component \.\.\/\.\.\/\.\.\/secret wasn't in the folder/);
    assert.match(r.designs[2].findings.map((f) => f.message).join(' '), /renderVals\(\) failed \(kaput\)/);
    const book = await fs.readFile(path.join(root, r.dir, 'book.html'), 'utf8');
    assert.match(book, /Booked for 2/, 'a failing renderVals keeps the defaults');
    const checks = r.findings.map((f) => f.check);
    assert.ok(checks.includes('import-upload-missing'));
    assert.ok(checks.includes('import-format-unknown'));
    assert.match(r.findings.find((f) => f.check === 'import-format-unknown')!.message, /release 7/);

    const manifest = (await readArtifact({ workspaceRoot: root, entryPath: `${r.dir}/main.html` }))!.manifest!;
    assert.strictEqual(manifest.collectionId, 'canvas-rosa-s-site');
    assert.strictEqual(manifest.screenIndex, 0);
    assert.deepStrictEqual((manifest.metadata as { source: Record<string, unknown> }).source.kind, 'claude-design');
    assert.strictEqual((manifest.metadata as { source: Record<string, unknown> }).source.url, URL);

    assert.strictEqual(r.suggestedMoments.length, 1);
    assert.strictEqual(r.suggestedMoments[0].entryPath, `${r.dir}/main.html`);
    const moment = r.suggestedMoments[0].moments[0];
    assert.deepStrictEqual(moment.steps, [{ action: 'click', target: 'text=See the menu' }, { action: 'click', target: 'text=Book a table' }]);
    assert.deepStrictEqual(moment.expect, { url: 'book.html' });
    assert.ok(validateMoments(r.suggestedMoments[0].moments).ok, 'suggested moments register as they are');
    assert.match(formatCanvasImportResult(r), /3 artboards as designs .* \(3 new, 0 changed, 0 unchanged\)/);
  });

  it('imports with the defaults and a finding when renderVals may not run (the hosted server)', async () => {
    const folder = await fixture(root);
    const r = await importClaudeDesignCanvas({ workspaceRoot: root, folder, url: URL, runLogic: false });
    assert.ok(r.ok);
    const main = await fs.readFile(path.join(root, r.dir, 'main.html'), 'utf8');
    assert.match(main, /<h1>Rosa<\/h1>/);
    assert.match(r.designs[0].findings.map((f) => f.message).join(' '), /renderVals\(\) wasn't run on this server/);
  });

  it('re-imports into the same designs and names the artboards that changed', async () => {
    const folder = await fixture(root);
    const first = await importClaudeDesignCanvas({ workspaceRoot: root, folder, url: URL });
    assert.ok(first.ok);
    await fs.writeFile(path.join(root, folder, 'project', 'Menu.dc.html'), MENU.replace('<h1>Menu</h1>', '<h1>Our menu</h1>'));
    const again = await importClaudeDesignCanvas({ workspaceRoot: root, folder, url: URL });
    assert.ok(again.ok);
    assert.deepStrictEqual(again.designs.map((d) => [d.board, d.status]), [['Main', 'unchanged'], ['Menu', 'changed'], ['Book', 'unchanged']]);
  });

  it('refuses a folder without canvas.json and a link that is not claude.ai', async () => {
    await fs.mkdir(path.join(root, 'empty'));
    const none = await importClaudeDesignCanvas({ workspaceRoot: root, folder: 'empty', url: URL });
    assert.ok(!none.ok);
    assert.match(none.error, /No canvas\.json/);
    const outside = await importClaudeDesignCanvas({ workspaceRoot: root, folder: '../', url: URL });
    assert.ok(!outside.ok);
    assert.match(outside.error, /inside the workspace/);
    const bad = await importClaudeDesignCanvas({ workspaceRoot: root, folder: 'empty', url: 'https://evil.example/x' });
    assert.ok(!bad.ok);
    assert.match(bad.error, /claude\.ai link/);
  });
});
