// Kit designs to Claude Design (openspec add-claude-design-canvas-export):
// the canvas folder, uploads, links, fluid pages, the publish steps and the
// round trip through import_feima_design_canvas. Pages without scripts need
// no browser.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { applyClaudeDesignUploads, artboardContentHash, exportClaudeDesign, formatClaudeDesignExport, readExportMark } from '../../export/claudeDesignExport';
import { prepareClaudeDesignPublish } from '../../generation/publishClaudeDesign';
import { publishArtifact } from '../../generation/publishArtifact';
import { importClaudeDesignCanvas, formatCanvasImportResult } from '../../import/claudeDesignCanvas';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';
import { validatePublished } from '../../workspace/shareRecords';
import { findBrowser } from '../../export/browserDiscovery';

async function tmp(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), 'od-cd-'));
}

async function design(root: string, entryPath: string, html: string, manifest: Record<string, unknown>): Promise<void> {
  await fs.mkdir(path.dirname(path.join(root, entryPath)), { recursive: true });
  await fs.writeFile(path.join(root, entryPath), html);
  await writeArtifactManifest({ workspaceRoot: root, entryPath, artifactManifest: { kind: 'html', renderer: 'html', exports: ['png'], ...manifest } });
}

const POSTER = `<!doctype html><html lang="en"><head><title>Coffee</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap">
<link rel="stylesheet" href="poster.css">
<style>h1{font-family:"Extenda 30 Deca", sans-serif}.hero{background:url(assets/bg.png)}</style></head>
<body class="dark"><div data-od-card style="width:1080px;height:1350px"><h1>Brew {{day}}</h1><img src="assets/hero.png" alt="Cup"></div></body></html>`;

