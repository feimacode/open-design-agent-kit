import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { chartFindings } from '../../export/chartChecks';
import { checkArtifact, type CheckArtifactResult } from '../../export/checkArtifact';
import { darkModeMissing } from '../../export/schemeChecks';
import { wantsOtherScheme } from '../../generation/motionBrief';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

const ENTRY = '.open-design/check/page.html';

async function workspace(html: string, manifest: Record<string, unknown> = {}, files: Record<string, string> = {}): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-dark-'));
  await fs.mkdir(path.join(root, '.open-design', 'check'), { recursive: true });
  await fs.writeFile(path.join(root, ENTRY), html);
  for (const [name, body] of Object.entries(files)) await fs.writeFile(path.join(root, '.open-design', 'check', name), body);
  await writeArtifactManifest({
    workspaceRoot: root,
    entryPath: ENTRY,
    artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Check', ...manifest },
  });
  return root;
}

type Ok = Extract<CheckArtifactResult, { ok: true }>;
function ok(result: CheckArtifactResult): Ok {
  assert.ok(result.ok, JSON.stringify(result));
  return result as Ok;
}

const TOKENS = ':root{--bg:#ffffff;--fg:#111111;--muted:#555555;--surface:#f4f4f5}';
const DARK = (muted = '#a1a1aa') => `[data-theme="dark"]{--bg:#111113;--fg:#f4f4f5;--muted:${muted};--surface:#1c1c1f}`;
const page = (style: string, body = '') => `<!doctype html><html lang="en"><head><title>Check</title><meta name="viewport" content="width=device-width"><style>
  ${style}
  body{margin:0;font:18px/1.5 sans-serif;color:var(--fg);background:var(--bg)}
  main{padding:24px}
  .muted{color:var(--muted)}
</style></head><body><main><h1>Launch</h1><p>Plain words on a plain page.</p><p class="muted">A quieter caption under it.</p>${body}</main></body></html>`;

describe('dark mode check (real browser; skipped when none is installed)', function () {
  this.timeout(120000);
  let browserPath: string | undefined;
  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    else browserPath = found.executablePath;
  });
  const check = async (html: string, manifest: Record<string, unknown> = {}, extra: Partial<Parameters<typeof checkArtifact>[0]> = {}, files: Record<string, string> = {}) =>
    ok(await checkArtifact({ workspaceRoot: await workspace(html, manifest, files), entryPath: ENTRY, browserPath, settleMs: 0, maxImages: 0, ...extra }));
  const dark = (r: Ok) => r.findings.filter((f) => f.scheme === 'dark' || f.check.startsWith('dark-'));

  it('runs no dark pass on a light-only page', async () => {
    const r = await check(page(TOKENS));
    assert.deepStrictEqual(dark(r), []);
  });

  it('passes a correct dark block, and attaches the dark screenshot', async () => {
    const r = await check(page(TOKENS + DARK()), {}, { maxImages: 3 });
    assert.deepStrictEqual(dark(r), [], JSON.stringify(dark(r)));
    assert.ok(r.images.some((i) => /\(dark\)$/.test(i.label)), JSON.stringify(r.images.map((i) => i.label)));
  });

  it('reports muted text too dim in dark, from a media-query-only dark block', async () => {
    const r = await check(page(TOKENS + '@media (prefers-color-scheme: dark){:root{--bg:#111113;--fg:#f4f4f5;--muted:#3f3f46}}'));
    const hits = dark(r).filter((f) => f.check === 'contrast');
    assert.ok(hits.length >= 1, JSON.stringify(r.findings));
    assert.ok(hits.every((f) => f.scheme === 'dark' && /^In dark mode: /.test(f.message)));
    assert.ok(hits.some((f) => /p\.muted/.test(f.message)), JSON.stringify(hits));
    assert.ok(!r.findings.some((f) => f.check === 'contrast' && !f.scheme && /p\.muted/.test(f.message)), 'light is fine');
  });

  it('reports a hard-coded white card on a dark page', async () => {
    const r = await check(page(TOKENS + DARK() + ' .card{background:#ffffff;color:#111;height:420px;padding:24px}', '<div class="card">Pricing</div>'));
    const hits = r.findings.filter((f) => f.check === 'dark-hardcoded-surface');
    assert.ok(hits.length >= 1, JSON.stringify(r.findings));
    assert.match(hits[0].message, /div\.card "Pricing" keeps a light background/);
    assert.strictEqual(hits[0].severity, 'warning');
  });

  it('reports a black SVG logo on a dark header', async () => {
    const svg = '<svg class="logo" width="48" height="48" viewBox="0 0 48 48" aria-label="Acme"><rect width="48" height="48" fill="#000000"/></svg>';
    const r = await check(page(TOKENS + DARK() + ' header{background:var(--bg);padding:12px}', `<header>${svg}</header>`));
    const hits = r.findings.filter((f) => f.check === 'dark-invisible-asset');
    assert.strictEqual(hits.length >= 1, true, JSON.stringify(r.findings));
    assert.match(hits[0].message, /svg\.logo "Acme" is mostly rgb\(0, 0, 0\)/);
  });

  it('keeps an SVG drawn with currentColor', async () => {
    const svg = '<svg class="logo" width="48" height="48" viewBox="0 0 48 48" aria-label="Acme"><rect width="48" height="48" fill="currentColor"/></svg>';
    const r = await check(page(TOKENS + DARK(), `<header>${svg}</header>`));
    assert.deepStrictEqual(r.findings.filter((f) => f.check === 'dark-invisible-asset'), []);
  });

  it('checks a dark-first page in light when it declares a light block', async () => {
    const tokens = ':root{--bg:#0b0b0c;--fg:#f4f4f5;--muted:#a1a1aa;--surface:#18181b} [data-theme="light"]{--bg:#ffffff;--fg:#111111;--muted:#d4d4d8;--surface:#f4f4f5}';
    const r = await check(page(tokens));
    const hits = r.findings.filter((f) => f.scheme === 'light' && f.check === 'contrast');
    assert.ok(hits.length >= 1, JSON.stringify(r.findings));
    assert.match(hits[0].message, /^In light mode: /);
    assert.ok(!r.findings.some((f) => f.check.startsWith('dark-')));
  });

  it('notes dark-mode-missing when the brief asked for a dark mode the page lacks', async () => {
    const r = await check(page(TOKENS), { metadata: { brief: { text: 'A settings page with a dark mode toggle' } } });
    const hits = r.findings.filter((f) => f.check === 'dark-mode-missing');
    assert.strictEqual(hits.length, 1);
    assert.strictEqual(hits[0].severity, 'info');
    const fine = await check(page(TOKENS + DARK()), { metadata: { brief: { text: 'A settings page with a dark mode toggle' } } });
    assert.deepStrictEqual(fine.findings.filter((f) => f.check === 'dark-mode-missing'), []);
  });
});

