import * as assert from 'node:assert';
import type { Browser, Page } from 'puppeteer-core';
import { findBrowser } from '../../export/browserDiscovery';
import { oncePerPage, runPreflight, TASTE_CHECKS } from '../../poster/preflight';
import { TASTE_RULES } from '../../export/tasteCalibration';

// Fixtures for openspec add-rhythm-and-slop-checks: one failing and one passing page per code.
const PROSE = 'Every line of this paragraph is written to be long enough to wrap across several lines on a wide screen, so the check has real running text to measure. ';
const doc = (body: string, style = '', lang = 'en') =>
  `<!doctype html><html lang="${lang}"><head><title>T</title><style>body{margin:0;font:16px/1.5 Georgia,serif;color:#111;background:#fff} main{max-width:640px;margin:0 auto;padding:24px} ${style}</style></head><body><main>${body}</main></body></html>`;

describe('rhythm checks and taste tells (unit)', () => {
  it('keeps each page-level code from the first viewport only', () => {
    const kept = oncePerPage([
      { check: 'spacing-scale', viewport: 'desktop' },
      { check: 'spacing-scale', viewport: 'mobile' },
      { check: 'contrast', viewport: 'desktop' },
      { check: 'contrast', viewport: 'mobile' },
      { check: 'leading', viewport: 'mobile' },
    ]);
    assert.deepStrictEqual(kept.map((f) => `${f.check}@${f.viewport}`), ['spacing-scale@desktop', 'contrast@desktop', 'contrast@mobile', 'leading@mobile']);
  });

  it('lists the new tells as taste checks and in the site audit calibration', () => {
    for (const code of ['gradient-text', 'overused-font', 'monotonous-spacing']) assert.ok(TASTE_CHECKS.has(code), code);
    for (const code of ['line-length', 'accent-count', 'cream-palette']) assert.ok((TASTE_RULES as readonly string[]).includes(code), code);
  });
});

