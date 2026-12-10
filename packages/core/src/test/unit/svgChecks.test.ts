import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { checkArtifact } from '../../export/checkArtifact';
import { findBrowser } from '../../export/browserDiscovery';
import { axisSegments, iconSetFindings, logoFileFindings, svgColours, svgFileFindings, svgRoleOf } from '../../export/svgChecks';
import { markShapeFinding, opticalSizeFindings, reversedContrastFinding, smallDetailFinding, smallSizeFor, type SvgRaster } from '../../export/svgRenderChecks';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

const codes = (fs: Array<{ check: string }>) => fs.map((f) => f.check).sort();

const CLEAN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><title>Acme</title><circle cx="32" cy="32" r="24" fill="#0f766e"/></svg>';
const icon = (d: string, width = 2, cap = 'round') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"><path d="${d}"/></svg>`;

describe('SVG checks: files', () => {
  it('passes a clean logo', () => {
    assert.deepStrictEqual(svgFileFindings(CLEAN), []);
  });

  it('reports scripts, outside stylesheets and handlers as svg-unsafe', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>x</title><script>alert(1)</script><style>@import url(https://fonts.example/a.css);</style><rect width="10" height="10" onclick="x()"/></svg>';
    const f = svgFileFindings(svg, { file: 'bad.svg' });
    const unsafe = f.find((x) => x.check === 'svg-unsafe');
    assert.ok(unsafe, JSON.stringify(f));
    assert.match(unsafe.message, /^bad\.svg: /);
    assert.strictEqual(unsafe.severity, 'error');
  });

  it('reports a missing viewBox and title, embedded pictures and long coordinates', () => {
    const coords = Array.from({ length: 25 }, (_, i) => `L${i}.12345 ${i}.54321`).join(' ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><image href="data:image/png;base64,AAAA" width="10" height="10"/><path d="M0 0 ${coords}"/></svg>`;
    assert.deepStrictEqual(codes(svgFileFindings(svg)), ['svg-no-title', 'svg-no-viewbox', 'svg-precision', 'svg-raster-embedded']);
  });

  it('reports heavy web files and live text for Canva and print', () => {
    const heavy = CLEAN.replace('</svg>', `<desc>${'x'.repeat(210 * 1024)}</desc></svg>`);
    assert.ok(svgFileFindings(heavy, { profile: 'web' }).some((f) => f.check === 'svg-size'));
    assert.ok(!svgFileFindings(heavy, { profile: 'office' }).some((f) => f.check === 'svg-size'));
    const text = CLEAN.replace('</svg>', '<text x="4" y="40">Acme</text></svg>');
    assert.ok(svgFileFindings(text, { profile: 'canva' }).some((f) => f.check === 'svg-profile-text'));
    assert.ok(!svgFileFindings(text, { profile: 'web' }).some((f) => f.check === 'svg-profile-text'));
  });
});

describe('SVG checks: logos and icons', () => {
  it('reads the role from metadata, defaulting to drawing', () => {
    assert.strictEqual(svgRoleOf({ svg: { role: 'favicon' } }), 'favicon');
    assert.strictEqual(svgRoleOf({ svg: { role: 'poster' } }), 'drawing');
    assert.strictEqual(svgRoleOf(undefined), 'drawing');
  });

  it('reports a one-colour version with two colours', () => {
    const two = CLEAN.replace('</svg>', '<rect width="4" height="4" fill="#f00"/></svg>');
    assert.deepStrictEqual(svgColours(two).sort(), ['#0f766e', '#ff0000']);
    assert.deepStrictEqual(codes(logoFileFindings(two, 'logo-one-colour')), ['logo-one-colour']);
    assert.deepStrictEqual(logoFileFindings(CLEAN, 'logo-one-colour'), []);
    assert.deepStrictEqual(logoFileFindings(two, 'logo'), []);
  });

  it('reports the one bold icon and off-grid coordinates', () => {
    const set = [
      { file: 'a.svg', svg: icon('M4 4L20 20', 1.5) },
      { file: 'b.svg', svg: icon('M4 12L20 12', 1.5) },
      { file: 'c.svg', svg: icon('M12 4L12 20', 1.5) },
      { file: 'bold.svg', svg: icon('M4 20L20 4', 2) },
      { file: 'grid.svg', svg: icon('M4.3 4.2H19.7V19.8H4.3V4.2', 1.5) },
    ];
    const f = iconSetFindings(set);
    assert.deepStrictEqual(
      f.map((x) => `${x.check} ${x.message.split(':')[0]}`),
      ['icon-stroke-mismatch bold.svg', 'icon-off-grid grid.svg'],
    );
  });

  it('judges marks square within 10%', () => {
    assert.strictEqual(markShapeFinding(CLEAN, 'mark', 'm.svg'), undefined);
    assert.strictEqual(markShapeFinding(CLEAN.replace('viewBox="0 0 64 64" width="64" height="64"', 'viewBox="0 0 120 64"'), 'mark', 'm.svg')?.check, 'logo-mark-shape');
    assert.strictEqual(markShapeFinding(CLEAN.replace('viewBox="0 0 64 64" width="64" height="64"', 'viewBox="0 0 120 64"'), 'logo', 'm.svg'), undefined);
  });

  it('flags heavy icons in sets of four or more, and ink in the padding', () => {
    assert.deepStrictEqual(opticalSizeFindings([{ file: 'a', ink: 100 }, { file: 'b', ink: 300 }]), []);
    const f = opticalSizeFindings(['a', 'b', 'c', 'd', 'light'].map((file) => ({ file, ink: file === 'light' ? 30 : 100 })).concat({ file: 'big', ink: 160 }));
    assert.deepStrictEqual(f.map((x) => x.message.split(':')[0]), ['big']);
    const edge = opticalSizeFindings([{ file: 'edge', ink: 100, bounds: [0, 10, 50, 50] }, { file: 'ok', ink: 100, bounds: [3, 3, 61, 61] }], 64);
    assert.deepStrictEqual(edge.map((x) => x.message.split(':')[0]), ['edge']);
  });

  it('counts only horizontal and vertical edges for the grid', () => {
    assert.deepStrictEqual(axisSegments('M4 4h16v8.5l-3 3L4 15.5z'), [4, 20, 15.5, 4]);
    assert.deepStrictEqual(axisSegments('M10.268 21a2 2 0 0 0 3.464 0'), []);
  });

  it('measures the reversed logo against its ground', () => {
    const r = (colours: SvgRaster['colours'], groundShare = 0.2): SvgRaster => ({ width: 1, height: 1, ink: 1, thinInk: 0, thinGaps: 0, colours, groundShare });
    assert.strictEqual(reversedContrastFinding(r([{ hex: '#ffffff', share: 1 }]), '#18181b', 'r.svg'), undefined);
    const grey = reversedContrastFinding(r([{ hex: '#666666', share: 1 }]), '#18181b', 'r.svg');
    assert.strictEqual(grey?.check, 'logo-reversed-contrast');
    assert.match(grey!.message, /\d\.\d:1/);
    // Paints its own dark ground: the mark is measured against that.
    assert.strictEqual(reversedContrastFinding(r([{ hex: '#111111', share: 0.95 }, { hex: '#ffffff', share: 0.05 }], 0.95), '#ffffff', 'r.svg'), undefined);
  });

  it('sizes roles and words small-detail fixes', () => {
    assert.strictEqual(smallSizeFor('favicon'), 16);
    assert.strictEqual(smallSizeFor('logo'), 32);
    assert.strictEqual(smallSizeFor('drawing'), undefined);
    const r: SvgRaster = { width: 1, height: 1, ink: 100, thinInk: 60, thinGaps: 0, colours: [], groundShare: 0 };
    assert.match(smallDetailFinding(r, 16, 'favicon', 'f.svg')!.message, /symbol-only mark/);
    assert.strictEqual(smallDetailFinding({ ...r, thinInk: 5 }, 16, 'icon', 'i.svg'), undefined);
  });
});

describe('SVG checks: rendered', function () {
  this.timeout(60000);
  let root: string;

  before(async function () {
    const found = await findBrowser({});
    if (!found.ok) this.skip();
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-svgcheck-'));
  });
  after(async () => {
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  async function check(rel: string, svg: string, role: string, ground?: string) {
    await fs.mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await fs.writeFile(path.join(root, rel), svg);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: rel, artifactManifest: { kind: 'svg', renderer: 'svg', exports: ['svg'], title: rel, metadata: { svg: { role, ...(ground ? { ground } : {}) } } } });
    const out = await checkArtifact({ workspaceRoot: root, entryPath: rel, saveRun: false, maxImages: 1 });
    assert.ok(out.ok, JSON.stringify(out));
    return out;
  }

  it('passes a bold mark and shows the stage', async () => {
    const out = await check('mark.svg', CLEAN, 'mark');
    assert.ok(out.ok);
    assert.deepStrictEqual(out.findings, []);
    assert.strictEqual(out.images.length, 1);
    assert.match(out.images[0]!.label, /stage/);
  });

  it('reports a thin wordmark used as a favicon', async () => {
    const lines = Array.from({ length: 8 }, (_, i) => `<line x1="${4 + i * 7}" y1="8" x2="${4 + i * 7}" y2="56" stroke="#111" stroke-width="0.8"/>`).join('');
    const out = await check('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>Fav</title>${lines}</svg>`, 'favicon');
    assert.ok(out.ok);
    assert.ok(out.findings.some((f) => f.check === 'svg-small-detail'), JSON.stringify(out.findings));
  });

  it('reports a faint reversed logo', async () => {
    const out = await check('reversed.svg', CLEAN.replace('#0f766e', '#555555'), 'logo-reversed');
    assert.ok(out.ok);
    assert.ok(out.findings.some((f) => f.check === 'logo-reversed-contrast'), JSON.stringify(out.findings));
  });

  it('runs the set checks across an icon folder', async () => {
    const dir = 'icons';
    const paths = ['M4 4L20 20', 'M4 12L20 12', 'M12 4L12 20', 'M4 20L20 4'];
    for (const [i, d] of paths.entries()) await fs.mkdir(path.join(root, dir), { recursive: true }).then(() => fs.writeFile(path.join(root, dir, `i${i}.svg`), icon(d, 1.5)));
    const big = icon('M2 2L22 2L22 22L2 22Z M6 6L18 6L18 18L6 18Z', 2);
    const out = await check(`${dir}/heavy.svg`, big, 'icon');
    assert.ok(out.ok);
    const got = out.findings.map((f) => `${f.check} ${f.message.split(':')[0]}`);
    assert.ok(got.includes('icon-stroke-mismatch heavy.svg'), got.join('\n'));
    assert.ok(got.includes('icon-optical-size heavy.svg'), got.join('\n'));
    assert.ok(!got.some((g) => g.startsWith('svg-no-title')), 'icons are decorative: no title needed');
  });
});
