import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { viewFilePart } from '../../export/viewImage';
import { writeArtifactManifest } from '../../vendored/artifactCreate';
import { designFacts, emailHeader, looksLikeEmail, readDesignFacts, readOwnMockups } from '../../preview/views/facts';
import { homography, project, quadMatrix3d } from '../../preview/views/quad';
import { availableViews, cardPx, defaultView, factsForShape, isAvailableView, overlayIds, resolveViewId } from '../../preview/views/registry';
import { buildScene, mockupOptions, ownMockupProblem, SCENE_IDS } from '../../preview/views/scenes';
import type { DesignFacts } from '../../preview/views/types';

const close = (a: number, b: number, eps = 1e-6): boolean => Math.abs(a - b) < eps;

describe('design views: quad mapping', () => {
  it('maps the corners of a rect onto any four points', () => {
    const to: [number, number][] = [[10, 20], [300, 40], [280, 400], [30, 380]];
    const hm = homography(200, 100, to)!;
    assert.ok(hm);
    const from: [number, number][] = [[0, 0], [200, 0], [200, 100], [0, 100]];
    from.forEach(([x, y], i) => {
      const [px, py] = project(hm, x, y);
      assert.ok(close(px, to[i][0]) && close(py, to[i][1]), `corner ${i}: ${px},${py}`);
    });
  });

  it('gives a CSS matrix3d, and none for corners in a line', () => {
    const m = quadMatrix3d(100, 100, [[0, 0], [100, 0], [100, 100], [0, 100]]);
    assert.ok(m && m.startsWith('matrix3d('));
    const nums = m!.slice(9, -1).split(',').map(Number);
    assert.strictEqual(nums.length, 16);
    assert.ok(close(nums[0], 1) && close(nums[5], 1) && close(nums[15], 1));
    assert.strictEqual(quadMatrix3d(100, 100, [[0, 0], [50, 0], [100, 0], [0, 0]]), null);
  });
});

describe('design views: facts', () => {
  it('reads a print poster with bleed, safe area and no folds', () => {
    const f = designFacts({ manifest: { kind: 'page', metadata: { format: 'a4' } }, html: '<body></body>' });
    assert.strictEqual(f.channel, 'print');
    assert.strictEqual(f.formatId, 'a4');
    assert.strictEqual(f.print?.trimWidthMm, 210);
    assert.ok((f.print?.bleedMm ?? 0) > 0);
    assert.deepStrictEqual(f.print?.folds.atMm, []);
    assert.ok(f.card && f.card.width > 0 && f.card.height > f.card.width);
  });

  it('rounds print card sizes up, so the frame is never a fraction smaller than the design', () => {
    // A3 with 3 mm bleed is 303 × 426 mm: 1145.2 × 1610.1 px.
    const f = designFacts({ manifest: { metadata: { format: 'a3' } }, html: '<div data-od-card></div>' });
    assert.deepStrictEqual(f.card, { width: 1146, height: 1611, count: 1 });
    assert.strictEqual(cardPx(1080), 1080);
    assert.strictEqual(cardPx(1080.0000001), 1080);
  });

  it('follows the shape a fluid design is previewed at', () => {
    const a4 = designFacts({ manifest: { metadata: { format: 'a4' } }, html: '<div data-od-card data-od-fluid></div>' });
    const a5 = factsForShape(a4, { width: 148, height: 210, unit: 'mm' });
    assert.deepStrictEqual(a5.card, { width: 560, height: 794, count: 1 });
    assert.deepStrictEqual([a5.print?.trimWidthMm, a5.print?.bleedMm, a5.channel], [148, 0, 'print']);
    const square = factsForShape(a4, { width: 1080, height: 1080, unit: 'px' });
    assert.deepStrictEqual([square.card?.width, square.print], [1080, undefined]);
  });

  it('reads the folds of a tri-fold menu', () => {
    const f = designFacts({ manifest: { metadata: { format: 'menu-a4-trifold' } }, html: '' });
    assert.strictEqual(f.print?.folds.atMm.length, 2);
  });

  it('tells social posts from banners, and counts carousel cards', () => {
    const post = designFacts({ manifest: { metadata: { format: 'ig-square' } }, html: '<section data-od-card></section>' });
    assert.strictEqual(post.channel, 'social');
    assert.deepStrictEqual(post.card, { width: 1080, height: 1080, count: 1 });
    const banner = designFacts({ manifest: { metadata: { format: 'banner-mrec' } }, html: '' });
    assert.strictEqual(banner.channel, 'screen-card');
  });

  it('reads decks, device screens, emails and plain pages', () => {
    assert.deepStrictEqual(designFacts({ manifest: { kind: 'deck' }, html: '<deck-stage width="1280" height="720">' }).card, { width: 1280, height: 720, count: 1 });
    const phone = designFacts({ manifest: {}, html: '<body data-od-device="iphone">' });
    assert.strictEqual(phone.channel, 'device');
    assert.strictEqual(phone.device, 'iphone');
    const email = designFacts({
      manifest: { sourceSkillId: 'email-newsletter' },
      html: '<title>Spring &amp; sale</title><meta name="od-sender" content="Rosa\'s"><div class="preheader">Two days only</div>',
    });
    assert.strictEqual(email.channel, 'email');
    assert.deepStrictEqual(email.email, { subject: 'Spring & sale', preheader: 'Two days only', sender: "Rosa's" });
    assert.strictEqual(designFacts({ manifest: null, html: '<h1>Hi</h1>' }).channel, 'page');
  });

  it('spots a table-layout email without an email skill', () => {
    assert.ok(looksLikeEmail('<table role="presentation" style="max-width: 600px">', undefined));
    assert.ok(!looksLikeEmail('<table role="presentation">', undefined));
    assert.deepStrictEqual(emailHeader('<meta name="preheader" content="Hello">'), { preheader: 'Hello' });
  });
});

