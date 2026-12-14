import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { googleTtfCssUrl, pickFace, SVG_PROFILE_IDS, SVG_PROFILES } from '../../export/svgExport';
import { cleanSvgSource, prepareSvgDesign } from '../../import/svgClean';
import { renderSvgStage, svgNaturalSize } from '../../preview/svgStage';
import { evidenceToTokens } from '../../generation/evidenceToTokens';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

const PAGE = `<!doctype html><html><head><style>
  :root { --brand: oklch(0.55 0.15 160); }
  .logo .ring { fill: none; stroke: var(--brand); stroke-width: 4px; stroke-dasharray: 6px 2px; }
  .logo .dot { fill: rgba(255, 0, 0, 0.5); }
  .icon { color: #1d4ed8; }
</style></head><body>
<h1 data-od-id="title">Acme</h1>
<svg class="logo" data-od-id="logo" viewBox="0 0 64 64" width="64" height="64"><title>Acme</title><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><circle class="ring" cx="32" cy="32" r="24"/><circle class="dot" cx="32" cy="32" r="8"/><rect x="4" y="4" width="8" height="8" fill="url(#g)"/></svg>
<span data-od-id="icon" class="icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg></span>
</body></html>`;

describe('SVG export: pure parts', () => {
  it('has the five profiles, each saying how to use the file', () => {
    assert.deepStrictEqual([...SVG_PROFILE_IDS], ['web', 'office', 'figma', 'canva', 'print']);
    for (const id of SVG_PROFILE_IDS) assert.ok(SVG_PROFILES[id].howTo.length > 10, id);
    assert.strictEqual(SVG_PROFILES.canva.maxBytes, 3 * 1024 * 1024);
    assert.strictEqual(SVG_PROFILES.web.text, 'live');
    assert.strictEqual(SVG_PROFILES.print.text, 'outline');
  });

  it('picks the nearest font face and builds a Google CSS URL for TTF files', () => {
    const faces = [
      { family: 'Inter', weight: '400', style: 'normal', url: 'a' },
      { family: 'Inter', weight: '700', style: 'normal', url: 'b' },
      { family: 'Inter', weight: '400', style: 'italic', url: 'c' },
    ];
    assert.strictEqual(pickFace(faces, '"Inter", sans-serif', 600, 'normal')?.url, 'b');
    assert.strictEqual(pickFace(faces, 'inter', 400, 'italic')?.url, 'c');
    assert.strictEqual(pickFace(faces, 'Roboto', 400, 'normal'), undefined);
    assert.match(googleTtfCssUrl('Space Grotesk', 700, 'normal'), /^https:\/\/fonts\.googleapis\.com\/css2\?family=Space\+Grotesk:ital,wght@0,700/);
  });
});