describe('Claude Design canvas export (add-claude-design-canvas-export)', () => {
  it('writes a fixed artboard with uploads, Google Fonts, stand-ins and the export mark', async () => {
    const root = await tmp();
    await fs.mkdir(path.join(root, '.open-design/coffee/assets'), { recursive: true });
    await fs.writeFile(path.join(root, '.open-design/coffee/assets/hero.png'), 'png-hero');
    await fs.writeFile(path.join(root, '.open-design/coffee/assets/bg.png'), 'png-bg');
    await fs.writeFile(path.join(root, '.open-design/coffee/poster.css'), 'p{color:red;background:url(assets/hero.png)}');
    await design(root, '.open-design/coffee/coffee.html', POSTER, { title: 'Coffee poster', metadata: { size: { width: 1080, height: 1350 } } });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: '.open-design/coffee/coffee.html', format: 'claude-design', now: new Date('2026-12-08T00:00:00Z') });
    assert.ok(result.ok, !result.ok ? result.error : '');
    if (!result.ok) return;
    assert.strictEqual(result.dir, '.open-design/coffee/exports/claude-design');
    assert.deepStrictEqual(result.files, ['project/canvas.json', 'project/Main.dc.html']);
    const canvas = JSON.parse(await fs.readFile(path.join(root, result.dir, 'project/canvas.json'), 'utf8'));
    assert.strictEqual(canvas.v, 3);
    assert.deepStrictEqual(canvas.boards['Main.dc.html'], { x: 0, y: 0, w: 1080, h: 1350, title: 'Coffee poster' });
    const board = await fs.readFile(path.join(root, result.dir, 'project/Main.dc.html'), 'utf8');
    assert.match(board, /<script src="\.\/support\.js"><\/script>/);
    assert.match(board, /<x-dc>\n<helmet>/);
    assert.match(board, /data-dc-script data-props='\{"\$preview":\{"width":1080,"height":1350\}\}'/);
    assert.match(board, /fonts\.googleapis\.com\/css2\?family=Inter/);
    assert.match(board, /"Extenda 30 Deca", "Big Shoulders Display"/);
    assert.doesNotMatch(board, /assets\/hero\.png|<link rel="stylesheet" href="poster\.css"/);
    assert.match(board, /color:red/);
    assert.match(board, /Brew \{\u200b\{day\}\u200b\}/);
    assert.match(board, /class="dark"/);
    assert.match(board, /width:1080px;height:1350px/);
    // hero.png is used twice but uploaded once.
    assert.strictEqual(result.uploads.length, 2);
    const uploads = JSON.parse(await fs.readFile(path.join(root, result.dir, 'uploads.json'), 'utf8'));
    assert.strictEqual(uploads[0].placeholder, '__od_upload_1__');
    const mark = readExportMark(board);
    assert.strictEqual(mark?.entry, '.open-design/coffee/coffee.html');
    assert.strictEqual(mark?.hash, artboardContentHash(board));
    assert.match(formatClaudeDesignExport(result), /provider "claude-design"/);
  });

  it('keeps the first style rule after Google Fonts links, and trusts the families they link', async () => {
    const root = await tmp();
    const html = `<!doctype html><html lang="en"><head><title>Sale</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Inter+Tight:wght@500;700&display=swap">
<style>:root{--bg:#0e68df}body{font-family:"Inter Tight",sans-serif}h1{font-family:"Anton",sans-serif}</style></head>
<body><div data-od-card style="width:794px;height:1123px;background:var(--bg)"><h1>50%</h1></div></body></html>`;
    await design(root, 'sale/sale.html', html, { title: 'Sale poster' });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: 'sale/sale.html', format: 'claude-design' });
    assert.ok(result.ok, !result.ok ? result.error : '');
    if (!result.ok) return;
    const board = await fs.readFile(path.join(root, result.dir, 'project/Main.dc.html'), 'utf8');
    const style = /<style>([\s\S]*?)<\/style>/.exec(board)?.[1] ?? '';
    // No bare declarations before the first rule: they would make :root an invalid selector.
    assert.match(style.trimStart(), /^:root\{--bg:#0e68df\}/);
    assert.match(board, /family=Inter\+Tight/);
    assert.doesNotMatch(board, /"Inter Tight", "Inter"/);
  });

  it('exports a collection as linked artboards in one row, and a fluid page fills', async () => {
    const root = await tmp();
    await design(root, '.open-design/app/home.html', '<html><body><a href="menu.html">Menu</a></body></html>', { title: 'Home', collectionId: 'app', screenIndex: 0 });
    await design(root, '.open-design/app/menu.html', '<html><body><a href="home.html">Back</a></body></html>', { title: 'Menu', collectionId: 'app', screenIndex: 1 });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: '.open-design/app/home.html', format: 'claude-design' });
    assert.ok(result.ok);
    if (!result.ok) return;
    assert.deepStrictEqual(result.boards.map((b) => b.file), ['home.dc.html', 'menu.dc.html']);
    const canvas = JSON.parse(await fs.readFile(path.join(root, result.dir, 'project/canvas.json'), 'utf8'));
    assert.strictEqual(canvas.boards['menu.dc.html'].x, 1440 + 80);
    assert.strictEqual(canvas.boards['home.dc.html'].expand, 'fill');
    const home = await fs.readFile(path.join(root, result.dir, 'project/home.dc.html'), 'utf8');
    assert.match(home, /href="menu\.dc\.html"/);
    assert.match(home, /min-height:100vh/);
  });

  it('sends decks to claude-slides', async () => {
    const root = await tmp();
    await design(root, '.open-design/deck/deck.html', '<html><body><section class="slide">One</section></body></html>', { kind: 'deck', title: 'Deck' });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: '.open-design/deck/deck.html', format: 'claude-design' });
    assert.ok(!result.ok && /claude-slides/.test(result.error));
  });

  it('swaps upload URLs in and refuses anything but a placeholder', async () => {
    const root = await tmp();
    await fs.mkdir(path.join(root, 'x/project'), { recursive: true });
    await fs.writeFile(path.join(root, 'x/project/Main.dc.html'), '<img src="__od_upload_1__"><img src="__od_upload_2__">');
    const partial = await applyClaudeDesignUploads(root, 'x', ['project/Main.dc.html'], { __od_upload_1__: '/_blob/abc' });
    assert.ok(partial.ok && partial.missing[0] === '__od_upload_2__');
    const bad = await applyClaudeDesignUploads(root, 'x', ['project/Main.dc.html'], { evil: '/_blob/abc' });
    assert.ok(!bad.ok);
    const badUrl = await applyClaudeDesignUploads(root, 'x', ['project/Main.dc.html'], { __od_upload_2__: 'javascript:alert(1)' });
    assert.ok(!badUrl.ok);
  });

  it('publishes in steps: create, upload, call back, publish_files, record', async () => {
    const root = await tmp();
    await fs.mkdir(path.join(root, '.open-design/p/assets'), { recursive: true });
    await fs.writeFile(path.join(root, '.open-design/p/assets/a.png'), 'png');
    await design(root, '.open-design/p/p.html', '<html><body><img src="assets/a.png" alt=""></body></html>', { title: 'P', metadata: { size: { width: 800, height: 600 } } });
    const first = await publishArtifact({ workspaceRoot: root, entryPath: '.open-design/p/p.html', provider: 'claude-design' });
    assert.ok(first.ok, first.text);
    assert.match(first.text, /create_from_type/);
    assert.match(first.text, /upload_asset/);
    assert.match(first.text, /__od_upload_1__/);
    const second = await publishArtifact({ workspaceRoot: root, entryPath: '.open-design/p/p.html', provider: 'claude-design', uploads: { __od_upload_1__: '/_blob/xyz' } });
    assert.ok(second.ok, second.text);
    assert.match(second.text, /publish_files/);
    assert.match(second.text, /"as": "project\/Main\.dc\.html"/);
    const board = await fs.readFile(path.join(root, '.open-design/p/exports/claude-design/project/Main.dc.html'), 'utf8');
    assert.match(board, /src="\/_blob\/xyz"/);
    assert.ok(validatePublished({ provider: 'claude-design', url: 'https://claude.ai/artifact/abc' }).ok);
    assert.ok(!validatePublished({ provider: 'claude-design', url: 'https://example.com/a' }).ok);
    const recorded = await publishArtifact({ workspaceRoot: root, entryPath: '.open-design/p/p.html', published: { provider: 'claude-design', url: 'https://claude.ai/artifact/abc' } });
    assert.ok(recorded.ok);
    const art = await readArtifact({ workspaceRoot: root, entryPath: '.open-design/p/p.html' });
    const again = await prepareClaudeDesignPublish({ workspaceRoot: root, entryPath: '.open-design/p/p.html', manifest: art!.manifest!, records: [{ provider: 'claude-design', url: 'https://claude.ai/artifact/abc', siteRef: 'https://claude.ai/artifact/abc', publishedAt: 'now' }] });
    assert.match(again.text, /already has one: https:\/\/claude\.ai\/artifact\/abc/);
    assert.match(again.text, /ask before replacing/);
  });

  it('round trip: the canvas import names only artboards edited on the canvas', async () => {
    const root = await tmp();
    await design(root, '.open-design/a/one.html', '<html><body><h1>One</h1></body></html>', { title: 'One', collectionId: 'ab', screenIndex: 0, metadata: { size: { width: 400, height: 300 } } });
    await design(root, '.open-design/a/two.html', '<html><body><h1>Two</h1></body></html>', { title: 'Two', collectionId: 'ab', screenIndex: 1, metadata: { size: { width: 400, height: 300 } } });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: '.open-design/a/one.html', format: 'claude-design' });
    assert.ok(result.ok);
    if (!result.ok) return;
    const folder = path.join(root, result.dir);
    const twoPath = path.join(folder, 'project/two.dc.html');
    await fs.writeFile(twoPath, (await fs.readFile(twoPath, 'utf8')).replace('<h1>Two</h1>', '<h1>Two, edited</h1>'));
    const imported = await importClaudeDesignCanvas({ workspaceRoot: root, folder: result.dir, url: 'https://claude.ai/artifact/abc', runLogic: false });
    assert.ok(imported.ok, !imported.ok ? imported.error : '');
    if (!imported.ok) return;
    const byBoard = new Map(imported.designs.map((d) => [d.board, d.exportedFrom]));
    assert.deepStrictEqual(byBoard.get('One'), { entryPath: '.open-design/a/one.html', editedOnCanvas: false });
    assert.deepStrictEqual(byBoard.get('Two'), { entryPath: '.open-design/a/two.html', editedOnCanvas: true });
    assert.match(formatCanvasImportResult(imported), /edited on the canvas since: Two/);
  });
});