describe('design views: registry', () => {
  const poster = (): DesignFacts => designFacts({ manifest: { metadata: { format: 'a3' } }, html: '' });

  it('opens each kind in its own frame', () => {
    assert.strictEqual(defaultView(poster()), 'paper');
    assert.strictEqual(defaultView(designFacts({ manifest: { metadata: { format: 'ig-portrait' } }, html: '' })), 'feed-card');
    assert.strictEqual(defaultView(designFacts({ manifest: { kind: 'deck' }, html: '' })), 'slide');
    assert.strictEqual(defaultView(designFacts({ manifest: { sourceSkillId: 'email' }, html: '' })), 'inbox');
    assert.strictEqual(defaultView(designFacts({ manifest: {}, html: '<body data-od-device="android">' })), 'device');
    assert.strictEqual(defaultView(designFacts({ manifest: {}, html: '' })), 'plain');
  });

  it('lists plain, then frames, then mockups, and offers guides for print only', () => {
    const ids = availableViews(poster()).map((v) => v.id);
    assert.strictEqual(ids[0], 'plain');
    assert.ok(ids.indexOf('paper') < ids.indexOf('mockup:poster-wall'));
    assert.deepStrictEqual(overlayIds(poster()), ['guides']);
    assert.deepStrictEqual(overlayIds(designFacts({ manifest: { metadata: { format: 'ig-square' } }, html: '' })), []);
    assert.ok(!isAvailableView(poster(), 'inbox'));
    assert.strictEqual(resolveViewId(poster(), 'frame'), 'paper');
  });
});

