// The design showcase (openspec add-design-showcase): building the folder and
// page, presets, the play runtime in a real browser, the PDF, the cover note
// and the inlined Claude artifact variant.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { openArtifactPage } from '../../export/artifactPage';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact, formatExportResult } from '../../export/exportArtifact';
import { buildShowcase, formatShowcaseResult, renderShowcaseHtml, showcaseOf } from '../../export/showcase';
import { validateMoments } from '../../generation/moments';
import { publishArtifact } from '../../generation/publishArtifact';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Cafe</title><link rel="stylesheet" href="../shared/site.css"></head>
<body><button id="toggle" data-od-id="menu-button" onclick="document.getElementById('menu').classList.toggle('open')">Menu</button>
<nav id="menu"><a href="book.html">Book a table</a></nav><img src="logo.svg" alt=""></body></html>`;
const BOOK = `<!doctype html><html><head><meta charset="utf-8"><title>Book</title></head><body><h1>Table booked</h1></body></html>`;
const PLAIN = `<!doctype html><html><head><meta charset="utf-8"><title>Plain</title></head><body><h1>Plain page</h1></body></html>`;

async function setup(root: string): Promise<void> {
  const cafe = path.join(root, '.open-design', 'cafe');
  await fs.mkdir(path.join(cafe, 'exports'), { recursive: true });
  await fs.mkdir(path.join(root, '.open-design', 'shared'), { recursive: true });
  await fs.mkdir(path.join(root, '.open-design', 'plain'), { recursive: true });
  await fs.writeFile(path.join(cafe, 'index.html'), PAGE);
  await fs.writeFile(path.join(cafe, 'book.html'), BOOK);
  await fs.writeFile(path.join(cafe, 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
  await fs.writeFile(path.join(cafe, 'exports', 'old.png'), 'x');
  await fs.writeFile(path.join(root, '.open-design', 'shared', 'site.css'), '#menu{display:none}#menu.open{display:block}body{font:16px sans-serif;padding:24px}');
  await fs.writeFile(path.join(root, '.open-design', 'plain', 'index.html'), PLAIN);
  const moments = validateMoments([{ title: 'Book a table', steps: [{ action: 'click', target: 'menu-button' }, { action: 'click', target: 'text=Book a table' }], expect: { url: 'book.html' } }]);
  assert.ok(moments.ok);
  await writeArtifactManifest({ workspaceRoot: root, entryPath: '.open-design/cafe/index.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['png'], title: 'Cafe', metadata: { moments: moments.moments } } });
  await writeArtifactManifest({ workspaceRoot: root, entryPath: '.open-design/plain/index.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['png'], title: 'Plain' } });
}

describe('design showcase: building', () => {
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-showcase-'));
    await setup(root);
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('copies each design folder (without exports or sidecars), the files it references outside it, and registers the page', async () => {
    const r = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html', '.open-design/plain/index.html'], title: 'Cafe review', now: new Date('2026-12-03T10:00:00Z') });
    assert.ok(r.ok, r.ok ? '' : r.error);
    assert.strictEqual(r.page, '.open-design/showcase/cafe-review/index.html');
    const dir = path.join(root, '.open-design/showcase/cafe-review');
    const copied = await fs.readFile(path.join(dir, 'designs/cafe/index.html'), 'utf8');
    assert.match(copied, /href="_shared\/open-design\/shared\/site\.css"/);
    await fs.stat(path.join(dir, 'designs/cafe/_shared/open-design/shared/site.css'));
    await fs.stat(path.join(dir, 'designs/cafe/book.html'));
    await fs.stat(path.join(dir, 'designs/cafe/logo.svg'));
    await assert.rejects(fs.stat(path.join(dir, 'designs/cafe/exports')));
    await assert.rejects(fs.stat(path.join(dir, 'designs/cafe/index.html.artifact.json')));
    const html = await fs.readFile(path.join(dir, 'index.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(html, /Built 2026-12-03 10:00 UTC/);
    assert.match(html, /data-play="1"/);
    assert.match(html, /Not checked yet/);
    const manifest = (await readArtifact({ workspaceRoot: root, entryPath: r.page }))!.manifest!;
    const meta = showcaseOf(manifest)!;
    assert.strictEqual(meta.preset, 'team-review');
    assert.deepStrictEqual(meta.designs.map((d) => d.frame), ['designs/cafe/index.html', 'designs/plain/index.html']);
    assert.deepStrictEqual(manifest.supportingFiles, ['designs', 'media']);
    assert.match(formatShowcaseResult(r), /Plain has interaction moments|Plain has/);
    assert.match(r.notes.join(' '), /Plain has interaction moments.*Offer to add/);
  });

  it('refuses more than six designs and an unknown preset', async () => {
    const seven = Array.from({ length: 7 }, (_, i) => `.open-design/d${i}/index.html`);
    const r = await buildShowcase({ workspaceRoot: root, entryPaths: seven });
    assert.ok(!r.ok);
    assert.match(r.error, /at most 6/);
    const p = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/plain/index.html'], preset: 'party' });
    assert.ok(!p.ok);
    assert.match(p.error, /team-review, demo, client-pitch/);
  });

  it('team-review marks what changed since the last showcase of the same name', async () => {
    const first = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html', '.open-design/plain/index.html'], name: 'round' });
    assert.ok(first.ok);
    assert.strictEqual(first.designs[0].change, undefined);
    await fs.writeFile(path.join(root, '.open-design/plain/index.html'), PLAIN.replace('Plain page', 'Plainer page'));
    const second = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html', '.open-design/plain/index.html'], name: 'round' });
    assert.ok(second.ok);
    assert.deepStrictEqual(second.designs.map((d) => d.change), ['unchanged', 'changed']);
  });

  it('demo hides check details and file names; client-pitch has the agency header, concept labels, the question and no badge', async () => {
    const demo = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html'], preset: 'demo', name: 'demo' });
    assert.ok(demo.ok);
    const demoHtml = await fs.readFile(path.join(root, demo.page), 'utf8');
    assert.doesNotMatch(demoHtml, /Not checked yet|class="check"/);
    assert.doesNotMatch(demoHtml.replace(/<script[\s\S]*?<\/script>/g, ''), /\.open-design/);
    assert.match(demoHtml, /id="od-play-all"/);
    assert.match(demoHtml, /data-fullscreen/);
    await fs.writeFile(path.join(root, '.open-design/logo.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
    const pitch = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html', '.open-design/plain/index.html'], preset: 'client-pitch', name: 'pitch', agency: { name: 'Studio North', logo: '.open-design/logo.png', contact: 'hello@studio.example' }, badgeSetting: true });
    assert.ok(pitch.ok);
    const html = await fs.readFile(path.join(root, pitch.page), 'utf8');
    assert.match(html, /<b>Studio North<\/b>/);
    assert.match(html, /src="media\/logo\.png"/);
    assert.match(html, /Concept 1: Cafe/);
    assert.match(html, /Which of these should we take further\?/);
    assert.doesNotMatch(html, /Made with Feima Design/);
    assert.match(pitch.notes.join(' '), /aren't marked as a redesign/);
  });

  it('writes the cover note as text and never sends it', async () => {
    const r = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html'], preset: 'client-pitch', name: 'note', title: 'Rosa\'s Cafe' });
    assert.ok(r.ok);
    const out = await exportArtifact({ workspaceRoot: root, entryPath: r.page, format: 'email' });
    const text = formatExportResult(out);
    assert.match(text, /Cover note written: .*note-cover-note\.txt/);
    assert.match(text, /Subject: A concept for Rosa's Cafe/);
    assert.match(text, /The PDF is attached/);
    assert.match(text, /Which of these should we take further\?/);
  });

  it('renders one numbered play button per moment with an accessible name', () => {
    const html = renderShowcaseHtml({
      title: 'T',
      preset: 'team-review',
      designs: [{ entryPath: 'a/index.html', title: 'A', frame: 'designs/a/index.html', revision: 'abcdef1234', moments: [{ n: 1, id: 'm', title: 'Open <menu>', viewport: 'phone', start: 'designs/a/index.html', steps: [{ action: 'click', target: 'x' }] }], concept: false, fixes: [] }],
      builtAt: '2026-12-03T00:00:00.000Z',
      badge: true,
      concept: false,
    });
    assert.match(html, /aria-label="Play moment 1: Open &lt;menu&gt;"/);
    assert.match(html, /Version abcdef1/);
    assert.match(html, /Made with Feima Design/);
    assert.ok(!html.includes('"Open <menu>"'), 'the data block escapes <');
  });
});

describe('design showcase: in the browser', function () {
  this.timeout(120000);
  let root: string;
  let page: string;

  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-showcase-b-'));
    await setup(root);
    const r = await buildShowcase({ workspaceRoot: root, entryPaths: ['.open-design/cafe/index.html', '.open-design/plain/index.html'], name: 'live', question: 'Ship it?' });
    assert.ok(r.ok);
    page = r.page;
  });
  after(async () => {
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  it('plays a moment in its frame: the pointer clicks through to the linked page', async () => {
    const found = await findBrowser();
    assert.ok(found.ok);
    const session = await openArtifactPage({ workspaceRoot: root, relEntry: page, executablePath: found.executablePath });
    try {
      await session.page.setViewport({ width: 1280, height: 900 });
      await session.page.goto(session.url, { waitUntil: 'networkidle0' });
      const dots = await session.page.waitForFunction(() => document.querySelectorAll('.dots .dot').length, { timeout: 10000 }).then(() => true, () => false);
      assert.ok(dots, 'a numbered hotspot sits on the first target');
      await session.page.click('[data-play="1"]');
      await session.page.waitForFunction(() => /Played: Book a table/.test(document.querySelector('[data-design="0"] .status')?.textContent ?? ''), { timeout: 30000 });
      const where = await session.page.evaluate(() => (document.querySelector('[data-design="0"] iframe') as HTMLIFrameElement).contentWindow!.location.pathname);
      assert.match(where, /designs\/cafe\/book\.html$/);
      await session.page.click('[data-design="1"] [data-vp="phone"]');
      const width = await session.page.evaluate(() => (document.querySelector('[data-design="1"] iframe') as HTMLIFrameElement).style.width);
      assert.strictEqual(width, '390px');
    } finally {
      await session.close();
    }
  });

  it('exports a landscape PDF with a section per design', async () => {
    const out = await exportArtifact({ workspaceRoot: root, entryPath: page, format: 'pdf' });
    assert.ok(out.ok, out.ok ? '' : out.error);
    assert.ok('files' in out && out.files[0].path.endsWith('exports/live.pdf'));
    const pdf = await fs.readFile(path.join(root, (out as { files: Array<{ path: string }> }).files[0].path));
    assert.strictEqual(pdf.subarray(0, 4).toString(), '%PDF');
    assert.match(formatExportResult(out), /4 pages/);
  });

  it('publishes as a Claude artifact with every design inlined, and picks the channel by host', async () => {
    const r = await publishArtifact({ workspaceRoot: root, entryPath: page, claudeHost: true });
    assert.ok(r.ok, r.text);
    assert.match(r.text, /Channel: a private Claude artifact/);
    const file = /File: `([^`]+)`/.exec(r.text)![1];
    const html = await fs.readFile(file, 'utf8');
    assert.match(html, /srcdoc="/);
    assert.doesNotMatch(html, /<iframe src="designs\//);
    const local = await publishArtifact({ workspaceRoot: root, entryPath: page });
    assert.ok(local.ok, local.text);
    assert.match(local.text, /Channel for a showcase on this host: the files first/);
  });
});