describe('dark mode check (no browser)', () => {
  it('dark-mode-missing only when asked, on a light page with no dark scheme', () => {
    const wants = (b: string) => wantsOtherScheme(b, undefined, 'dark');
    const none = { rendered: 'light' as const, declared: { dark: false, light: false } };
    assert.ok(darkModeMissing('Add a dark mode', none, wants));
    assert.strictEqual(darkModeMissing('A landing page for a bakery', none, wants), undefined);
    assert.strictEqual(darkModeMissing('Add a dark mode', { ...none, declared: { dark: true, light: false } }, wants), undefined);
    assert.strictEqual(darkModeMissing('Add a dark mode', { ...none, rendered: 'dark' }, wants), undefined);
    assert.strictEqual(darkModeMissing(undefined, none, wants), undefined);
  });

  it('checks chart series against the dark background when the page declares a dark block', () => {
    const chart = '<figure data-od-chart="bar" data-od-y="a,b" data-od-format="number" data-od-title="Sales"></figure>';
    const html = (dark: string) => `<html><head><style>:root{--bg:#ffffff;--fg:#111;--accent:#93c5fd;--chart-1:#93c5fd;--chart-2:#111827;} ${dark}</style></head><body>${chart}</body></html>`;
    const hits = chartFindings(html('[data-theme="dark"]{--bg:#0b0b0c;--fg:#f4f4f5;}')).filter((f) => f.scheme === 'dark');
    assert.strictEqual(hits.length, 1, JSON.stringify(hits));
    assert.match(hits[0].message, /^In dark mode: in "Sales", .*#111827/);
    assert.deepStrictEqual(chartFindings(html('[data-theme="dark"]{--bg:#0b0b0c;--fg:#f4f4f5;--chart-2:#a5b4fc;}')).filter((f) => f.scheme === 'dark'), []);
    assert.deepStrictEqual(chartFindings(html('')).filter((f) => f.scheme === 'dark'), []);
  });
});