describe('design views: mockup scenes', () => {
  it('offers scenes that suit the design and builds them with a transform', () => {
    const poster = designFacts({ manifest: { metadata: { format: 'a2' } }, html: '' });
    const ids = mockupOptions(poster).map((m) => m.id);
    assert.ok(ids.includes('mockup:poster-wall'));
    assert.ok(!ids.includes('mockup:laptop'));
    for (const id of ids) {
      const scene = buildScene(id, poster)!;
      assert.ok(scene, id);
      assert.ok(scene.transform.startsWith('matrix3d('));
      assert.ok(scene.background.svg?.startsWith('<svg'));
    }
    assert.strictEqual(buildScene('mockup:laptop', poster), undefined);
    assert.strictEqual(buildScene('mockup:nope', poster), undefined);
    const page = designFacts({ manifest: {}, html: '' });
    assert.ok(mockupOptions(page).some((m) => m.id === 'mockup:laptop'));
    assert.ok(SCENE_IDS.length >= 5);
  });

  it('keeps the design aspect in bundled scenes', () => {
    const f = designFacts({ manifest: { metadata: { format: 'ig-square' } }, html: '' });
    const scene = buildScene('mockup:phone', f)!;
    const [[x0, y0], [x1], , [, y3]] = scene.corners;
    assert.ok(close((x1 - x0) / (y3 - y0), 1, 0.02));
  });

  it('checks own mockup records', () => {
    assert.match(ownMockupProblem({})!, /image/);
    assert.match(ownMockupProblem({ image: 'a.jpg', width: 100, height: 100, corners: [[0, 0], [100, 0]] as never })!, /corners/);
    assert.match(ownMockupProblem({ image: 'a.jpg', width: 100, height: 100, corners: [[0, 0], [120, 0], [100, 100], [0, 100]] })!, /outside/);
    assert.strictEqual(ownMockupProblem({ image: 'a.jpg', width: 100, height: 100, corners: [[10, 10], [90, 5], [95, 90], [5, 95]] }), undefined);
  });

  it('reads own mockups beside the design and offers them as views', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-views-'));
    try {
      await fs.mkdir(path.join(root, 'poster', 'views', 'mockups'), { recursive: true });
      await fs.writeFile(path.join(root, 'poster', 'index.html'), '<body></body>');
      await fs.writeFile(path.join(root, 'poster', 'index.html.artifact.json'), JSON.stringify({ metadata: { format: 'a4' } }));
      await fs.writeFile(path.join(root, 'poster', 'views', 'mockups', 'cafe.jpg'), 'x');
      const good = { label: 'Café wall', image: 'cafe.jpg', width: 1000, height: 800, corners: [[100, 100], [400, 110], [390, 520], [110, 510]] };
      await fs.writeFile(path.join(root, 'poster', 'views', 'mockups', 'cafe.json'), JSON.stringify(good));
      await fs.writeFile(path.join(root, 'poster', 'views', 'mockups', 'bad.json'), JSON.stringify({ ...good, image: '../index.html' }));
      const own = await readOwnMockups(root, 'poster/index.html');
      assert.deepStrictEqual(own.mockups.map((m) => [m.id, m.image]), [['cafe', 'poster/views/mockups/cafe.jpg']]);
      assert.strictEqual(own.problems.length, 1);
      const facts = (await readDesignFacts(root, 'poster/index.html'))!;
      assert.ok(availableViews(facts).some((v) => v.id === 'mockup:own:cafe' && v.label === 'Mockup: Café wall'));
      const scene = buildScene('mockup:own:cafe', facts)!;
      assert.strictEqual(scene.background.image, 'poster/views/mockups/cafe.jpg');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it('names export files after the view', () => {
    assert.strictEqual(viewFilePart('paper'), 'frame-paper');
    assert.strictEqual(viewFilePart('mockup:poster-wall'), 'mockup-poster-wall');
  });
});

describe('design views: export (real browser, skipped when none is installed)', function () {
  this.timeout(90000);
  let browserPath: string | undefined;
  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    else browserPath = found.executablePath;
  });

  async function poster(): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-view-export-'));
    await fs.mkdir(path.join(root, '.open-design', 'gig'), { recursive: true });
    await fs.writeFile(path.join(root, '.open-design', 'gig', 'gig.html'), '<!doctype html><body style="margin:0;background:#e33;height:100vh"></body>');
    await writeArtifactManifest({
      workspaceRoot: root,
      entryPath: '.open-design/gig/gig.html',
      artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Gig', metadata: { format: 'a5' } },
    });
    return root;
  }

  it('exports a framed and a mockup image and records the view, never touching the design', async () => {
    const root = await poster();
    try {
      const before = await fs.readFile(path.join(root, '.open-design/gig/gig.html'), 'utf8');
      const framed = await exportArtifact({ workspaceRoot: root, entryPath: '.open-design/gig/gig.html', browserPath, settleMs: 0, view: 'frame', guides: true });
      assert.ok(framed.ok, JSON.stringify(framed));
      assert.strictEqual(framed.files[0].path, '.open-design/gig/exports/gig-frame-paper.png');
      const mockup = await exportArtifact({ workspaceRoot: root, entryPath: '.open-design/gig/gig.html', browserPath, settleMs: 0, view: 'mockup:poster-wall' });
      assert.ok(mockup.ok, JSON.stringify(mockup));
      assert.ok(mockup.files[0].width > 0);
      const manifest = JSON.parse(await fs.readFile(path.join(root, '.open-design/gig/gig.html.artifact.json'), 'utf8'));
      assert.deepStrictEqual(manifest.metadata.exports.map((e: { view?: string }) => e.view).sort(), ['mockup:poster-wall', 'paper']);
      assert.strictEqual(await fs.readFile(path.join(root, '.open-design/gig/gig.html'), 'utf8'), before);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it('refuses views a design lacks and print options with a view', async () => {
    const root = await poster();
    try {
      const none = await exportArtifact({ workspaceRoot: root, entryPath: '.open-design/gig/gig.html', browserPath, view: 'inbox' });
      assert.ok(!none.ok && none.code === 'invalid-args');
      const print = await exportArtifact({ workspaceRoot: root, entryPath: '.open-design/gig/gig.html', view: 'paper', bleed: true } as never);
      assert.ok(!print.ok && print.code === 'invalid-args');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe('design views: browser preview (real browser, skipped when none is installed)', function () {
  this.timeout(60000);
  it('opens a poster on paper, shows guides, and switches to a mockup without touching the design', async function () {
    const found = await findBrowser();
    if (!found.ok) return this.skip();
    const { default: puppeteer } = await import('puppeteer-core');
    const { loadPreviewAssets } = await import('../../preview/server/assets');
    const { startPreviewServer } = await import('../../preview/server/previewServer');
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-view-preview-'));
    const entry = '.open-design/gig/gig.html';
    await fs.mkdir(path.join(root, '.open-design/gig'), { recursive: true });
    await fs.writeFile(path.join(root, entry), '<!doctype html><body style="margin:0;background:#e33;height:100vh"><h1>Gig</h1></body>');
    await writeArtifactManifest({ workspaceRoot: root, entryPath: entry, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Gig', metadata: { format: 'a5' } } });
    const server = await startPreviewServer({ workspaceRoot: root, assets: await loadPreviewAssets() });
    const browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 900 });
      await page.goto(server.urlFor(entry));
      await page.waitForSelector('.od-view.od-view-paper iframe', { timeout: 15000 });
      const options = await page.$$eval('#od-view option', (os) => os.map((o) => (o as HTMLOptionElement).value));
      assert.ok(options.includes('paper') && options.includes('mockup:poster-wall'), options.join());
      assert.strictEqual(await page.$eval('#od-guides', (b) => (b as HTMLElement).hidden), false);
      await page.click('#od-guides');
      await page.waitForSelector('.od-view-paper .od-view-marks [data-od-guide]', { timeout: 5000 });
      await page.select('#od-view', 'mockup:poster-wall');
      await page.waitForSelector('.od-view-scene iframe', { timeout: 5000 });
      assert.strictEqual(await page.$('.od-view-paper'), null);
      // Moving the iframe into the scene reloads it, so read the design once it has settled.
      let inside = -1;
      for (let i = 0; i < 50 && inside < 0; i++) {
        const frame = page.frames().find((f) => f.url().includes('/.open-design/gig/gig.html'));
        inside = frame ? await frame.$eval('body', (b) => b.querySelectorAll('[class*="od-view"]').length).catch(() => -1) : -1;
        if (inside < 0) await new Promise((r) => setTimeout(r, 100));
      }
      assert.strictEqual(inside, 0);
      // A mockup never scrolls inside; Plain gives the page its scrolling back.
      assert.strictEqual(await page.$eval('.od-view-scene iframe', (f) => f.getAttribute('scrolling')), 'no');
      await page.select('#od-view', 'plain');
      await page.waitForFunction(() => !document.querySelector('.od-view'), { timeout: 5000 });
      assert.strictEqual(await page.$eval('#od-preview', (f) => f.getAttribute('scrolling')), null);
    } finally {
      await browser.close();
      await server.close();
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
