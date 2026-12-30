import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import puppeteer from 'puppeteer-core';
import { findBrowser } from '../../export/browserDiscovery';
import { checkArtifact } from '../../export/checkArtifact';
import { fontFallbackFindings } from '../../export/fontChecks';
import { buildFont, formatFontBuildResult, parseUnicodeRange, unicodeRange } from '../../generation/fontBuild';
import { glyphNameForCode, readFontSpec, readGlyphSvg, unicodeForGlyphName } from '../../generation/fontGlyphs';
import { orientContours, outlineGlyph, type OutlineCmd } from '../../generation/fontOutline';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec add-display-fonts: SVG glyphs to OTF + WOFF2 + font.css + specimen, and the font checks.

const INK = '#2b211c';
const glyph = (advance: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${advance} 1000"><title>g</title>${body}</svg>`;
const rect = (x0: number, y0: number, x1: number, y1: number) => `<path d="M${x0} ${y0}H${x1}V${y1}H${x0}Z" fill="${INK}"/>`;
// Baseline at y = 800, cap height 700 (y = 100), stem 100.
const H = glyph(480, rect(70, 100, 170, 800) + rect(310, 100, 410, 800) + rect(120, 400, 360, 500));
const I = glyph(240, rect(70, 100, 170, 800));
const O = glyph(520, `<ellipse cx="260" cy="450" rx="160" ry="312" fill="none" stroke="${INK}" stroke-width="100"/>`);
const A = glyph(560, `<path d="M40 800L280 100L520 800" fill="none" stroke="${INK}" stroke-width="100" stroke-linejoin="bevel"/>` + rect(150, 520, 410, 610));
const V = glyph(560, `<path d="M40 100L280 800L520 100" fill="none" stroke="${INK}" stroke-width="100" stroke-linejoin="bevel"/>`);

async function fontFolder(root: string, name: string, glyphs: Record<string, string>, spec: Record<string, unknown>): Promise<string> {
  const dir = path.join(root, name);
  await fs.mkdir(path.join(dir, 'glyphs'), { recursive: true });
  await fs.writeFile(path.join(dir, 'font.json'), JSON.stringify({ family: 'Test Display', ...spec }));
  for (const [n, svg] of Object.entries(glyphs)) await fs.writeFile(path.join(dir, 'glyphs', `${n}.svg`), svg);
  return name;
}

const signedArea = (cmds: OutlineCmd[]): number[] => {
  const rings: Array<Array<[number, number]>> = [];
  for (const c of cmds) {
    if (c.type === 'M') rings.push([[c.x, c.y]]);
    else if (c.type !== 'Z') rings[rings.length - 1]!.push([c.x, c.y]);
  }
  return rings.map((r) => r.reduce((a, [x1, y1], i) => { const [x2, y2] = r[(i + 1) % r.length]!; return a + x1 * y2 - x2 * y1; }, 0) / 2);
};

describe('Display fonts: glyph sources', () => {
  it('maps glyph names to characters and back', () => {
    assert.strictEqual(unicodeForGlyphName('A'), 65);
    assert.strictEqual(unicodeForGlyphName('zero'), 48);
    assert.strictEqual(unicodeForGlyphName('period'), 46);
    assert.strictEqual(unicodeForGlyphName('uni00E9'), 0xe9);
    assert.strictEqual(glyphNameForCode(44), 'comma');
    assert.strictEqual(glyphNameForCode(0xe9), 'uni00E9');
  });

  it('fills defaults and rejects a bad family or licence', () => {
    const spec = readFontSpec({ family: 'Kiln Display', kerning: { 'A V': -60 } });
    assert.strictEqual(spec.unitsPerEm, 1000);
    assert.strictEqual(spec.ascender, 800);
    assert.strictEqual(spec.licence, 'all-rights-reserved');
    assert.deepStrictEqual(spec.kerning, { 'A V': -60 });
    assert.throws(() => readFontSpec({ family: 'Bad/Name' }), /family/);
    assert.throws(() => readFontSpec({ family: 'Ok', licence: 'MIT' }), /licence/);
  });

  it('skips guide lines and records parts that draw nothing', () => {
    const spec = readFontSpec({ family: 'Test' });
    const src = readGlyphSvg('I', glyph(240, rect(70, 100, 170, 800) + '<line data-od-guide x1="0" y1="800" x2="240" y2="800" stroke="red"/><path d="M0 0L10 10" fill="none"/>'), spec);
    assert.strictEqual(src.unicode, 73);
    assert.strictEqual(src.advance, 240);
    assert.strictEqual(src.parts.length, 1);
    assert.strictEqual(src.invisible.length, 1);
  });
});

describe('Display fonts: outlines', () => {
  it('outlines a stroke into a filled ring with the hole the other way round', async () => {
    const spec = readFontSpec({ family: 'Test' });
    const out = await outlineGlyph(readGlyphSvg('O', O, spec), spec);
    assert.ok(out.outlinedStroke);
    const areas = signedArea(out.cmds);
    assert.strictEqual(areas.length, 2, JSON.stringify(areas));
    assert.ok(areas.some((a) => a > 0) && areas.some((a) => a < 0), `outer and hole must wind opposite ways: ${areas}`);
    // Stroke width 100 around ry 312: about 812 at the top, -12 at the bottom (font units, y up).
    assert.ok(Math.abs(out.bounds!.yMax - 712) <= 2, JSON.stringify(out.bounds));
    assert.ok(Math.abs(out.bounds!.yMin + 12) <= 2, JSON.stringify(out.bounds));
  });

  it('merges overlapping parts into one contour', async () => {
    const spec = readFontSpec({ family: 'Test' });
    const out = await outlineGlyph(readGlyphSvg('H', H, spec), spec);
    assert.strictEqual(out.cmds.filter((c) => c.type === 'M').length, 1);
    assert.deepStrictEqual(out.bounds, { xMin: 70, yMin: 0, xMax: 410, yMax: 700 });
  });

  it('reverses a contour drawn the wrong way', () => {
    const cmds: OutlineCmd[] = [
      { type: 'M', x: 0, y: 0 }, { type: 'L', x: 0, y: 100 }, { type: 'L', x: 100, y: 100 }, { type: 'L', x: 100, y: 0 }, { type: 'Z' },
      { type: 'M', x: 25, y: 25 }, { type: 'L', x: 25, y: 75 }, { type: 'L', x: 75, y: 75 }, { type: 'L', x: 75, y: 25 }, { type: 'Z' },
    ];
    orientContours(cmds);
    const [outer, hole] = signedArea(cmds);
    assert.ok(outer! > 0 && hole! < 0, `${outer} ${hole}`);
  });
});

describe('Display fonts: unicode-range', () => {
  it('joins runs and reads them back', () => {
    const r = unicodeRange([32, 65, 66, 67, 72, 0xe9]);
    assert.strictEqual(r, 'U+0020, U+0041-0043, U+0048, U+00E9');
    assert.deepStrictEqual(parseUnicodeRange(r), [[32, 32], [65, 67], [72, 72], [0xe9, 0xe9]]);
  });
});

describe('Display fonts: build', function () {
  this.timeout(60000);
  let root: string;
  before(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-font-'));
  });
  after(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('builds an OTF that reads back with its metrics, names, licence and kerning', async () => {
    const folder = await fontFolder(root, 'font-test', { H, I, O, A, V }, { capHeight: 700, characters: 'HIOAV ', licence: 'OFL-1.1', owner: 'Test Co', kerning: { 'A V': -60 } });
    const r = await buildFont({ workspaceRoot: root, folder });
    assert.strictEqual(r.glyphs, 6, JSON.stringify(r));
    assert.strictEqual(r.kerningPairs, 1);
    assert.deepStrictEqual(r.missing, []);
    for (const f of Object.values(r.files)) await fs.access(path.join(root, f));
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const opentype = require('opentype.js') as typeof import('opentype.js');
    const buf = await fs.readFile(path.join(root, r.files.otf));
    const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    assert.strictEqual(font.unitsPerEm, 1000);
    assert.strictEqual(font.ascender, 800);
    assert.strictEqual(font.descender, -200);
    assert.strictEqual(font.tables.os2.sCapHeight, 700);
    assert.strictEqual(font.tables.os2.sxHeight, 500);
    assert.strictEqual(font.names.fontFamily.en, 'Test Display');
    assert.match(font.names.license.en, /SIL Open Font License/);
    assert.match(font.names.licenseURL.en, /openfontlicense|scripts\.sil\.org/i);
    assert.strictEqual(font.charToGlyph('H').advanceWidth, 480);
    assert.strictEqual(font.getKerningValue(font.charToGlyph('A'), font.charToGlyph('V')), -60);
    assert.strictEqual(font.getKerningValue(font.charToGlyph('V'), font.charToGlyph('A')), 0);
    const woff2 = await fs.readFile(path.join(root, r.files.woff2));
    assert.strictEqual(woff2.subarray(0, 4).toString('latin1'), 'wOF2');
    const css = await fs.readFile(path.join(root, r.files.css), 'utf8');
    assert.match(css, /^\/\* feima-design-font \*\//);
    assert.match(css, /font-family: "Test Display"/);
    assert.ok(css.indexOf('.woff2') < css.indexOf('.otf'), css);
    assert.match(css, /unicode-range: U\+0020, U\+0041, U\+0048-0049, U\+004F, U\+0056/);
    const sidecar = JSON.parse(await fs.readFile(path.join(root, `${r.files.specimen}.artifact.json`), 'utf8'));
    assert.strictEqual(sidecar.sourceSkillId, 'feima-design-font');
    assert.match(formatFontBuildResult(r), /Built Test Display Regular: 6 glyphs/);
  });

  it('reports a missing glyph, a clashing name, a heavy stem and a letter off the baseline', async () => {
    const heavyI = glyph(260, rect(70, 100, 200, 800)); // 130 against H's 100
    const lowH = glyph(480, rect(70, 100, 170, 860) + rect(310, 100, 410, 860) + rect(120, 400, 360, 500));
    const folder = await fontFolder(root, 'font-bad', { H: lowH, I: heavyI, N: H, E: H, L: H, T: H, O }, { family: 'Roboto', characters: 'HINELTO7' });
    const r = await buildFont({ workspaceRoot: root, folder });
    const codes = new Set(r.findings.map((f) => f.check));
    for (const c of ['font-missing-glyph', 'font-name-clash', 'font-stem-mismatch', 'font-off-metrics']) assert.ok(codes.has(c), `${c} in ${[...codes]}`);
    assert.match(r.findings.find((f) => f.check === 'font-missing-glyph')!.message, /"7"/);
    assert.match(r.findings.find((f) => f.check === 'font-stem-mismatch')!.message, /I/);
  });

  it('reports a part that draws nothing as an open contour', async () => {
    const folder = await fontFolder(root, 'font-open', { H, I: glyph(240, '<path d="M70 100V800"/>'.replace('/>', ' fill="none"/>')) }, {});
    const r = await buildFont({ workspaceRoot: root, folder });
    assert.ok(r.findings.some((f) => f.check === 'font-open-contour'), JSON.stringify(r.findings));
  });

  it('suggests kerning for a loose pair and stops once font.json has it', async () => {
    const L = glyph(440, rect(70, 100, 170, 800) + rect(70, 700, 400, 800));
    const T = glyph(460, rect(30, 100, 430, 200) + rect(180, 100, 280, 800));
    const first = await buildFont({ workspaceRoot: root, folder: await fontFolder(root, 'font-kern', { H, L, T }, {}) });
    const lt = first.suggestedKerning['L T'];
    assert.ok(lt !== undefined && lt < 0, JSON.stringify(first.suggestedKerning));
    assert.ok(first.findings.some((f) => f.check === 'font-kerning-pair' && f.severity === 'info'));
    const second = await buildFont({ workspaceRoot: root, folder: await fontFolder(root, 'font-kern2', { H, L, T }, { kerning: { 'L T': lt } }) });
    assert.strictEqual(second.suggestedKerning['L T'], undefined, JSON.stringify(second.suggestedKerning));
  });

  it('installs the font into a design system', async () => {
    const ds = path.join(root, 'ds');
    await fs.mkdir(ds, { recursive: true });
    await fs.writeFile(path.join(ds, 'DESIGN.md'), '# Test\n\n## Typography\n\n- Body: Inter.\n\n## Voice\n');
    await fs.writeFile(path.join(ds, 'tokens.css'), ':root {\n  --font-display: "Space Grotesk", sans-serif;\n  --font-body: Inter, sans-serif;\n}\n');
    const folder = await fontFolder(root, 'font-ds', { H, I }, {});
    const r = await buildFont({ workspaceRoot: root, folder, installTo: 'ds' });
    assert.ok(r.installed, JSON.stringify(r));
    const files = await fs.readdir(path.join(ds, 'fonts'));
    assert.deepStrictEqual(files.sort(), ['TestDisplay-Regular.otf', 'TestDisplay-Regular.woff2', 'font.css']);
    assert.match(await fs.readFile(path.join(ds, 'tokens.css'), 'utf8'), /--font-display: "Test Display", "Space Grotesk", sans-serif;/);
    const md = await fs.readFile(path.join(ds, 'DESIGN.md'), 'utf8');
    assert.match(md, /## Typography\n[\s\S]*Display font: Test Display Regular/);
    // Building again doesn't stack the family twice.
    await buildFont({ workspaceRoot: root, folder, installTo: 'ds' });
    assert.strictEqual((await fs.readFile(path.join(ds, 'tokens.css'), 'utf8')).match(/Test Display/g)!.length, 1);
  });

  it('refuses a folder outside the workspace or without glyphs', async () => {
    await assert.rejects(buildFont({ workspaceRoot: root, folder: '../elsewhere' }), /inside the workspace/);
    await fs.mkdir(path.join(root, 'font-empty'), { recursive: true });
    await fs.writeFile(path.join(root, 'font-empty', 'font.json'), '{"family":"Empty"}');
    await assert.rejects(buildFont({ workspaceRoot: root, folder: 'font-empty' }), /no SVG files/);
  });
});

describe('Display fonts: fallback text', () => {
  it('names the characters the font lacks', () => {
    const f = fontFallbackFindings([{ family: 'Kiln Display', chars: 'pen', selector: 'h1', text: 'Open late' }]);
    assert.strictEqual(f.length, 1);
    assert.strictEqual(f[0]!.check, 'font-fallback-text');
    assert.match(f[0]!.message, /Kiln Display/);
  });
});

describe('Display fonts: in the browser', function () {
  this.timeout(90000);
  let root: string;
  let executablePath: string | undefined;
  before(async function () {
    const found = await findBrowser({});
    if (!found.ok) this.skip();
    executablePath = found.executablePath;
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-fontweb-'));
  });
  after(async () => {
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  it('loads the WOFF2, applies the kerning and flags text outside the font', async () => {
    const folder = await fontFolder(root, 'font-web', { H, I, O, A, V }, { characters: 'HIOAV ', kerning: { 'A V': -60 } });
    const r = await buildFont({ workspaceRoot: root, folder });
    const page = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${folder}/build/font.css"><style>body{margin:40px;font-family:Georgia,serif}h1{font:200px/1 "Test Display", Georgia, serif;margin:0}span{white-space:pre;font-kerning:normal;display:inline-block}</style></head><body><h1>HOI hello</h1><span id="av" style="font:200px 'Test Display';font-kerning:normal">AV</span> <span id="a" style="font:200px 'Test Display';font-kerning:normal">A</span><span id="v" style="font:200px 'Test Display';font-kerning:normal">V</span></body></html>`;
    await fs.writeFile(path.join(root, 'page.html'), page);

    const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
    try {
      const tab = await browser.newPage();
      await tab.goto(`file://${path.join(root, 'page.html')}`);
      const state = await tab.evaluate(async () => {
        await document.fonts.ready;
        const w = (id: string) => document.getElementById(id)!.getBoundingClientRect().width;
        return { loaded: document.fonts.check('200px "Test Display"', 'H'), av: w('av'), apart: w('a') + w('v'), faces: Array.from(document.fonts as unknown as Iterable<FontFace>).filter((f) => f.family.replace(/"/g, '') === 'Test Display').map((f) => f.status) };
      });
      assert.ok(state.faces.includes('loaded'), JSON.stringify(state));
      // -60 units at 200 px is 12 px.
      assert.ok(Math.abs(state.apart - state.av - 12) < 1.5, JSON.stringify(state));
    } finally {
      await browser.close();
    }

    await writeArtifactManifest({ workspaceRoot: root, entryPath: 'page.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'page' } });
    const out = await checkArtifact({ workspaceRoot: root, entryPath: 'page.html', saveRun: false, maxImages: 1 });
    assert.ok(out.ok, JSON.stringify(out));
    const fb = out.findings.find((f) => f.check === 'font-fallback-text');
    assert.ok(fb, JSON.stringify(out.findings.map((f) => f.check)));
    assert.match(fb.message, /"e"|e/);
    assert.ok(r.files.woff2);
  });
});
