import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { checkArtifact, type CheckArtifactResult } from '../../export/checkArtifact';
import { AXE_DISABLED, axeFindings, wcagCriterion } from '../../export/structuralChecks';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

const ENTRY = '.open-design/a11y/page.html';

async function workspace(html: string): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-a11y-'));
  await fs.mkdir(path.join(root, '.open-design', 'a11y'), { recursive: true });
  await fs.writeFile(path.join(root, ENTRY), html);
  await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'A11y' } });
  return root;
}

const page = (body: string, opts: { lang?: boolean; viewport?: string; style?: string } = {}) =>
  `<!doctype html><html${opts.lang === false ? '' : ' lang="en"'}><head><title>Shop</title><meta name="viewport" content="${opts.viewport ?? 'width=device-width, initial-scale=1'}"><style>body{margin:0;font:18px/1.5 sans-serif;color:#111;background:#fff} main{padding:24px} ${opts.style ?? ''}</style></head><body><main><h1>Shop</h1><p>Plain words on a plain page.</p>${body}</main></body></html>`;

type Ok = Extract<CheckArtifactResult, { ok: true }>;

describe('structural accessibility findings (unit)', () => {
  it('maps axe violations to one finding per rule, with WCAG, count, three selectors and severity', () => {
    const found = axeFindings([
      { id: 'label', impact: 'critical', help: 'Form elements must have labels', tags: ['wcag2a', 'wcag412'], nodes: Array.from({ length: 12 }, (_, i) => ({ target: `#f${i}`, allowed: false })) },
      { id: 'heading-order', impact: 'moderate', help: 'Heading levels should only increase by one', tags: ['best-practice'], nodes: [{ target: 'h3', allowed: false }] },
      { id: 'link-name', impact: 'serious', help: 'Links must have discernible text', tags: ['wcag2a', 'wcag244'], nodes: [{ target: 'a.icon', allowed: true }] },
    ]);
    assert.deepStrictEqual(found.map((f) => [f.check, f.severity]), [['a11y-label', 'error'], ['a11y-heading-order', 'warning']]);
    assert.match(found[0].message, /12 elements: #f0, #f1, #f2 and 9 more \(WCAG 4\.1\.2\)/);
    assert.match(found[1].message, /accessibility best practice/);
  });

  it('reads the WCAG criterion from axe tags and keeps the kit-covered rules off', () => {
    assert.strictEqual(wcagCriterion(['cat.forms', 'wcag2a', 'wcag412']), '4.1.2');
    assert.strictEqual(wcagCriterion(['best-practice']), undefined);
    assert.deepStrictEqual(Object.keys(AXE_DISABLED).sort(), ['color-contrast', 'meta-viewport', 'target-size']);
  });
});

describe('structural accessibility checks (real browser; skipped when none is installed)', function () {
  this.timeout(120000);
  let browserPath: string | undefined;
  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    else browserPath = found.executablePath;
  });
  const check = async (html: string): Promise<Ok> => {
    const root = await workspace(html);
    const result = await checkArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, maxImages: 0 });
    assert.ok(result.ok, JSON.stringify(result));
    return result as Ok;
  };
  const codes = (r: Ok) => r.findings.map((f) => f.check);

  it('reports a missing page language, unlabeled fields and a nameless icon button', async () => {
    const r = await check(page('<input id="email"><input id="name"><button><svg width="16" height="16"></svg></button>', { lang: false }));
    const lang = r.findings.find((f) => f.check === 'a11y-html-has-lang');
    assert.ok(lang, JSON.stringify(r.findings));
    assert.strictEqual(r.findings.find((f) => f.check === 'a11y-label')?.severity, 'error');
    assert.match(r.findings.find((f) => f.check === 'a11y-label')!.message, /2 elements/);
    assert.ok(codes(r).includes('a11y-button-name'));
  });

  it('reports an image without alt text as missing-alt, and not a decorative one', async () => {
    const r = await check(page('<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40">'));
    const hit = r.findings.filter((f) => f.check === 'missing-alt');
    assert.strictEqual(hit.length, 1, JSON.stringify(r.findings));
    assert.match(hit[0].message, /1 element/);
  });

  it('reports skipped heading levels as a warning and never duplicates the kit contrast check', async () => {
    const r = await check(page('<h3>Details</h3><p style="color:#999">Faint text</p>'));
    assert.strictEqual(r.findings.find((f) => f.check === 'a11y-heading-order')?.severity, 'warning');
    assert.ok(codes(r).includes('contrast'));
    assert.ok(!codes(r).includes('a11y-color-contrast'));
  });

  it('reports zoom disabled, and not for a normal viewport', async () => {
    const bad = await check(page('', { viewport: 'width=device-width, initial-scale=1, user-scalable=no' }));
    assert.strictEqual(bad.findings.find((f) => f.check === 'zoom-disabled')?.severity, 'error');
    assert.ok(!codes(bad).includes('a11y-meta-viewport'));
    const fine = await check(page(''));
    assert.ok(!codes(fine).includes('zoom-disabled'));
  });

  it('reports a fixed-height card that clips with wider text spacing', async () => {
    const r = await check(page('<div class="card"><p>Fresh bread every morning from our ovens, delivered to your door before seven.</p></div>', { style: '.card{width:260px;height:60px;overflow:hidden;border:1px solid #333} .card p{margin:0;font-size:16px;line-height:1.2}' }));
    const hit = r.findings.find((f) => f.check === 'text-spacing');
    assert.ok(hit, JSON.stringify(r.findings.map((f) => f.check)));
    assert.strictEqual(hit!.severity, 'error');
  });

  it('reports a faint input border, but not a field with a dark border or its own fill', async () => {
    const r = await check(page('<label for="a">Email</label><input id="a" style="border:1px solid #eee;background:#fff">'));
    assert.strictEqual(r.findings.find((f) => f.check === 'non-text-contrast')?.severity, 'warning');
    const fine = await check(page('<label for="a">Email</label><input id="a" style="border:1px solid #767676"><label for="b">Name</label><input id="b" style="border:0;background:#333;color:#fff">'));
    assert.ok(!codes(fine).includes('non-text-contrast'), JSON.stringify(fine.findings));
  });

  it('reports a pale focus ring as non-text contrast', async () => {
    const r = await check(page('<a href="#x" class="go">Order now</a>', { style: '.go:focus-visible{outline:2px solid #f2f2f2}' }));
    assert.ok(codes(r).includes('non-text-contrast'), JSON.stringify(r.findings));
  });

  it('honours data-od-allow for a structural rule and reports nothing on a clean page', async () => {
    const allowed = await check(page('<div data-od-allow="a11y-heading-order"><h3>Details</h3></div>'));
    assert.ok(!codes(allowed).includes('a11y-heading-order'));
    const clean = await check(page('<label for="e">Email</label><input id="e" style="border:1px solid #767676"><button>Subscribe</button>'));
    assert.deepStrictEqual(clean.findings.filter((f) => f.check.startsWith('a11y-') || ['zoom-disabled', 'text-spacing', 'non-text-contrast'].includes(f.check)), []);
  });

  it('runs no structural checks on a fixed-format poster', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-a11y-poster-'));
    await fs.mkdir(path.join(root, '.open-design', 'a11y'), { recursive: true });
    await fs.writeFile(path.join(root, ENTRY), '<!doctype html><html><head><style>body{margin:0}[data-od-card]{width:1080px;height:1080px;background:#222;color:#fff;font:64px sans-serif}</style></head><body><div data-od-card><h3>Gig night</h3></div></body></html>');
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['png'], title: 'Poster' } });
    const result = await checkArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, maxImages: 0 });
    assert.ok(result.ok);
    assert.ok(!(result as Ok).findings.some((f) => f.check.startsWith('a11y-')));
  });
});
