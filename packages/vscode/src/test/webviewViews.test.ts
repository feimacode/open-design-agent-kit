// Design views in the artifact editor's webview (openspec add-design-views), driven the
// way the extension drives it: the built dist/webview/main.js in a host page with a stub
// VS Code API, sent an `init` message with the design (bridge injected), its facts and its
// shape info. Runs in real Chromium (skipped when none is installed). Run `npm run compile` first.
/// <reference lib="dom" />
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { designFacts, findBrowser, injectPreviewBridge } from '@feimacode/open-design-agent-kit-core';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';

const DIST = path.join(__dirname, '..', '..', 'dist', 'webview');

// A fluid A4 flyer: the card takes its size from --od-w/--od-h.
const FLUID = `<!doctype html><html><head><title>Flyer</title><style>
body { margin: 0; background: #d9cdb9; }
[data-od-card] { --od-w: 210mm; --od-h: 297mm; --od-bleed: 0mm; width: calc(var(--od-w) + 2 * var(--od-bleed)); height: calc(var(--od-h) + 2 * var(--od-bleed)); background: #f7eee0; overflow: hidden; }
</style></head><body><div data-od-card data-od-fluid><h1>Garden afternoon</h1></div></body></html>`;

// A fixed A3 page imported from a PDF: 303 mm with bleed is 1145.2 px, a fraction over a whole pixel.
const FIXED = `<!doctype html><html><head><title>Seed swap</title><style>html,body{margin:0}body{width:1145.2px;min-height:1610.08px}</style></head>
<body><div data-od-card style="position:relative;width:1145.2px;height:1610.08px;overflow:hidden;background:#fff"><h1>Seed swap</h1></div></body></html>`;

const A4 = { id: 'a4', label: 'A4 (210×297 mm)', medium: 'print', width: 210, height: 297, unit: 'mm' };
const A5 = { id: 'a5', label: 'A5 (148×210 mm)', medium: 'print', width: 148, height: 210, unit: 'mm' };

let browser: Browser | undefined;

async function openWebview(init: Record<string, unknown>): Promise<Page> {
  const page = await browser!.newPage();
  await page.setViewport({ width: 1200, height: 900 });
  const main = await fs.readFile(path.join(DIST, 'main.js'), 'utf8');
  await page.setContent(
    `<!doctype html><html><body style="margin:0;height:100vh"><div id="root"></div>
    <script>window.acquireVsCodeApi = () => ({ postMessage() {}, getState() { return undefined; }, setState() {} });</script>
    <script>${main.replace(/<\/script/gi, '<\\/script')}</script></body></html>`,
  );
  await page.evaluate((m) => window.postMessage(m, '*'), { type: 'init', comments: [], ...init });
  return page;
}

async function design(page: Page): Promise<import('puppeteer-core').Frame> {
  for (let i = 0; i < 100; i++) {
    const frame = page.frames().find((f) => f !== page.mainFrame());
    const ready = frame ? await frame.$('[data-od-card]').catch(() => null) : null;
    if (frame && ready) return frame;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('the design never loaded');
}

async function settle(page: Page, selector: string): Promise<void> {
  await page.waitForSelector(selector, { timeout: 10000 });
  // Moving the iframe into a view reloads it: wait for the bridge to say ready again.
  await new Promise((r) => setTimeout(r, 400));
}

describe('webview design views', () => {
  let bridge = '';
  before(async () => {
    const found = await findBrowser();
    if (!found.ok) return;
    bridge = await fs.readFile(path.join(DIST, 'bridge.js'), 'utf8');
    browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true });
  });
  after(async () => {
    await browser?.close();
  });

  it('shows a fluid poster on paper and in mockups at its shape, without its own canvas', async (t) => {
    if (!browser) return t.skip('no browser');
    const facts = designFacts({ manifest: { metadata: { format: 'a4', fluid: true } }, html: FLUID });
    const page = await openWebview({ html: injectPreviewBridge(FLUID, bridge), facts, shape: { fluid: true, defaultFormat: 'a4', formats: [A4, A5] } });
    try {
      await settle(page, '.od-view.od-view-paper iframe');
      const options = await page.$$eval('#od-view option', (os) => os.map((o) => (o as HTMLOptionElement).value));
      assert.ok(options.includes('mockup:framed-print'), options.join());
      await page.select('#od-view', 'mockup:framed-print');
      await settle(page, '.od-view-scene iframe');
      const size = await page.$eval('.od-view-scene iframe', (f) => [(f as HTMLIFrameElement).style.width, (f as HTMLIFrameElement).style.height, f.getAttribute('scrolling')]);
      assert.deepStrictEqual(size, ['794px', '1123px', 'no']);
      const frame = await design(page);
      const style = await frame.$eval('#od-shape-override', (s) => s.textContent ?? '').catch(() => '');
      assert.ok(!style.includes('#3c3c3c'), `the dark canvas stays out of a view: ${style}`);
      // Another shape redraws the mockup at that size.
      await page.select('#od-shape-select', 'a5');
      await page.waitForFunction(() => (document.querySelector('.od-view-scene iframe') as HTMLIFrameElement | null)?.style.width === '560px', { timeout: 10000 });
      // Plain brings back the poster's own canvas, and the frame scrolls again.
      await page.select('#od-view', 'plain');
      await page.waitForFunction(() => !document.querySelector('.od-view'), { timeout: 10000 });
      assert.strictEqual(await page.$eval('#od-preview', (f) => f.getAttribute('scrolling')), null);
      await new Promise((r) => setTimeout(r, 400));
      const plain = await (await design(page)).$eval('#od-shape-override', (s) => s.textContent ?? '');
      assert.ok(plain.includes('#3c3c3c'), plain);
    } finally {
      await page.close();
    }
  });

  it('never shows scrollbars around a fixed poster a fraction of a pixel over its frame', async (t) => {
    if (!browser) return t.skip('no browser');
    const facts = designFacts({ manifest: { metadata: { format: 'a3' } }, html: FIXED });
    assert.deepStrictEqual([facts.card?.width, facts.card?.height], [1146, 1611]);
    const page = await openWebview({ html: injectPreviewBridge(FIXED, bridge), facts, shape: { fluid: false, formats: [] } });
    try {
      await settle(page, '.od-view.od-view-paper iframe');
      await page.select('#od-view', 'mockup:framed-print');
      await settle(page, '.od-view-scene iframe');
      assert.strictEqual(await page.$eval('.od-view-scene iframe', (f) => f.getAttribute('scrolling')), 'no');
      const frame = await design(page);
      const [cw, sw, ch, sh] = await frame.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientHeight, document.documentElement.scrollHeight]);
      assert.ok(sw <= cw && sh <= ch, `no overflow: ${sw}/${cw} × ${sh}/${ch}`);
    } finally {
      await page.close();
    }
  });
});
