// Claude artifact and Claude Design export import (openspec add-claude-artifact-import),
// against hand-written fixtures in the shapes Claude artifacts take (probes 1.1/1.2 pending).
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import {
  buildReactWrapper,
  formatClaudeArtifactImportResult,
  importClaudeArtifact,
  inspectClaudeExport,
  formatExportInspection,
  looksLikeReact,
  mappedUrl,
  readReactImports,
  safeZipPath,
  unpackZip,
} from '../../import/claudeArtifact';
import { findBrowser } from '../../export/browserDiscovery';
import { readArtifact } from '../../vendored/artifactCreate';

const FIXTURES = path.resolve(__dirname, '../../../src/test/fixtures/claudeArtifact');
const URL_A = 'https://claude.ai/public/artifacts/0f1e2d3c-launch';
const URL_B = 'https://claude.ai/public/artifacts/9a8b7c6d-dashboard';

describe('Claude artifact import', () => {
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-claude-artifact-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  async function copyFixture(name: string, as = name): Promise<string> {
    await fs.mkdir(path.join(root, 'saved'), { recursive: true });
    await fs.copyFile(path.join(FIXTURES, name), path.join(root, 'saved', as));
    return `saved/${as}`;
  }

  it('imports an HTML artifact, moves data: images into assets/ and records the source', async () => {
    const rel = await copyFixture('launch-page.html');
    const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: URL_A, now: new Date('2026-12-04T10:00:00Z') });
    assert.ok(result.ok, !result.ok ? result.error : '');
    assert.strictEqual(result.entryPath, '.open-design/imports/bergkaffee-launch/bergkaffee-launch.html');
    assert.strictEqual(result.status, 'new');
    assert.strictEqual(result.react, false);
    // The same image twice becomes one file.
    assert.strictEqual(result.assets.length, 1);
    assert.match(result.assets[0], /^assets\/image-[0-9a-f]{12}\.png$/);
    const html = await fs.readFile(path.join(root, result.entryPath), 'utf8');
    assert.ok(!html.includes('data:image/png;base64'), 'no data: images left');
    assert.ok(html.includes(`src="${result.assets[0]}"`));
    assert.ok(html.includes(`url(${result.assets[0]})`));
    assert.match(html, /<html lang="de">/);
    assert.match(html, /<title>Bergkaffee launch<\/title>/);
    await fs.access(path.join(root, '.open-design/imports/bergkaffee-launch', result.assets[0]));

    const checks = result.findings.map((f) => f.check);
    assert.ok(checks.includes('import-remote'));
    const blocked = result.findings.find((f) => f.check === 'import-blocked-host');
    assert.ok(blocked && blocked.message.includes('images.example.com'), 'an outside image host is one Claude blocks');
    assert.ok(!blocked!.message.includes('fonts.googleapis.com'), 'Google Fonts is allowed in Claude');
    assert.ok(result.findings.some((f) => f.check === 'import-partial' && f.message.includes('window.claude.complete')));

    const a = await readArtifact({ workspaceRoot: root, entryPath: result.entryPath });
    const source = (a!.manifest!.metadata as Record<string, unknown>).source as Record<string, unknown>;
    assert.deepStrictEqual(
      { kind: source.kind, url: source.url, importedAt: source.importedAt, file: source.file },
      { kind: 'claude-artifact', url: URL_A, importedAt: '2026-12-04T10:00:00.000Z', file: 'launch-page.html' },
    );
    assert.match(String(source.sha256), /^[0-9a-f]{64}$/);
    assert.strictEqual(a!.manifest!.kind, 'html');
  });

  it('needs a claude.ai link for kind artifact and never accepts another site', async () => {
    const rel = await copyFixture('launch-page.html');
    const none = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel });
    assert.ok(!none.ok && /url/.test(none.error));
    const other = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: 'https://evil.example/a' });
    assert.ok(!other.ok && /claude\.ai/.test(other.error));
    const outside = await importClaudeArtifact({ workspaceRoot: root, kind: 'html', path: '../etc/passwd' });
    assert.ok(!outside.ok && /inside the workspace/.test(outside.error));
  });

  it('wraps a React artifact with lucide icons in a runnable page, with no findings', async () => {
    const rel = await copyFixture('pricing-dashboard.jsx');
    const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: URL_B });
    assert.ok(result.ok, !result.ok ? result.error : '');
    assert.strictEqual(result.react, true);
    assert.strictEqual(result.title, 'Pricing Dashboard');
    assert.deepStrictEqual(result.findings, []);
    assert.strictEqual(result.originalFile, '.open-design/imports/pricing-dashboard/pricing-dashboard.jsx');
    assert.strictEqual(await fs.readFile(path.join(root, result.originalFile!), 'utf8'), await fs.readFile(path.join(FIXTURES, 'pricing-dashboard.jsx'), 'utf8'));
    const html = await fs.readFile(path.join(root, result.entryPath), 'utf8');
    const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)![1]).imports as Record<string, string>;
    assert.strictEqual(map.react, 'https://cdn.jsdelivr.net/npm/react@18.3.1/+esm');
    assert.strictEqual(map['lucide-react'], 'https://cdn.jsdelivr.net/npm/lucide-react@0.383.0/+esm');
    assert.ok(map['react/jsx-runtime'] && map['react-dom/client']);
    assert.match(html, /cdn\.tailwindcss\.com\/3\.4\.1/);
    assert.match(html, /@babel\/standalone@7\.26\.4/);
    // The source is embedded as JSON, with no way to close the script early.
    const embedded = JSON.parse(/<script type="application\/json" id="od-react-source">([\s\S]*?)<\/script>/.exec(html)![1]) as string;
    assert.ok(embedded.includes('export default function PricingDashboard'));
    const a = await readArtifact({ workspaceRoot: root, entryPath: result.entryPath });
    assert.strictEqual(((a!.manifest!.metadata as Record<string, unknown>).source as Record<string, unknown>).react, true);
    assert.strictEqual(a!.manifest!.kind, 'html');
  });

  it('still imports a React artifact with shadcn imports, stubbed and named in import-partial', async () => {
    const rel = await copyFixture('signup-card.tsx');
    const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: URL_B });
    assert.ok(result.ok, !result.ok ? result.error : '');
    const partial = result.findings.filter((f) => f.check === 'import-partial');
    const card = partial.find((f) => f.message.includes('@/components/ui/card'));
    assert.ok(card, 'names @/components/ui/card');
    assert.match(card!.message, /CardHeader/);
    assert.match(card!.message, /Replace them with plain elements/);
    assert.ok(partial.some((f) => f.message.includes('@/components/ui/button')));
    assert.ok(partial.some((f) => f.message.includes('@/lib/utils')));
    const html = await fs.readFile(path.join(root, result.entryPath), 'utf8');
    const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)![1]).imports as Record<string, string>;
    const stub = decodeURIComponent(map['@/components/ui/card'].replace(/^data:text\/javascript;charset=utf-8,/, ''));
    for (const name of ['Card', 'CardHeader', 'CardTitle', 'CardContent']) assert.ok(stub.includes(`export const ${name} =`), name);
    assert.match(html, /\['typescript', \{ isTSX: true, allExtensions: true \}\]/);
  });

  it('reads imports with the parser, ignoring type-only ones, and maps pinned libraries', () => {
    const r = readReactImports("import type { X } from 'types-only';\nimport * as d3 from 'd3';\nimport debounce from 'lodash/debounce';\nexport default class Chart {}", true);
    assert.ok(r.ok);
    assert.deepStrictEqual(r.imports.map((i) => i.source), ['d3', 'lodash/debounce']);
    assert.strictEqual(r.componentName, 'Chart');
    assert.strictEqual(mappedUrl('lodash/debounce'), 'https://cdn.jsdelivr.net/npm/lodash@4.17.21/debounce/+esm');
    assert.strictEqual(mappedUrl('three'), 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.module.js');
    assert.strictEqual(mappedUrl('three/examples/jsm/controls/OrbitControls'), 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/jsm/controls/OrbitControls.js');
    assert.strictEqual(mappedUrl('framer-motion'), undefined);
    const w = buildReactWrapper({ source: "import { motion } from 'framer-motion';\nexport default () => <motion.div/>;\n// </script><script>alert(1)</script>", fileName: 'a.jsx', title: 'A <b>' });
    assert.ok(w.findings.some((f) => f.message.includes('framer-motion')));
    assert.ok(!/<\/script><script>alert/.test(w.html), 'the source cannot end its script element');
    assert.match(w.html, /<title>A &lt;b&gt;<\/title>/);
  });

  it('tells a React file from an HTML page', () => {
    assert.strictEqual(looksLikeReact('a.jsx', ''), true);
    assert.strictEqual(looksLikeReact('a.html', 'export default 1'), false);
    assert.strictEqual(looksLikeReact('artifact.txt', "import React from 'react';\nexport default function A() { return <div/>; }"), true);
    assert.strictEqual(looksLikeReact('artifact.txt', '<!doctype html><html></html>'), false);
  });

  it('reports unchanged on a second import of the same link, and keeps the design and its comments', async () => {
    const rel = await copyFixture('launch-page.html');
    const first = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: URL_A });
    assert.ok(first.ok);
    const comments = path.join(root, `${first.entryPath}.comments.json`);
    await fs.writeFile(comments, '[{"id":"c1","text":"Bigger logo"}]');
    const again = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: URL_A, name: 'something-else' });
    assert.ok(again.ok);
    assert.strictEqual(again.status, 'unchanged');
    assert.strictEqual(again.entryPath, first.entryPath, 'found by its link, whatever the name');
    assert.strictEqual(await fs.readFile(comments, 'utf8'), '[{"id":"c1","text":"Bigger logo"}]');

    await fs.writeFile(path.join(root, rel), (await fs.readFile(path.join(root, rel), 'utf8')).replace('Bergkaffee</h1>', 'Bergkaffee 2</h1>'));
    const changed = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: URL_A });
    assert.ok(changed.ok);
    assert.strictEqual(changed.status, 'changed');
    assert.strictEqual(changed.entryPath, first.entryPath);
    assert.match(await fs.readFile(path.join(root, changed.entryPath), 'utf8'), /Bergkaffee 2/);

    // A different artifact with the same title gets its own folder.
    const other = await importClaudeArtifact({ workspaceRoot: root, kind: 'artifact', path: rel, url: 'https://claude.ai/public/artifacts/another' });
    assert.ok(other.ok);
    assert.strictEqual(other.status, 'new');
    assert.strictEqual(other.dir, '.open-design/imports/bergkaffee-launch-2');
    assert.match(formatClaudeArtifactImportResult(changed), /updated in place, comments and checks kept/);
  });

  describe('export ZIP', () => {
    async function writeZip(entries: Record<string, string | Buffer>, name = 'export.zip'): Promise<string> {
      const zip = new JSZip();
      for (const [k, v] of Object.entries(entries)) zip.file(k, v);
      const data = await zip.generateAsync({ type: 'nodebuffer' });
      await fs.mkdir(path.join(root, 'downloads'), { recursive: true });
      await fs.writeFile(path.join(root, 'downloads', name), data);
      return `downloads/${name}`;
    }

    it('unpacks the export: standalone page as the design, print page and assets kept', async () => {
      const rel = await writeZip({
        'Autumn menu/index.html': '<!doctype html><html><head><title>Autumn menu</title><link rel="stylesheet" href="styles.css"></head><body><img src="assets/hero.png" alt=""></body></html>',
        'Autumn menu/print.html': '<!doctype html><html><head><title>Autumn menu (print)</title></head><body></body></html>',
        'Autumn menu/styles.css': '@font-face{font-family:X;src:url(fonts/x.woff2)}',
        'Autumn menu/assets/hero.png': Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        'Autumn menu/fonts/x.woff2': Buffer.from([1, 2, 3]),
        'Autumn menu/notes.exe': 'MZ',
      });
      const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: rel });
      assert.ok(result.ok, !result.ok ? result.error : '');
      assert.strictEqual(result.sourceKind, 'claude-design-export');
      assert.strictEqual(result.entryPath, '.open-design/imports/export/index.html');
      assert.strictEqual(result.printPage, '.open-design/imports/export/print.html');
      for (const f of ['assets/hero.png', 'fonts/x.woff2', 'styles.css']) await fs.access(path.join(root, result.dir, f));
      await assert.rejects(fs.access(path.join(root, result.dir, 'notes.exe')));
      assert.ok(result.findings.some((f) => f.check === 'import-partial' && f.message.includes('.exe')));
      assert.ok(!result.findings.some((f) => f.check === 'import-format-unknown'), 'index.html is a known name');
      const a = await readArtifact({ workspaceRoot: root, entryPath: result.entryPath });
      const source = (a!.manifest!.metadata as Record<string, unknown>).source as Record<string, unknown>;
      assert.strictEqual(source.kind, 'claude-design-export');
      assert.strictEqual(source.printPage, 'print.html');
      assert.ok(source.url === undefined);
      assert.ok((a!.manifest!.supportingFiles as string[]).includes('print.html'));
      assert.match(formatClaudeArtifactImportResult(result), /print version is kept beside it/);

      const again = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: rel });
      assert.ok(again.ok);
      assert.strictEqual(again.status, 'unchanged');
      assert.strictEqual(again.entryPath, result.entryPath);
    });

    it('imports a desktop and a phone page as two designs in one collection, after listing them', async () => {
      const desktop = `<!doctype html><html><head><title>Bloom</title><style>body{margin:0}.hero{padding:80px}</style></head><body>${'<section class="hero">Desktop</section>'.repeat(20)}</body></html>`;
      const mobile = '<!doctype html><html><head><title>Bloom mobile</title><style>body{width:390px;margin:0 auto}</style></head><body><section>Phone</section></body></html>';
      const rel = await writeZip({ 'Bloom Desktop.html': desktop, 'Bloom Mobile.html': mobile }, 'bloom.zip');

      const looked = await inspectClaudeExport({ workspaceRoot: root, path: rel });
      assert.ok(looked.ok, !looked.ok ? looked.error : '');
      assert.deepStrictEqual(looked.pages.map((p) => [p.page, p.role, p.phone, p.responsive]), [['Bloom Desktop.html', 'main', false, false], ['Bloom Mobile.html', 'design', true, false]]);
      assert.match(formatExportInspection(looked), /holds 2 pages\. Nothing was imported yet/);
      await assert.rejects(fs.access(path.join(root, '.open-design')), 'inspect writes nothing');

      const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: rel });
      assert.ok(result.ok, !result.ok ? result.error : '');
      assert.strictEqual(path.posix.basename(result.entryPath), 'Bloom Desktop.html');
      assert.strictEqual(result.collectionId, 'claude-export-bloom');
      assert.deepStrictEqual(result.otherDesigns?.map((d) => [path.posix.basename(d.entryPath), d.phone, d.status]), [['Bloom Mobile.html', true, 'new']]);
      assert.ok(result.findings.some((f) => f.check === 'import-not-responsive'));
      const main = await readArtifact({ workspaceRoot: root, entryPath: result.entryPath });
      const phone = await readArtifact({ workspaceRoot: root, entryPath: result.otherDesigns![0].entryPath });
      assert.strictEqual(main!.manifest!.collectionId, 'claude-export-bloom');
      assert.strictEqual(phone!.manifest!.collectionId, 'claude-export-bloom');
      assert.deepStrictEqual([main!.manifest!.screenIndex, phone!.manifest!.screenIndex], [0, 1]);
      const phoneSource = (phone!.manifest!.metadata as Record<string, unknown>).source as Record<string, unknown>;
      assert.deepStrictEqual([phoneSource.viewport, phoneSource.part, phoneSource.kind], ['phone', 'page', 'claude-design-export']);
      assert.match(formatClaudeArtifactImportResult(result), /The export has 2 pages, so each is its own design/);

      const again = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: rel });
      assert.ok(again.ok);
      assert.strictEqual(again.status, 'unchanged');
      assert.strictEqual(again.entryPath, result.entryPath, 'found by the main page, not the phone page');
      assert.strictEqual(again.otherDesigns![0].status, 'unchanged');

      const flipped = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: rel, main: 'Bloom Mobile.html' });
      assert.ok(flipped.ok);
      assert.strictEqual(path.posix.basename(flipped.entryPath), 'Bloom Mobile.html');
    });

    it('uses the largest top-level page when the names are unknown, and says so', async () => {
      const rel = await writeZip({ 'small.html': '<html><body>a</body></html>', 'Landing page.html': `<html><head><title>Landing</title></head><body>${'x'.repeat(500)}</body></html>` }, 'landing.zip');
      const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: rel });
      assert.ok(result.ok);
      assert.strictEqual(path.posix.basename(result.entryPath), 'Landing page.html');
      assert.ok(result.findings.some((f) => f.check === 'import-format-unknown' && f.message.includes('Landing page.html')));
    });

    it('skips an entry that would leave the import folder and writes nothing outside it', async () => {
      const zip = new JSZip();
      zip.file('index.html', '<html><body>ok</body></html>');
      zip.file('../../evil.html', 'nope');
      const data = await zip.generateAsync({ type: 'nodebuffer' });
      await fs.writeFile(path.join(root, 'evil.zip'), data);
      const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: 'evil.zip' });
      assert.ok(result.ok, !result.ok ? result.error : '');
      const unsafe = result.findings.find((f) => f.check === 'import-unsafe-path');
      assert.ok(unsafe && unsafe.message.includes('../../evil.html'));
      await assert.rejects(fs.access(path.join(root, 'evil.html')));
      await assert.rejects(fs.access(path.join(root, '.open-design', 'evil.html')));
      await assert.rejects(fs.access(path.join(path.dirname(root), 'evil.html')));
    });

    it('normalises entry paths and enforces the limits', async () => {
      assert.strictEqual(safeZipPath('a/./b/c.html'), 'a/b/c.html');
      assert.strictEqual(safeZipPath('a\\b.html'), 'a/b.html');
      for (const bad of ['../x', 'a/../../x', '/etc/passwd', 'C:/x', 'a/..']) assert.strictEqual(safeZipPath(bad), undefined, bad);
      const zip = new JSZip();
      for (let i = 0; i < 5; i++) zip.file(`f${i}.html`, 'x'.repeat(100));
      const data = await zip.generateAsync({ type: 'nodebuffer' });
      const tooMany = await unpackZip(data, path.join(root, 'out1'), { maxBytes: 1e6, maxFiles: 3 });
      assert.ok(!tooMany.ok && /5 files/.test(tooMany.error));
      const tooBig = await unpackZip(data, path.join(root, 'out2'), { maxBytes: 300, maxFiles: 100 });
      assert.ok(!tooBig.ok && /MB/.test(tooBig.error));
      const notZip = await importClaudeArtifact({ workspaceRoot: root, kind: 'export-zip', path: await copyFixture('launch-page.html', 'fake.zip') });
      assert.ok(!notZip.ok && /not a ZIP/.test(notZip.error));
    });

    it('skips symbolic links', async () => {
      const zip = new JSZip();
      zip.file('index.html', '<html><body>ok</body></html>');
      zip.file('link.html', '/etc/passwd', { unixPermissions: 0o120777 });
      const data = await zip.generateAsync({ type: 'nodebuffer', platform: 'UNIX' });
      const r = await unpackZip(data, path.join(root, 'out'));
      assert.ok(r.ok);
      assert.deepStrictEqual(r.unpacked.files, ['index.html']);
      assert.ok(r.unpacked.findings.some((f) => /symbolic link/.test(f.message)));
    });
  });

  it('flatten renders once and saves the page without scripts', async function () {
    const found = await findBrowser({});
    if (!found.ok) this.skip();
    this.timeout(60000);
    await fs.mkdir(path.join(root, 'saved'), { recursive: true });
    await fs.writeFile(
      path.join(root, 'saved', 'poster.html'),
      '<!doctype html><html><head><title>Poster</title></head><body><h1 id="t">Loading</h1><button onclick="alert(1)">Go</button><script>document.getElementById("t").textContent = "Made by script";</script></body></html>',
    );
    const result = await importClaudeArtifact({ workspaceRoot: root, kind: 'html', path: 'saved/poster.html', flatten: true });
    assert.ok(result.ok, !result.ok ? result.error : '');
    assert.strictEqual(result.flattened, true, JSON.stringify(result.findings));
    const html = await fs.readFile(path.join(root, result.entryPath), 'utf8');
    assert.ok(!/<script/i.test(html), 'no <script> left');
    assert.ok(!/onclick/i.test(html), 'no inline handlers left');
    assert.match(html, /Made by script/);
    assert.ok(result.findings.some((f) => f.check === 'import-flattened'));
  });
});
