// The browser preview's library views in a real browser (openspec
// add-library-preview-views): the library header grouped by product, the
// plain-folder note, and the History tab with a side-by-side compare.
// Skipped when no browser is installed.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { findBrowser } from '../../export/browserDiscovery';
import { ensureLibrary, newUlid, saveVersion } from '../../library';
import { loadPreviewAssets } from '../../preview/server/assets';
import { startPreviewServer, type PreviewServer } from '../../preview/server/previewServer';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

async function until<T>(fn: () => Promise<T | undefined | false>, what: string, ms = 8000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => undefined);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 80));
  }
}

async function design(root: string, entryPath: string, html: string): Promise<string> {
  await fs.mkdir(path.dirname(path.join(root, entryPath)), { recursive: true });
  await fs.writeFile(path.join(root, entryPath), html);
  const id = newUlid();
  await writeArtifactManifest({ workspaceRoot: root, entryPath, artifactManifest: { id, kind: 'html', renderer: 'html', exports: ['html'], title: path.basename(entryPath, '.html') } });
  return id;
}

describe('browser preview library views (real browser)', function () {
  this.timeout(60000);
  let browser: Browser | undefined;
  let page: Page;
  const servers: PreviewServer[] = [];
  let executablePath: string;

  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    executablePath = found.executablePath;
    browser = await puppeteer.launch({ executablePath, headless: true });
    page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
  });
  after(async () => {
    await browser?.close();
    for (const s of servers) await s.close();
  });

  it('shows "Not in a library" with a Set up action for a plain folder', async () => {
    const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'od-lib-plain-')));
    await design(root, '.open-design/poster/poster.html', '<h1>Poster</h1>');
    const server = await startPreviewServer({ workspaceRoot: root, assets: await loadPreviewAssets(), configDir: await fs.mkdtemp(path.join(os.tmpdir(), 'od-lib-cfg-')) });
    servers.push(server);
    await page.goto(server.urlFor());
    const text = await until(async () => page.$eval('.od-library-head', (el) => el.textContent ?? ''), 'the library note');
    assert.match(text, /Not in a library/);
    assert.ok(await page.$('[data-setup-library]'));
  });

  it('groups a library by product and compares an earlier version in History', async () => {
    const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'od-lib-shell-')));
    const designsDir = path.join(root, '.open-design');
    await fs.mkdir(designsDir, { recursive: true });
    const { library } = await ensureLibrary({ root: designsDir, name: 'App designs', layout: 'hidden' });
    const entry = '.open-design/bloom-app/onboarding/welcome/welcome.html';
    const id = await design(root, entry, '<h1>First welcome</h1>');
    await design(root, '.open-design/atlas/home/start/start.html', '<h1>Atlas</h1>');
    const entryAbs = path.join(root, entry);
    await saveVersion({ library, designId: id, entryAbs, step: 'register', note: 'sent to client' });
    await fs.writeFile(entryAbs, '<h1>Second welcome</h1>');
    await saveVersion({ library, designId: id, entryAbs, step: 'register' });

    const server = await startPreviewServer({ workspaceRoot: root, assets: await loadPreviewAssets(), configDir: await fs.mkdtemp(path.join(os.tmpdir(), 'od-lib-cfg-')) });
    servers.push(server);
    await page.goto(server.urlFor());
    const head = await until(async () => page.$eval('.od-library-head', (el) => el.textContent ?? ''), 'the library header');
    assert.match(head, /App designs/);
    const products = await until(async () => {
      const list = await page.$$eval('.od-product-head', (els) => els.map((e) => e.textContent));
      return list.length ? list : undefined;
    }, 'product headings');
    assert.deepStrictEqual([...products].sort(), ['Atlas', 'Bloom app']);
    assert.ok(await page.$eval('.od-cards', (el) => (el.textContent ?? '').includes('2 versions')) || (await page.content()).includes('2 versions'));

    await page.goto(server.urlFor(entry));
    await until(async () => page.$eval('#od-history-toggle', (el) => !(el as HTMLElement).hidden), 'the History button');
    await page.click('#od-history-toggle');
    const note = await until(async () => page.$eval('#od-history', (el) => el.textContent ?? ''), 'the History panel');
    assert.match(note, /Version 2/);
    assert.match(note, /sent to client/);
    await page.click('[data-compare]');
    const versionFrame = await until(async () => page.frames().find((f) => f.url().includes('.feima/cache/preview/')), 'the version frame');
    await until(async () => (await versionFrame.$eval('h1', (el) => el.textContent)) === 'First welcome', 'the earlier version');
    assert.strictEqual(await fs.readFile(entryAbs, 'utf8'), '<h1>Second welcome</h1>');
  });
});