describe('rhythm checks and taste tells (real browser; skipped when none is installed)', function () {
  this.timeout(120000);
  let browser: Browser | undefined;
  let page: Page;
  before(async function () {
    const found = await findBrowser();
    if (!found.ok) return this.skip();
    const { default: puppeteer } = await import('puppeteer-core');
    browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true });
    page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
  });
  after(async () => {
    await browser?.close();
  });
  const codes = async (html: string): Promise<string[]> => {
    await page.setContent(html, { waitUntil: 'load' });
    return (await runPreflight(page, { cardSelector: '[data-od-card]', viewport: 'desktop' })).map((f) => f.check);
  };
  const fires = async (code: string, bad: string, good: string): Promise<void> => {
    assert.ok((await codes(bad)).includes(code), `${code} should fire`);
    assert.ok(!(await codes(good)).includes(code), `${code} should not fire`);
  };

  it('line-length: wide paragraphs at desktop width', async () => {
    await fires('line-length', doc(`<p style="max-width:none;width:1300px">${PROSE.repeat(4)}</p>`, 'main{max-width:none}'), doc(`<p>${PROSE.repeat(4)}</p>`));
  });

  it('leading: tight body text and loose large headings', async () => {
    await fires('leading', doc(`<p style="line-height:1.1">${PROSE.repeat(3)}</p>`), doc(`<p>${PROSE.repeat(3)}</p>`));
    await fires('leading', doc('<h1 style="font-size:56px;line-height:1.8;width:500px">A heading that wraps onto two lines</h1>'), doc('<h1 style="font-size:56px;line-height:1.1;width:500px">A heading that wraps onto two lines</h1>'));
  });

  it('spacing-scale: off-scale padding when --space-* tokens exist, and nothing without them', async () => {
    const tokens = ':root{--space-2:8px;--space-4:16px;--space-6:24px}';
    await fires('spacing-scale', doc('<div class="card" style="padding:19px">A</div><div class="card" style="padding:19px">B</div>', tokens), doc('<div style="padding:var(--space-4)">A</div>', tokens));
    assert.ok(!(await codes(doc('<div style="padding:19px">A</div>'))).includes('spacing-scale'));
  });

  it('accent-count: five accent-filled buttons on one screen', async () => {
    const btn = (n: number) => Array.from({ length: n }, (_, i) => `<button style="background:var(--accent);color:#fff;border:0;padding:12px">Go ${i}</button>`).join(' ');
    await fires('accent-count', doc(btn(5), ':root{--accent:#0a7f5a}'), doc(btn(2), ':root{--accent:#0a7f5a}'));
  });

  it('gradient-text, nested-cards and hard-offset-shadow', async () => {
    await fires('gradient-text', doc('<h1 style="background:linear-gradient(90deg,#f00,#00f);-webkit-background-clip:text;background-clip:text;color:transparent">Hi</h1>'), doc('<h1>Hi</h1>'));
    const card = 'border:1px solid #ddd;border-radius:12px;background:#fafafa;padding:24px';
    await fires('nested-cards', doc(`<div style="${card}"><div style="${card};height:80px">Inner</div></div>`), doc(`<div style="${card}"><p>Inner</p></div>`));
    const hard = '<div style="box-shadow:4px 4px 0 #000;padding:8px">x</div>';
    await fires('hard-offset-shadow', doc(hard.repeat(3)), doc('<div style="box-shadow:0 4px 12px rgba(0,0,0,.2);padding:8px">x</div>'.repeat(3)));
  });

  it('icon-tile-stack, hero-eyebrow-chip and kicker-above-heading', async () => {
    const tile = '<div><div style="width:48px;height:48px;border-radius:12px;background:#eef"><svg width="24" height="24"><circle cx="12" cy="12" r="8"/></svg></div><h3>Feature</h3><p>Text</p></div>';
    await fires('icon-tile-stack', doc(`<section>${tile.repeat(3)}</section>`), doc(`<section>${tile.repeat(2)}</section>`));
    await fires('hero-eyebrow-chip', doc('<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#eef;font-size:13px">New in 2.0</span><h1>Launch</h1>'), doc('<h1>Launch</h1><p>New in 2.0</p>'));
    const kicker = '<section><p style="font-size:12px;text-transform:uppercase;letter-spacing:.15em">Why us</p><h2 style="font-size:32px">Heading</h2></section>';
    await fires('kicker-above-heading', doc(kicker.repeat(3)), doc(kicker.repeat(2)));
  });

  it('gray-on-color and italic-serif-display', async () => {
    await fires('gray-on-color', doc('<div style="background:#1d4ed8;padding:24px"><p style="color:#888">Muted</p></div>'), doc('<div style="background:#1d4ed8;padding:24px"><p style="color:#fff">Clear</p></div>'));
    await fires('italic-serif-display', doc('<h1 style="font-style:italic;font-family:Georgia,serif">Story</h1>'), doc('<h1 style="font-family:Georgia,serif">Story</h1>'));
  });

  it('overused-font and cream-palette, unless the design system chose them', async () => {
    await fires('overused-font', doc('<p>Hi</p>', 'body{font-family:Arial,sans-serif}'), doc('<p>Hi</p>', ':root{--font-body:Arial,sans-serif} body{font-family:var(--font-body)}'));
    await fires('cream-palette', doc('<p>Hi</p>', 'body{background:#f6f1e7}'), doc('<p>Hi</p>', ':root{--bg:#f6f1e7} body{background:var(--bg)}'));
  });

  it('monotonous-spacing: five sections with the same padding', async () => {
    const sec = (pad: number) => `<section style="padding:${pad}px 0;min-height:200px">${PROSE}</section>`;
    await fires('monotonous-spacing', doc([96, 96, 96, 96, 96].map(sec).join(''), 'main{max-width:none;padding:0}'), doc([96, 64, 128, 96, 48].map(sec).join(''), 'main{max-width:none;padding:0}'));
  });

  it('em-dash-overuse and marketing-buzzword in English only', async () => {
    const dashy = `<p>${'We build tools — fast ones — for teams who ship — and ship again. '.repeat(15)}</p>`;
    await fires('em-dash-overuse', doc(dashy), doc(`<p>${PROSE.repeat(10)}</p>`));
    assert.ok(!(await codes(doc(dashy, '', 'zh'))).includes('em-dash-overuse'));
    await fires('marketing-buzzword', doc('<h1>Unlock seamless growth</h1><button>Supercharge now</button>'), doc('<h1>Invoices sent in one click</h1><button>Try it</button>'));
    assert.ok(!(await codes(doc('<h1>Unlock seamless growth</h1>', '', 'de'))).includes('marketing-buzzword'));
  });

  it('honours data-od-allow on the element or the page', async () => {
    assert.ok(!(await codes(doc('<h1 data-od-allow="italic-serif-display" style="font-style:italic;font-family:Georgia,serif">Story</h1>'))).includes('italic-serif-display'));
    assert.ok(!(await codes(doc('<p>Hi</p>', 'body{background:#f6f1e7}').replace('<html lang="en">', '<html lang="en" data-od-allow="cream-palette">'))).includes('cream-palette'));
  });
});
