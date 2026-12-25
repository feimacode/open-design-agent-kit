import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ContentIndex } from '@feimacode/open-design-agent-kit-core';
import * as tools from '../../tools';
import type { ToolContext } from '../../tools';
import { createFileActiveDesignSystemStore } from '../../store';

const ASSETS = path.resolve(__dirname, '..', '..', '..', '..', 'content', 'assets', 'open-design');

async function makeContext(): Promise<ToolContext> {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'od-svg-ws-'));
  const contentIndex = new ContentIndex(ASSETS, () => path.join(workspaceRoot, '.open-design', 'design-systems'));
  return { contentIndex, store: createFileActiveDesignSystemStore(workspaceRoot), workspaceRoot, outputDir: '.open-design', assetsRoot: ASSETS };
}

describe('SVG designs: registration', () => {
  it('registers an .svg as kind svg, cleans it, names its parts and records the role', async () => {
    const ctx = await makeContext();
    const rel = '.open-design/logo-acme/logo-acme.svg';
    await fs.mkdir(path.dirname(path.join(ctx.workspaceRoot, rel)), { recursive: true });
    await fs.writeFile(
      path.join(ctx.workspaceRoot, rel),
      '<svg width="120" height="40"><title>Acme</title><script>alert(1)</script><g id="Mark"><circle cx="20" cy="20" r="16" onclick="x()"/></g><g data-name="Word"><rect x="44" y="12" width="70" height="16"/></g></svg>',
    );
    const out = await tools.registerArtifact(ctx, { entryPath: rel, kind: 'svg', title: 'Acme logo', svgRole: 'logo' });
    assert.match(out, /Artifact registered/);
    assert.match(out, /Removed from the SVG for safety/);
    assert.match(out, /Parts you can point at \(data-od-id\): mark, word/);
    const svg = await fs.readFile(path.join(ctx.workspaceRoot, rel), 'utf8');
    assert.ok(!/script|onclick/.test(svg), svg);
    assert.match(svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(svg, /viewBox="0 0 120 40"/);
    const manifest = JSON.parse(await fs.readFile(path.join(ctx.workspaceRoot, `${rel}.artifact.json`), 'utf8'));
    assert.strictEqual(manifest.kind, 'svg');
    assert.deepStrictEqual(manifest.metadata.svg, { role: 'logo' });
    assert.ok(manifest.exports.includes('svg'));
  });

  it('refuses an .svg registered as another kind, and an unknown role', async () => {
    const ctx = await makeContext();
    const rel = '.open-design/x/x.svg';
    await fs.mkdir(path.dirname(path.join(ctx.workspaceRoot, rel)), { recursive: true });
    await fs.writeFile(path.join(ctx.workspaceRoot, rel), '<svg viewBox="0 0 10 10"/>');
    assert.match(await tools.registerArtifact(ctx, { entryPath: rel, kind: 'html', title: 'X' }), /registers with kind "svg"/);
    assert.match(await tools.registerArtifact(ctx, { entryPath: rel, kind: 'svg', title: 'X', svgRole: 'poster' }), /svgRole must be one of/);
  });
});

describe('get_feima_design_icons', () => {
  it('returns Lucide icons with the default settings and labels nothing', async () => {
    const ctx = await makeContext();
    const out = await tools.getIcons(ctx, { names: ['search', 'Shopping Cart'] });
    assert.match(out, /2 icon\(s\), 24 px, stroke 2, round caps/);
    assert.match(out, /<svg [^>]*stroke="currentColor" stroke-width="2" stroke-linecap="round"[^>]*aria-hidden="true"[^>]*data-icon="lucide:search"/);
    assert.match(out, /data-icon="lucide:shopping-cart"/);
    assert.match(out, /Lucide \(ISC licence\)/);
  });

  it('searches names and tags, and suggests close names for a miss', async () => {
    const ctx = await makeContext();
    const found = await tools.getIcons(ctx, { search: 'delete' });
    assert.match(found, /Matches: [^\n]*trash/);
    const miss = await tools.getIcons(ctx, { names: ['shoping-cart-x'] });
    assert.match(miss, /Not found: shoping-cart-x\. Close names: /);
  });

  it("uses the design system's icon tokens and its own icons first", async () => {
    const ctx = await makeContext();
    const ds = path.join(ctx.workspaceRoot, '.open-design', 'design-systems', 'acme-brand');
    await fs.mkdir(path.join(ds, 'icons'), { recursive: true });
    await fs.writeFile(path.join(ds, 'DESIGN.md'), '# Acme Brand\n\n> Category: SaaS\n> Acme.\n');
    await fs.writeFile(path.join(ds, 'tokens.css'), ':root { --icon-stroke: 1.5; --icon-cap: square; --icon-size: 20px; --icon-radius: 0; }');
    await fs.writeFile(path.join(ds, 'icons', 'search.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="M4 4h16v16H4z" stroke="currentColor" fill="none"/></svg>');
    const out = await tools.getIcons(ctx, { names: ['search', 'calendar'], designSystem: 'user:acme-brand' });
    assert.match(out, /20 px, stroke 1\.5, square caps \(from user:acme-brand\)/);
    assert.match(out, /search \(design system\):\n<svg[^>]*width="20" height="20"[^>]*data-icon="own:search"/);
    assert.match(out, /stroke-width="1\.5" stroke-linecap="square"[^>]*data-icon="lucide:calendar"/);
    assert.match(out, /<rect [^>]*rx="0"/, 'corner radius from --icon-radius');
    await assert.rejects(tools.getIcons(ctx, { names: ['x'], designSystem: 'nope' }), /No design system "nope"/);
  });

  it('refuses an empty ask and too many icons', async () => {
    const ctx = await makeContext();
    await assert.rejects(tools.getIcons(ctx, {}), /Pass names/);
    await assert.rejects(tools.getIcons(ctx, { names: Array.from({ length: 41 }, (_, i) => `i${i}`) }), /at most 40/);
  });
});

describe('build_feima_design_font', function () {
  this.timeout(60000);
  it('builds the example Kiln Display folder and lists the files and findings', async () => {
    const ctx = await makeContext();
    const src = path.resolve(__dirname, '..', '..', '..', '..', 'content', 'local', 'examples', 'display-font', 'assets', 'font-kiln-display');
    const dest = path.join(ctx.workspaceRoot, 'font-kiln');
    await fs.mkdir(dest, { recursive: true });
    await fs.cp(path.join(src, 'font.json'), path.join(dest, 'font.json'));
    await fs.cp(path.join(src, 'glyphs'), path.join(dest, 'glyphs'), { recursive: true });
    const out = await tools.buildFontTool(ctx, { folder: 'font-kiln' });
    assert.match(out, /Built Kiln Display Regular: 50 glyphs/);
    assert.match(out, /font-kiln\/build\/KilnDisplay-Regular\.woff2/);
    assert.match(out, /No errors or warnings/);
    await fs.access(path.join(dest, 'build', 'specimen.html.artifact.json'));
    assert.match(await tools.buildFontTool(ctx, {}), /Pass folder/);
  });
});
