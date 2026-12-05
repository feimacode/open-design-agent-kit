import * as assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import type { Browser, Page } from 'puppeteer-core';
import { findBrowser } from '../../export/browserDiscovery';
import { MORE_TELLS, RHYTHM_CHECKS, runPreflight, TASTE_CHECKS } from '../../poster/preflight';

// The rule corpora (openspec add-quality-scorecard): evals/rules/good and evals/rules/bad.
const REPO = path.resolve(__dirname, '../../../../..');
const RULES = path.join(REPO, 'evals', 'rules');
const EXAMPLES = path.join(REPO, 'packages', 'content', 'local', 'examples');
const isTasteOrRhythm = (code: string) => TASTE_CHECKS.has(code) || RHYTHM_CHECKS.has(code);

describe('rule corpora (real browser; skipped when none is installed)', function () {
  this.timeout(300000);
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
  const findings = async (html: string) => {
    await page.setContent(html, { waitUntil: 'load' });
    return runPreflight(page, { cardSelector: '[data-od-card]', viewport: 'desktop' });
  };

  it('has a bad page for every taste and rhythm rule', () => {
    const have = new Set(readdirSync(path.join(RULES, 'bad')).map((f) => f.replace(/\.html$/, '')));
    const rules = [...TASTE_CHECKS, ...RHYTHM_CHECKS];
    assert.deepStrictEqual(rules.filter((r) => !have.has(r)), []);
    assert.ok(MORE_TELLS.every((t) => have.has(t)));
  });

  it('each bad page trips its own rule and no other taste or rhythm rule', async () => {
    const problems: string[] = [];
    for (const file of readdirSync(path.join(RULES, 'bad')).filter((f) => f.endsWith('.html'))) {
      const code = file.replace(/\.html$/, '');
      const codes = new Set((await findings(readFileSync(path.join(RULES, 'bad', file), 'utf8'))).map((f) => f.check));
      if (!codes.has(code)) problems.push(`${file}: no ${code}`);
      const others = [...codes].filter((c) => c !== code && isTasteOrRhythm(c));
      if (others.length) problems.push(`${file}: also ${others.join(', ')}`);
    }
    assert.deepStrictEqual(problems, []);
  });

  it('each good page has no error and only the taste or rhythm warnings it allows', async () => {
    const list = JSON.parse(readFileSync(path.join(RULES, 'good', 'pages.json'), 'utf8')) as { pages: Array<{ example: string; allowed: Record<string, string> }> };
    assert.ok(list.pages.length >= 15);
    const problems: string[] = [];
    for (const p of list.pages) {
      const found = await findings(readFileSync(path.join(EXAMPLES, p.example, 'example.html'), 'utf8'));
      for (const f of found) {
        if (f.severity === 'error') problems.push(`${p.example}: error ${f.check}: ${f.message}`);
        else if (f.severity === 'warning' && isTasteOrRhythm(f.check) && !(f.check in p.allowed)) problems.push(`${p.example}: ${f.check}: ${f.message}`);
      }
    }
    assert.deepStrictEqual(problems, []);
  });
});