describe('Claude Design export in a browser (add-claude-design-canvas-export)', function () {
  this.timeout(60000);
  before(async function () {
    if (!(await findBrowser()).ok) this.skip();
  });

  it('writes a Slides deck: one section per slide, notes last, pinned parts in small groups', async () => {
    const root = await tmp();
    const deck = `<!doctype html><html><head><style>
      body{margin:0;font-family:Inter,Arial,sans-serif}
      .slide{width:1600px;height:900px;position:relative;display:none;overflow:hidden;background:#fafafa}
      .slide.active{display:block}
      h1{position:absolute;left:80px;top:60px;margin:0;font-size:64px}
      .box{position:absolute;top:300px;width:40px;height:40px;background:#123}
    </style></head><body>
      <section class="slide active"><h1>Hello {{name}}</h1>${Array.from({ length: 30 }, (_, i) => `<div class="box" style="left:${80 + i * 48}px"></div>`).join('')}<aside class="notes">Say hi.</aside></section>
      <section class="slide"><h1>Second</h1></section>
    </body></html>`;
    await design(root, '.open-design/deck/deck.html', deck, { kind: 'deck', renderer: 'deck-html', title: 'Talk' });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: '.open-design/deck/deck.html', format: 'claude-slides' });
    assert.ok(result.ok, !result.ok ? result.error : '');
    if (!result.ok) return;
    assert.deepStrictEqual(result.files, ['project/deck.json', 'project/deck.css', 'project/slides/s1.html', 'project/slides/s2.html']);
    const index = JSON.parse(await fs.readFile(path.join(root, result.dir, 'project/deck.json'), 'utf8'));
    assert.strictEqual(index.v, 5);
    assert.deepStrictEqual(index.order, ['s1', 's2']);
    assert.deepStrictEqual(index.format, { v: 1, shared: ['project/deck.css'] });
    const s1 = await fs.readFile(path.join(root, result.dir, 'project/slides/s1.html'), 'utf8');
    assert.match(s1, /^<section id="s1"/);
    assert.match(s1, /<aside>Say hi\.<\/aside>\n<\/section>\n$/);
    assert.doesNotMatch(s1, /data:image/);
    assert.match(s1, /\{\u200b\{name\}\u200b\}/);
    // No div holds more than 20 pinned children.
    for (const layer of s1.split('<div style="position:absolute;left:0;top:0;width:1920px;height:1080px">').slice(1)) {
      const body = layer.split('\n</div>')[0]!;
      assert.ok((body.match(/^<(div|img|p) /gm) ?? []).length <= 20);
    }
    // 1600 wide scales to 1920.
    assert.match(s1, /font-size:76\.8px/);
  });

  it('turns a canvas drawn by a script into a picture', async () => {
    const root = await tmp();
    const html = `<!doctype html><html><head></head><body><h1>Chart</h1><canvas id="sales" aria-label="Sales chart" width="200" height="100"></canvas>
      <script>const c=document.getElementById('sales').getContext('2d');c.fillStyle='#f00';c.fillRect(0,0,200,100);document.body.insertAdjacentHTML('beforeend','<p id="made">Made by script</p>');</script></body></html>`;
    await design(root, '.open-design/d/d.html', html, { title: 'Dash', metadata: { size: { width: 800, height: 600 } } });
    const result = await exportClaudeDesign({ workspaceRoot: root, entryPath: '.open-design/d/d.html', format: 'claude-design' });
    assert.ok(result.ok, !result.ok ? result.error : '');
    if (!result.ok) return;
    const board = await fs.readFile(path.join(root, result.dir, 'project/Main.dc.html'), 'utf8');
    assert.doesNotMatch(board, /<canvas|getContext/);
    assert.match(board, /Made by script/);
    assert.match(board, /<img src="__od_upload_1__" alt="Sales chart"/);
    assert.ok(result.findings.some((f) => f.check === 'export-flattened' && /Sales chart/.test(f.message)));
  });
});