describe('SVG designs: cleaning and the stage', () => {
  it('prepares an SVG design: namespace, viewBox, part ids, unsafe parts removed', () => {
    const out = prepareSvgDesign('<svg width="40px" height="20"><g id="Mark Main"><rect width="4" height="4"/></g><g><circle r="2"/></g><a href="javascript:x()"><rect/></a></svg>');
    assert.ok(out.changed);
    assert.match(out.svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(out.svg, /viewBox="0 0 40 20"/);
    assert.deepStrictEqual(out.named.slice(0, 2), ['mark-main', 'part-2']);
    assert.ok(!/javascript:/.test(out.svg));
    assert.throws(() => prepareSvgDesign('<div/>'), /no <svg>/);
  });

  it('cleans a source and reads its natural size', () => {
    const { svg, removed } = cleanSvgSource('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 10"><script>1</script><rect onload="x()" width="3" height="3"/></svg>');
    assert.ok(removed.length > 0);
    assert.ok(!/script|onload/.test(svg));
    assert.deepStrictEqual(svgNaturalSize(svg), { width: 30, height: 10 });
    assert.deepStrictEqual(svgNaturalSize('<svg height="20" viewBox="0 0 30 10"/>'), { width: 60, height: 20 });
  });

  it('stages an SVG on light and dark grounds with small copies', () => {
    const html = renderSvgStage('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><title>Bell</title><path d="M4 4h16"/></svg>', 'icons/bell.svg', 'Bell');
    assert.match(html, /data-od-stage-main/);
    assert.match(html, /class="od-ground od-dark"/);
    for (const s of [16, 32, 128]) assert.match(html, new RegExp(`height="${s}"`));
    assert.match(html, /src="icons\/bell\.svg\?raw"/);
    // A tiny icon is shown at least 96 px tall.
    assert.match(html, /\.od-main>svg\{width:96px/);
    assert.match(renderSvgStage('<svg/>', 'x.svg', undefined, 'data:image/svg+xml;base64,AA'), /src="data:image\/svg\+xml;base64,AA"/);
  });
});

describe('SVG export: icon settings from a site', () => {
  it('turns measured icons into --icon-* tokens', () => {
    const page = { url: 'https://acme.example/', roles: {}, textRoles: [], fonts: [], customProperties: { root: {}, themes: {} }, radii: [], spacing: [], transitions: { durations: [], easings: [] }, icons: { count: 12, set: 'lucide', stroke: 1.5, cap: 'round', size: 20 } };
    const draft = evidenceToTokens({ pages: [page] } as never);
    assert.strictEqual(draft.tokens['--icon-set'], 'lucide');
    assert.strictEqual(draft.tokens['--icon-stroke'], '1.5');
    assert.strictEqual(draft.tokens['--icon-cap'], 'round');
    assert.strictEqual(draft.tokens['--icon-size'], '20px');
    assert.strictEqual(draft.sources['--icon-stroke']?.basis, 'observed');
    const none = evidenceToTokens({ pages: [{ ...page, icons: { count: 1 } }] } as never);
    assert.strictEqual(none.tokens['--icon-set'], undefined);
  });
});

describe('SVG export (real browser)', function () {
  this.timeout(90000);
  let root: string;
  const entry = 'acme/acme.html';

  before(async function () {
    const found = await findBrowser({});
    if (!found.ok) this.skip();
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-svgexport-'));
    await fs.mkdir(path.join(root, 'acme'), { recursive: true });
    await fs.writeFile(path.join(root, entry), PAGE);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: entry, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html', 'svg'], title: 'Acme' } });
  });
  after(async () => {
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  const read = (rel: string) => fs.readFile(path.join(root, rel), 'utf8');

  it('exports a part with its computed paint as attributes, colours in hex and alpha kept', async () => {
    const r = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg', part: 'logo' });
    assert.ok(r.ok && 'svg' in r, JSON.stringify(r));
    assert.strictEqual(r.files.length, 1);
    assert.strictEqual(r.files[0]!.path, 'acme/exports/acme-logo.svg');
    const svg = await read(r.files[0]!.path);
    assert.match(svg, /viewBox="0 0 64 64"/);
    assert.match(svg, /<title>Acme<\/title>/);
    assert.ok(!/class=|<style/.test(svg), svg);
    assert.match(svg, /stroke="#[0-9a-f]{6}"/);
    assert.match(svg, /stroke-dasharray="6,? 2"/);
    // svgo writes the shortest form of a colour (red) and number (.5); the alpha is kept as fill-opacity.
    assert.match(svg, /fill="(red|#ff0000|#f00)"[^>]*fill-opacity="0?\.5"/);
    // Ids are prefixed so files pasted together never clash, and references follow.
    const id = /<linearGradient id="([^"]+)"/.exec(svg)?.[1];
    assert.ok(id && id !== 'g' && svg.includes(`url(#${id})`), svg);
  });

  it('keeps currentColor for web icons and names files per profile', async () => {
    const web = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg', part: 'icon' });
    assert.ok(web.ok && 'svg' in web);
    assert.match(await read(web.files[0]!.path), /stroke="currentColor"/);
    const office = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg', part: 'icon', svgProfile: 'office' });
    assert.ok(office.ok && 'svg' in office);
    assert.strictEqual(office.files[0]!.path, 'acme/exports/acme-icon.office.svg');
    assert.match(await read(office.files[0]!.path), /stroke="#1d4ed8"/);
  });

  it('writes SVG 1.1 for Canva and reports the gradient it flattens', async () => {
    const r = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg', part: 'logo', svgProfile: 'canva' });
    assert.ok(r.ok && 'svg' in r);
    assert.match(await read(r.files[0]!.path), /version="1\.1"/);
    assert.ok(r.findings.some((f) => f.check === 'svg-profile-paint' && /gradient/i.test(f.message)), JSON.stringify(r.findings));
  });

  it('refuses a part that is not a drawing, a page with no part, and raster options', async () => {
    const heading = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg', part: 'title' });
    assert.ok(!heading.ok);
    assert.strictEqual(heading.code, 'svg-not-a-drawing');
    const page = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg' });
    assert.ok(!page.ok);
    assert.match(page.error, /Drawings found: .*logo/);
    const width = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'svg', part: 'logo', width: 200 });
    assert.ok(!width.ok);
    assert.strictEqual(width.code, 'invalid-args');
    const partPng = await exportArtifact({ workspaceRoot: root, entryPath: entry, format: 'png', part: 'logo' });
    assert.ok(!partPng.ok);
  });

  it('exports an SVG design as a cleaned file of the same name', async () => {
    const rel = 'mark/mark.svg';
    await fs.mkdir(path.join(root, 'mark'), { recursive: true });
    await fs.writeFile(path.join(root, rel), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><title>Mark</title><rect x="4" y="4" width="24" height="24" rx="6" fill="#0f766e"/></svg>');
    await writeArtifactManifest({ workspaceRoot: root, entryPath: rel, artifactManifest: { kind: 'svg', renderer: 'svg', exports: ['svg'], title: 'Mark' } });
    const r = await exportArtifact({ workspaceRoot: root, entryPath: rel, format: 'svg' });
    assert.ok(r.ok && 'svg' in r, JSON.stringify(r));
    assert.strictEqual(r.files[0]!.path, 'mark/exports/mark.svg');
    assert.match(await read(r.files[0]!.path), /fill="#0f766e"/);
  });

  it('exports an SVG design as a PNG at an exact size, transparent around the drawing', async () => {
    const rel = 'mark/mark.svg';
    const r = await exportArtifact({ workspaceRoot: root, entryPath: rel, format: 'png', width: 16 });
    assert.ok(r.ok && 'files' in r && !('svg' in r), JSON.stringify(r));
    assert.deepStrictEqual(r.files.map((f) => [f.path, f.width, f.height]), [['mark/exports/mark-16.png', 16, 16]]);
    const png = await fs.readFile(path.join(root, 'mark/exports/mark-16.png'));
    assert.strictEqual(png.readUInt32BE(16), 16);
    assert.strictEqual(png[25], 6, 'RGBA, so the corners stay transparent');
    const wide = await exportArtifact({ workspaceRoot: root, entryPath: rel, format: 'png', width: 64, height: 32 });
    assert.ok(wide.ok && 'files' in wide);
    assert.strictEqual(wide.files[0]!.path, 'mark/exports/mark-64x32.png');
    assert.ok(!(await exportArtifact({ workspaceRoot: root, entryPath: rel, format: 'png', width: 4 })).ok);
  });

  it('exports a diagram as boxes, lines and text cropped to the drawing', async () => {
    const example = await fs.readFile(path.resolve(__dirname, '../../../../content/assets/open-design/examples/diagram/example.html'), 'utf8');
    const rel = 'flow/flow.html';
    await fs.mkdir(path.join(root, 'flow'), { recursive: true });
    await fs.writeFile(path.join(root, rel), example);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: rel, artifactManifest: { kind: 'diagram', renderer: 'diagram', exports: ['svg'], title: 'Flow' } });
    const r = await exportArtifact({ workspaceRoot: root, entryPath: rel, format: 'svg' });
    assert.ok(r.ok && 'svg' in r, JSON.stringify(r));
    const svg = await read(r.files[0]!.path);
    assert.match(svg, /<rect/);
    assert.match(svg, /<text/);
    assert.match(svg, /<path/);
    assert.ok(r.files[0]!.width < 1440, `cropped: ${r.files[0]!.width}`);
  });
});
