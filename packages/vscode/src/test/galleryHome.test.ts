// The Gallery panel (openspec add-vscode-home-gallery), driven the way the
// extension drives it: the built dist/webview/home.js in a host page with a stub
// VS Code API whose messages go to galleryHomeCall, the shared MCP App page inside.
// The browser part runs in real Chromium (skipped when none is installed). Run
// `npm run compile` first.
/// <reference lib="dom" />
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ContentIndex, findBrowser, HOME_STARTERS, PREVIEW_STATE_TOOL, renderPreviewAppPage } from '@feimacode/open-design-agent-kit-core';
import puppeteer, { type Browser, type Frame, type Page } from 'puppeteer-core';
import { galleryHomeCall, galleryHomeResult, type GalleryHomeDeps } from '../workspace/galleryHome';

const DIST = path.join(__dirname, '..', '..', 'dist', 'webview');
const ASSETS = path.join(__dirname, '..', '..', 'assets', 'open-design');

async function deps(): Promise<GalleryHomeDeps> {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'od-vscode-gallery-'));
  return { contentIndex: new ContentIndex(ASSETS), workspaceRoot, outputDir: '.open-design', configDir: path.join(workspaceRoot, '.config'), bridgeJs: async () => '' };
}

describe('gallery panel data', () => {
  it('opens on the home page with the starters and the typical examples', async () => {
    const result = await galleryHomeResult(await deps());
    const home = result.structuredContent as { view: string; entry: string; starters: unknown[]; featured?: Array<{ id: string }> };
    assert.strictEqual(home.view, 'home');
    assert.strictEqual(home.entry, 'global');
    assert.strictEqual(home.starters.length, HOME_STARTERS.length);
    assert.ok((home.featured?.length ?? 0) > 0, 'featured examples');
  });

  it('answers the pickers and refuses tools it does not have', async () => {
    const d = await deps();
    const examples = await galleryHomeCall(d, PREVIEW_STATE_TOOL, { view: 'examples' });
    assert.ok(!examples.isError, examples.content[0]?.text);
    const state = examples.structuredContent as { examples: Array<{ id: string }>; total: number };
    assert.ok(state.examples.length > 0 && state.total >= state.examples.length);
    const preview = await galleryHomeCall(d, PREVIEW_STATE_TOOL, { exampleId: state.examples[0].id });
    assert.ok(!preview.isError, preview.content[0]?.text);
    const systems = await galleryHomeCall(d, PREVIEW_STATE_TOOL, { view: 'design-systems' });
    assert.ok(((systems.structuredContent as { systems: unknown[] }).systems.length ?? 0) > 0);
    const recent = await galleryHomeCall(d, PREVIEW_STATE_TOOL, { homeRecent: true });
    assert.deepStrictEqual((recent.structuredContent as { recent: unknown[] }).recent, []);
    assert.ok((await galleryHomeCall(d, 'apply_feima_design_board_edits', {})).isError);
  });
});

describe('gallery panel in a webview', () => {
  let browser: Browser | undefined;
  let page: Page;
  const messages: Array<{ text: string; newChat?: boolean }> = [];
  const links: string[] = [];

  before(async () => {
    const found = await findBrowser();
    if (!found.ok) return;
    browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
    page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 900 });
    const d = await deps();
    const appHtml = renderPreviewAppPage(await fs.readFile(path.join(DIST, 'mcp-app.js'), 'utf8'));
    const reply = (m: unknown): Promise<void> => page.evaluate((msg) => window.postMessage(msg, '*'), m as Record<string, unknown>);
    await page.exposeFunction('toExtension', async (json: string) => {
      const m = JSON.parse(json) as { type: string; id?: number; name?: string; arguments?: Record<string, unknown>; text?: string; newChat?: boolean; url?: string };
      if (m.type === 'ready') await reply({ type: 'start', html: appHtml, result: await galleryHomeResult(d) });
      else if (m.type === 'call') await reply({ type: 'call-result', id: m.id, result: await galleryHomeCall(d, m.name!, m.arguments ?? {}) });
      else if (m.type === 'message') messages.push({ text: m.text!, newChat: m.newChat });
      else if (m.type === 'open-link') links.push(m.url!);
    });
    const host = await fs.readFile(path.join(DIST, 'home.js'), 'utf8');
    await page.setContent(
      `<!doctype html><html><body class="vscode-light">
      <script>window.acquireVsCodeApi = () => ({ postMessage(m) { window.toExtension(JSON.stringify(m)); } });</script>
      <script>${host.replace(/<\/script/gi, '<\\/script')}</script></body></html>`,
    );
  });
  after(async () => {
    await browser?.close();
  });

  const app = (): Frame | undefined => page.frames().find((f) => f !== page.mainFrame());
  async function until<T>(get: () => Promise<T | undefined | null | false>, what: string): Promise<T> {
    for (let i = 0; i < 200; i++) {
      const value = await get().catch(() => undefined);
      if (value) return value;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`timed out waiting for ${what}`);
  }

  it('shows the home page, and a starter opens a draft in a new chat', async (t) => {
    if (!browser) return t.skip('no browser');
    await until(() => app()!.$('[data-starter]'), 'the home page');
    if (process.env.GALLERY_SHOTS) {
      await new Promise((r) => setTimeout(r, 2500));
      await page.screenshot({ path: path.join(process.env.GALLERY_SHOTS, 'home.png') });
    }
    const heading = await app()!.$eval('h1', (h) => h.textContent);
    assert.match(heading ?? '', /What will you design today\?/);
    await app()!.click('[data-starter="poster"]');
    const sent = await until(async () => messages[0], 'a chat message');
    assert.strictEqual(sent.text, HOME_STARTERS.find((s) => s.id === 'poster')!.prompt);
    assert.strictEqual(sent.newChat, true);
  });

  it('browses the remixable examples with previews, and Remix this goes to the chat', async (t) => {
    if (!browser) return t.skip('no browser');
    await app()!.click('button[data-browse="examples"]');
    await until(() => app()!.$('#od-cards .od-card [data-remix]'), 'the examples');
    await until(() => app()!.$('#od-cards .od-card-frame iframe'), 'a card preview');
    // Full size in its tab already: no Fullscreen button.
    assert.ok(await app()!.$eval('#od-fullscreen', (b) => (b as HTMLButtonElement).hidden));
    if (process.env.GALLERY_SHOTS) await page.screenshot({ path: path.join(process.env.GALLERY_SHOTS, 'examples.png') });
    const before = messages.length;
    await app()!.click('#od-cards .od-card [data-remix]');
    const sent = await until(async () => messages[before], 'the remix message');
    assert.match(sent.text, /remix/i);
  });
});
