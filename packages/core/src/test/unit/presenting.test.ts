import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { deckSlidesFromHtml, presentingReport, readRehearsal } from '../../preview/present/report';
import { saveDeckRehearsal } from '../../preview/present/rehearsal';
import { parsePresentRoomEvent } from '../../preview/present/remoteClient';
import { estimateSlideSeconds, formatClock, longSlides, slideSeconds, validRehearsal } from '../../preview/present/timing';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

const DECK = `<!doctype html><html><head><title>Q3</title><style>body{margin:0}.slide{width:1280px;height:720px;display:grid;place-items:center;font:60px sans-serif}</style></head><body>
<section class="slide" style="background:#c33">One<aside class="notes">Welcome everyone, thanks for coming.</aside></section>
<section class="slide" style="background:#3c3">Two words here</section>
<section class="slide" style="background:#33c">Three</section>
</body></html>`;

describe('presenting: timing', () => {
  it('estimates 40 s plus 0.4 s a word, clamped to 20–240 s', () => {
    assert.strictEqual(estimateSlideSeconds(0, 0), 40);
    assert.strictEqual(estimateSlideSeconds(50, 50), 80);
    assert.strictEqual(estimateSlideSeconds(2000, 0), 240);
  });

  it('prefers rehearsed times and formats clocks', () => {
    const { seconds, rehearsed } = slideSeconds([{ words: 0, notes: '' }, { words: 0, notes: '' }], { seconds: [100, 0], at: '' });
    assert.deepStrictEqual(seconds, [100, 40]);
    assert.deepStrictEqual(rehearsed, [true, false]);
    assert.strictEqual(formatClock(65), '1:05');
    assert.strictEqual(formatClock(3725), '1:02:05');
  });

  it('finds slides that ran long', () => {
    // 4 minutes on slide 6 of a 10-minute deck.
    assert.deepStrictEqual(longSlides([40, 40, 40, 40, 40, 240, 40, 40, 40, 40]), [6]);
    assert.deepStrictEqual(longSlides([60, 60, 60]), []);
  });

  it('checks rehearsal records', () => {
    assert.strictEqual(validRehearsal({ seconds: [] }), undefined);
    assert.strictEqual(validRehearsal({ seconds: [0, 0] }), undefined);
    assert.strictEqual(validRehearsal({ seconds: [10, 20] }, 3), undefined);
    assert.deepStrictEqual(validRehearsal({ seconds: [10, -4, 'x'] })?.seconds, [10, 0, 0]);
  });
});

