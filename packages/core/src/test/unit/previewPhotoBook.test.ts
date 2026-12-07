// Photo book comments in the browser preview (openspec add-photo-book-steering):
// the real shell and bridge bundles in headless Chromium. A click on a photo
// offers the book verbs (not the HTML ones), Swap photo shows the set with
// unused photos first, and the saved comment keeps a book anchor that finds
// its photo again after a spread is inserted before it. Skipped without a browser.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import puppeteer, { type Browser, type Frame, type Page } from 'puppeteer-core';
import { findBrowser } from '../../export/browserDiscovery';
import { renderPhotoBookArtifact } from '../../photobook/book';
import { editPhotoBook } from '../../photobook/edit';
import { newPhotoSet, writePhotoSet, type PhotoRecord } from '../../photos/photoSet';
import { loadPreviewAssets } from '../../preview/server/assets';
import { startPreviewServer, type PreviewServer } from '../../preview/server/previewServer';
import { readArtifactComments } from '../../workspace/artifactComments';

async function until<T>(fn: () => Promise<T | undefined | false>, what: string, ms = 10000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => undefined);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 80));
  }
}

// A 1×1 grey PNG: the photos only need to load.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==', 'base64');

const plan = (tokyo: Array<Record<string, unknown>>) => ({
  format: 'photobook-square-20',
  photoSet: 'trip',
  title: 'Trip',
  opening: { layout: 'title-page', slots: { title: 'Trip', subtitle: 'April' } },
  chapters: [
    { title: 'Tokyo', spreads: tokyo },
    { title: 'Kyoto', spreads: [{ layout: 'full-bleed-pair', slots: { left: 7, right: 8 } }] },
  ],
  closing: { layout: 'closing-page', slots: { text: 'The end.' } },
});

describe('photo book comments in the browser preview (real browser)', function () {
  this.timeout(90000);
  let browser: Browser | undefined;
  let server: PreviewServer;
  let root: string;
  let page: Page;
  let entryPath: string;

  const bookFrame = (): Promise<Frame> => until(async () => page.frames().find((f) => f !== page.mainFrame() && f.url().includes(encodeURIComponent(path.posix.basename(entryPath)))), 'the book frame');

  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-book-preview-'));
    const set = newPhotoSet('trip', 'Trip');
    await fs.mkdir(path.join(root, 'Open Design/photos/trip/originals'), { recursive: true });
    for (let n = 1; n <= 16; n++) {
      const file = `originals/${String(n).padStart(3, '0')}.png`;
      await fs.writeFile(path.join(root, 'Open Design/photos/trip', file), PNG);
      set.photos.push({ n, file, mime: 'image/png', width: 4000, height: 3000, bytes: PNG.length, sha256: String(n), name: `${n}.png`, dateSource: 'none', source: { kind: 'file', ref: `${n}.png` }, flags: [], addedAt: '' } as unknown as PhotoRecord);
    }
    set.nextNumber = 17;
    await writePhotoSet(root, 'Open Design', set);
    const r = await renderPhotoBookArtifact({ workspaceRoot: root, outputDir: 'Open Design', plan: plan([{ layout: 'grid-4', slots: { p1: 1, p2: 2, p3: 3, p4: 4 } }, { layout: 'full-bleed-pair', slots: { left: 5, right: 6 } }]), noBrowser: true });
    assert.ok(r.ok, r.errors?.join('\n'));
    entryPath = r.entryPath!;
    server = await startPreviewServer({ workspaceRoot: root, outputDir: 'Open Design', assets: await loadPreviewAssets() });
    browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true, args: ['--no-sandbox'] });
    page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 860 });
    await browser.defaultBrowserContext().overridePermissions(new URL(server.shellBaseUrl).origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
    await page.goto(server.urlFor(entryPath));
  });

  after(async () => {
    await browser?.close();
    await server?.close();
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  it('offers book verbs on a photo and saves a swap with its anchor and pick', async () => {
    await until(async () => page.$eval('#od-book', (el) => !(el as HTMLElement).hidden), 'the book toolbar');
    await page.click('#od-book-next');
    await until(async () => (await page.$eval('#od-book-label', (el) => el.textContent ?? '')).startsWith('Spread 1 of'), 'spread 1');
    await page.click('[data-mode="comment"]');
    await page.evaluate(() => document.querySelector('.od-hint')?.remove());
    const frame = await bookFrame();
    await new Promise((r) => setTimeout(r, 300));
    await frame.click('[data-od-spread="1"] [data-od-slot="p2"] img');
    await until(async () => page.$('[data-od-book-verb="swap"]'), 'the book verbs');
    const verbs = await page.$$eval('[data-od-book-verb]', (els) => els.map((e) => (e as HTMLElement).dataset.odBookVerb));
    assert.deepStrictEqual(verbs, ['swap', 'layout', 'move', 'recrop', 'quieter', 'busier']);
    assert.strictEqual(await page.$('[data-od-verb]'), null, 'no HTML steering verbs on a book');
    await page.click('[data-od-book-verb="swap"]');
    await until(async () => page.$('.od-book-photo[data-pick="9"]'), 'the photo picker');
    const order = await page.$$eval('.od-book-photo', (els) => els.slice(0, 3).map((e) => Number((e as HTMLElement).dataset.pick)));
    assert.deepStrictEqual(order, [9, 10, 11], 'unused photos first');
    await page.click('.od-book-photo[data-pick="9"]');
    const saved = await until(async () => {
      const list = await readArtifactComments(root, entryPath);
      return list.length === 1 && list[0].status === 'sent' ? list[0] : undefined;
    }, 'the sent comment');
    assert.deepStrictEqual(saved.book, { spread: 1, slot: 'p2', photo: 2, chapter: 'Tokyo' });
    assert.strictEqual(saved.bookVerb, 'swap');
    assert.deepStrictEqual(saved.pick, { photo: 9 });
    const shown = await until(async () => page.$eval('.od-copy-text', (el) => (el as HTMLTextAreaElement).value), 'the copied request');
    assert.match(shown, /edit_feima_design_photo_book/);
    assert.match(shown, /"op":"swap","spread":1,"slot":"p2","photo":9/);
  });

  it('finds the photo again after a spread is inserted before it', async () => {
    const r = await editPhotoBook({
      workspaceRoot: root,
      outputDir: 'Open Design',
      entryPath,
      edits: [{ op: 'spreads', chapter: 1, spreads: [{ layout: 'full-bleed-pair', slots: { left: 10, right: 11 } }, { layout: 'grid-4', slots: { p1: 1, p2: 2, p3: 3, p4: 4 } }, { layout: 'full-bleed-pair', slots: { left: 5, right: 6 } }] }],
      noCheck: true,
    });
    assert.ok(r.ok, r.errors.join('\n'));
    const frame = await until(async () => {
      const f = await bookFrame();
      return (await f.$('[data-od-spread="4"]')) ? f : undefined;
    }, 'the re-rendered book');
    assert.ok(await frame.$('[data-od-spread="2"] img[data-od-photo="2"]'), 'photo 2 is now on spread 2');
    await page.click('#od-comments-toggle');
    await until(async () => page.$('#od-comments li[data-comment] [data-show]'), 'the comments list');
    await page.click('#od-comments li[data-comment] [data-show]');
    await until(async () => (await page.$eval('#od-book-label', (el) => el.textContent ?? '')).startsWith('Spread 2 of'), 'the book turned to spread 2');
    await until(async () => page.$('.od-pin.anchored'), 'the pin on photo 2');
  });
});