describe('presenting: report', () => {
  it('reads slides, words and notes the way export does', () => {
    const slides = deckSlidesFromHtml(DECK);
    assert.strictEqual(slides.length, 3);
    assert.strictEqual(slides[0].notes, 'Welcome everyone, thanks for coming.');
    assert.strictEqual(slides[0].words, 1);
    assert.strictEqual(slides[1].words, 3);
  });

  it('reports notes coverage, the estimate and long slides', () => {
    const plain = presentingReport(DECK, {})!;
    assert.deepStrictEqual(plain.withNotes, [1]);
    assert.match(plain.note, /No notes on slides 2, 3/);
    assert.match(plain.note, /Estimated talk/);
    const rehearsed = presentingReport(DECK, { rehearsal: { seconds: [30, 300, 30], at: '2026-12-08T10:00:00Z' } })!;
    assert.deepStrictEqual(rehearsed.rehearsal?.longSlides, [2]);
    assert.match(rehearsed.note, /Running long: slide 2 \(5:00\)/);
    assert.match(presentingReport(DECK, { rehearsal: { seconds: [30, 30], at: '' } })!.note, /different number of slides/);
    assert.strictEqual(presentingReport('<p>no slides</p>', {}), undefined);
    assert.strictEqual(readRehearsal({ rehearsal: { seconds: ['x'] } }), undefined);
  });

  it('saves a rehearsal into the manifest', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-present-'));
    try {
      const entry = '.open-design/q3/q3.html';
      await fs.mkdir(path.join(root, '.open-design/q3'), { recursive: true });
      await fs.writeFile(path.join(root, entry), DECK);
      await writeArtifactManifest({ workspaceRoot: root, entryPath: entry, artifactManifest: { kind: 'deck', renderer: 'deck-html', exports: ['html'], title: 'Q3' } });
      assert.strictEqual((await saveDeckRehearsal({ workspaceRoot: root, entryPath: entry, seconds: [10, 20] })).ok, false);
      const saved = await saveDeckRehearsal({ workspaceRoot: root, entryPath: entry, seconds: [10, 20, 30] });
      assert.ok(saved.ok, saved.message);
      const manifest = JSON.parse(await fs.readFile(path.join(root, `${entry}.artifact.json`), 'utf8'));
      assert.deepStrictEqual(manifest.metadata.rehearsal.seconds, [10, 20, 30]);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it('lets only navigation and known reactions through from a room', () => {
    assert.deepStrictEqual(parsePresentRoomEvent('command', { action: 'next' }), { kind: 'command', command: { action: 'next' } });
    assert.strictEqual(parsePresentRoomEvent('command', { action: 'end' }), undefined);
    assert.deepStrictEqual(parsePresentRoomEvent('reaction', { emoji: '👏' }), { kind: 'reaction', emoji: '👏' });
    assert.strictEqual(parsePresentRoomEvent('reaction', { emoji: '<b>' }), undefined);
  });
});

describe('presenting: browser preview (real browser, skipped when none is installed)', function () {
  this.timeout(60000);
  it('presents a plain deck one slide at a time, keeps notes off the slide, and drives the phone remote room', async function () {
    const found = await findBrowser();
    if (!found.ok) return this.skip();
    const { default: puppeteer } = await import('puppeteer-core');
    const { loadPreviewAssets } = await import('../../preview/server/assets');
    const { startPreviewServer } = await import('../../preview/server/previewServer');
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-present-preview-'));
    const entry = '.open-design/q3/q3.html';
    await fs.mkdir(path.join(root, '.open-design/q3'), { recursive: true });
    await fs.writeFile(path.join(root, entry), DECK);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: entry, artifactManifest: { kind: 'deck', renderer: 'deck-html', exports: ['html'], title: 'Q3' } });
    // A stand-in for the Feima Design server's present rooms.
    const calls: { method: string; url: string; body?: unknown }[] = [];
    let sendEvent: ((chunk: string) => void) | undefined;
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', url: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (String(url).endsWith('/present') && init?.method === 'POST') return new Response(JSON.stringify({ id: 'odp_1', token: 'ppo_secret', remoteUrl: 'https://u.example/p/ppr_1/', followUrl: 'https://u.example/p/ppf_1/' }), { status: 200 });
      if (String(url).endsWith('/events')) {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            sendEvent = (chunk) => controller.enqueue(new TextEncoder().encode(chunk));
          },
        });
        return new Response(stream, { status: 200 });
      }
      return new Response('{"ok":true}', { status: 200 });
    }) as typeof fetch;
    const server = await startPreviewServer({ workspaceRoot: root, assets: await loadPreviewAssets(), roomServer: 'https://rooms.example', fetchImpl });
    const browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(server.urlFor(entry));
      await page.waitForSelector('#od-present:not([hidden])', { timeout: 15000 });
      const frame = async () => page.frames().find((f) => f.url().includes('/.open-design/q3/q3.html'))!;
      await (await frame()).waitForSelector('body');
      await page.evaluate(() => (window as unknown as { open: () => null }).open = () => null);
      await page.click('#od-present');
      const shown = async (): Promise<string[]> =>
        (await frame()).$$eval('section.slide', (els) => els.filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').map((e) => (e.firstChild?.textContent ?? '').trim()));
      const until = async (want: string[]): Promise<void> => {
        for (let i = 0; i < 60; i++) {
          if (JSON.stringify(await shown().catch(() => [])) === JSON.stringify(want)) return;
          await new Promise((r) => setTimeout(r, 100));
        }
        assert.deepStrictEqual(await shown(), want);
      };
      await until(['One']);
      // Notes never show on the audience's slide.
      assert.strictEqual(await (await frame()).$eval('aside.notes', (n) => getComputedStyle(n).display), 'none');
      // The window was blocked, so the notes drawer opened in place.
      await page.waitForSelector('.od-present-drawer-panel', { timeout: 5000 });
      assert.match(await page.$eval('.od-present-drawer-panel', (d) => d.textContent ?? ''), /Welcome everyone/);
      await page.keyboard.press('ArrowRight');
      await until(['Two words here']);
      // Keys pressed inside the slide come back to the preview too.
      await (await frame()).focus('body');
      await page.keyboard.press('ArrowRight');
      await until(['Three']);
      // The phone remote: a room on the server, commands from it move the slides.
      await page.evaluate(() => (document.querySelector('.od-present-hud [data-a=remote]') as HTMLButtonElement).click());
      await page.waitForSelector('.od-present-qr svg', { timeout: 5000 });
      assert.ok(calls.some((c) => c.url === 'https://rooms.example/present' && c.method === 'POST'));
      await page.click('.od-present-qr');
      for (let i = 0; i < 50 && !sendEvent; i++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 300));
      sendEvent!('event: command\ndata: {"action":"prev"}\n\n');
      await until(['Two words here']);
      const states = calls.filter((c) => c.url.endsWith('/state'));
      assert.ok(states.length > 0 && (states.at(-1)!.body as { notes?: string }).notes === '');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.documentElement.classList.contains('od-present-host'), { timeout: 5000 });
      assert.ok(calls.some((c) => c.method === 'DELETE' && c.url === 'https://rooms.example/present/odp_1'));
      assert.deepStrictEqual(await shown(), ['One', 'Two words here', 'Three']);
    } finally {
      await browser.close();
      await server.close();
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
