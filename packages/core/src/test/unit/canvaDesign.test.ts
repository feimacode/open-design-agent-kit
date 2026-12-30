// Canva design import (openspec add-canva-design-import), against the page
// structure Canva's connector returned for a real poster (8 December 2026
// probe, trimmed) and a PPTX export built here in the same shape.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { PNG } from 'pngjs';
import {
  canvaStockMediaOf,
  chooseFont,
  composeCanvaReadInstructions,
  formatCanvaImportResult,
  googleFontLinks,
  importCanvaDesign,
  parseCanvaPage,
  readCanvaPptx,
  splitTypeface,
} from '../../import/canvaDesign';
import { checkCanvaFidelity, comparePageImages } from '../../import/canvaFidelity';
import { findBrowser } from '../../export/browserDiscovery';
import { parseCanvaUrl } from '../../generation/canvaLink';
import { saveTemplate } from '../../templates/template';
import { readArtifact } from '../../vendored/artifactCreate';

const EMU = 12700; // per px at 96 dpi (Canva exports px × 12700)

export function probePage(headline = 'Francois'): Record<string, unknown> {
  const block = (id: string, left: number, text: string, extra?: { text: string; align: string }) => ({
    id,
    type: 'text',
    top: 751.47,
    left,
    width: 300,
    height: 120,
    textRegions: [
      { characters: text, formatting: { fontSize: 22.05, fontWeight: 'bold', color: '#000000', lineHeight: 1.08, fontRef: 'YAFdJn5d8s0,0' } },
      ...(extra ? [{ characters: extra.text, formatting: { fontSize: 22.05, fontWeight: 'bold', color: '#000000', textAlign: extra.align, fontRef: 'YAFdJn5d8s0,0' } }] : []),
    ],
  });
  return {
    id: 'PBpage1',
    type: 'fixed',
    dimensions: { width: 1587, height: 2245 },
    background: { color: { type: 'solid', color: '#f6f4f1' } },
    elements: [
      {
        id: 'LBhead',
        type: 'text',
        top: -35.65,
        left: -54.78,
        width: 1696.96,
        height: 1064.14,
        textRegions: [{ characters: headline, formatting: { fontSize: 887.02, lineHeight: 0.68, letterSpacing: -0.01, textAlign: 'center', color: '#000000', fontRef: 'YAEp7Jy5cNk,0' } }],
      },
      block('LBa', 60.2, 'Drew Feig\nEstelle Darcy'),
      block('LBb', 424.77, 'Anywhere\n11.-23.\nNovember'),
      block('LBc', 734.44, 'Exhibition +\nContemporary'),
      block('LBd', 1116.52, 'Gallery Sobel', { text: '\n100%', align: 'end' }),
      {
        id: 'LBmb7R8Y437dRPz3',
        type: 'rect',
        top: 1028.49,
        left: -205,
        width: 1997.4,
        height: 2304.6,
        fill: { media: { type: 'image', mediaId: 'MAENrk9jJfw', imageBox: { top: -186.08, left: 0, width: 1997.4, height: 2490.68 } } },
      },
    ],
  };
}

const PHOTO = (() => {
  const png = new PNG({ width: 4, height: 4 });
  png.data.fill(40);
  return PNG.sync.write(png);
})();

export async function probePptx(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('ppt/presentation.xml', `<p:presentation><p:sldSz cx="${1587 * EMU}" cy="${2245 * EMU}"/></p:presentation>`);
  const run = (text: string, face: string, bold = false) => `<a:r><a:rPr lang="en"${bold ? ' b="1"' : ''}><a:latin typeface="${face}"/></a:rPr><a:t>${text}</a:t></a:r>`;
  zip.file(
    'ppt/slides/slide1.xml',
    `<p:sld><p:cSld><p:spTree>
<p:sp><p:txBody><a:p>${run('Francois', 'Extenda 30 Deca')}</a:p></p:txBody></p:sp>
<p:sp><p:txBody><a:p>${run('Drew Feig', 'Aileron Bold', true)}${run('Estelle Darcy', 'Aileron Bold', true)}</a:p><a:p>${run('Anywhere', 'Aileron Bold', true)}${run('November', 'Aileron Bold', true)}${run('Gallery Sobel', 'Aileron Bold', true)}</a:p></p:txBody></p:sp>
<p:pic><p:blipFill><a:blip r:embed="rId2"/></p:blipFill><p:spPr><a:xfrm><a:off x="${-205 * EMU}" y="${1028 * EMU}"/><a:ext cx="${1997 * EMU}" cy="${2305 * EMU}"/></a:xfrm></p:spPr></p:pic>
</p:spTree></p:cSld></p:sld>`,
  );
  zip.file('ppt/slides/_rels/slide1.xml.rels', '<Relationships><Relationship Id="rId2" Type="image" Target="../media/image1.png"/></Relationships>');
  zip.file('ppt/media/image1.png', PHOTO);
  return zip.generateAsync({ type: 'nodebuffer' });
}

const META = { id: 'DAHXIhXhUfw', title: 'Art exhibition poster', owner: { user_id: 'u1', team_id: 'TEAMme' }, design_types: ['poster'] };

async function tmp(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), 'od-canva-'));
}

describe('Canva design import (add-canva-design-import)', () => {
  it('reads with a cancelled transaction, never a commit', () => {
    const text = composeCanvaReadInstructions({ ref: parseCanvaUrl('https://www.canva.com/design/DAHXIhXhUfw/edit') });
    assert.match(text, /DAHXIhXhUfw/);
    assert.match(text, /open_transaction/);
    assert.match(text, /cancel/);
    assert.doesNotMatch(text, /"commit"/);
  });

  it('asks for "Customize this template" on a public template link', () => {
    const ref = parseCanvaUrl('https://www.canva.com/templates/EAFxyz12345-art-poster/');
    assert.ok(ref);
    assert.match(composeCanvaReadInstructions({ ref }), /Customize this template/);
  });

  it('links a public template and offers the click in a browser side panel', () => {
    const ref = parseCanvaUrl('https://www.canva.com/templates/EAFxyz12345-art-poster/');
    assert.ok(ref);
    const text = composeCanvaReadInstructions({ ref });
    assert.match(text, /\[open the template in Canva\]\(https:\/\/www\.canva\.com\/templates\/EAFxyz12345-art-poster\/\)/);
    assert.match(text, /browser side panel/);
    assert.match(text, /ask once whether to click Customize this template/);
    assert.match(text, /canva\.com\/design\//);
  });

  it('refuses pages the connector cannot read', () => {
    const bad = parseCanvaPage({ type: 'unsupported', dimensions: { width: 10, height: 10 }, elements: [] });
    assert.ok('error' in bad);
  });

  it('splits PPTX typefaces and picks Google stand-ins', () => {
    assert.deepStrictEqual(splitTypeface('Aileron Bold'), { family: 'Aileron', weight: 700, italic: false });
    assert.strictEqual(chooseFont('Extenda 30 Deca').family, 'Big Shoulders Display');
    assert.strictEqual(chooseFont('Inter').original, undefined);
    const links = googleFontLinks(['Inter']);
    assert.match(links, /family=Inter:ital,wght@0,100\.\.900/);
    assert.match(links, /family=Inter&amp;display=swap/);
  });

  it('reads runs and pictures from the PPTX export', async () => {
    const read = await readCanvaPptx(await probePptx());
    assert.strictEqual(read.width, 1587 * EMU);
    assert.strictEqual(read.slides[0]!.runs[0]!.text, 'Francois');
    assert.strictEqual(read.slides[0]!.runs[0]!.typeface, 'Extenda 30 Deca');
    assert.strictEqual(read.slides[0]!.pictures.length, 1);
  });

  it('rebuilds the poster at Canva\'s size with fonts, picture, origin and stock media', async () => {
    const root = await tmp();
    const pptx = await probePptx();
    const result = await importCanvaDesign({
      workspaceRoot: root,
      link: 'https://www.canva.com/design/DAHXIhXhUfw/edit',
      designMetadata: META,
      pages: [{ number: 1, content: probePage() }],
      assets: [{ id: 'MAENrk9jJfw', ownerTeamId: 'TEAMcanva', name: 'Portrait' }],
      pptx: { data: pptx.toString('base64') },
      now: new Date('2026-12-08T10:00:00Z'),
    });
    assert.ok(result.ok, !result.ok ? result.error : '');
    if (!result.ok) return;
    assert.strictEqual(result.pages.length, 1);
    const page = result.pages[0]!;
    assert.strictEqual(page.entryPath, '.open-design/imports/canva-art-exhibition-poster/page-1.html');
    assert.strictEqual(page.status, 'new');
    const html = await fs.readFile(path.join(root, page.entryPath), 'utf8');
    assert.match(html, /width:1587px/);
    assert.match(html, /Francois/);
    assert.match(html, /Big Shoulders Display/);
    assert.match(html, /<img[^>]+assets\//);
    assert.match(html, /data-od-source="canva"/);
    assert.deepStrictEqual(result.stockMedia, ['MAENrk9jJfw']);
    assert.ok(result.substitutions.some((s) => s.original === 'Extenda 30 Deca' && s.standIn === 'Big Shoulders Display'));
    const art = await readArtifact({ workspaceRoot: root, entryPath: page.entryPath });
    const origin = (art!.manifest!.metadata as Record<string, unknown>).origin as Record<string, unknown>;
    assert.strictEqual(origin.kind, 'canva');
    assert.strictEqual(origin.designId, 'DAHXIhXhUfw');
    assert.deepStrictEqual(canvaStockMediaOf(art!.manifest), ['MAENrk9jJfw']);
    const text = formatCanvaImportResult(result);
    assert.match(text, /structure pass/);
    assert.match(text, /claude-design/);
    assert.ok(result.findings.some((f) => f.check === 'import-png-missing'));
  });

  it('reports unchanged and changed pages on re-import', async () => {
    const root = await tmp();
    const base = { workspaceRoot: root, designMetadata: META, pptx: { data: (await probePptx()).toString('base64') } };
    await importCanvaDesign({ ...base, pages: [{ number: 1, content: probePage() }] });
    const same = await importCanvaDesign({ ...base, pages: [{ number: 1, content: probePage() }] });
    assert.ok(same.ok && same.pages[0]!.status === 'unchanged');
    const changed = await importCanvaDesign({ ...base, pages: [{ number: 1, content: probePage('Margot') }] });
    assert.ok(changed.ok && changed.pages[0]!.status === 'changed');
  });

  it('refuses a template from a design with Canva stock media', async () => {
    const root = await tmp();
    const result = await importCanvaDesign({ workspaceRoot: root, designMetadata: META, pages: [{ number: 1, content: probePage() }], assets: [{ id: 'MAENrk9jJfw', ownerTeamId: 'TEAMcanva' }] });
    assert.ok(result.ok);
    if (!result.ok) return;
    const saved = await saveTemplate({ workspaceRoot: root, entryPath: result.pages[0]!.entryPath, confirm: true });
    assert.ok(!saved.ok && /stock media/.test(saved.error));
  });

  it('makes a deck of a multi-page presentation', async () => {
    const root = await tmp();
    const result = await importCanvaDesign({
      workspaceRoot: root,
      designMetadata: { ...META, design_types: ['presentation'] },
      pages: [
        { number: 1, content: probePage() },
        { number: 2, content: probePage('Second') },
      ],
    });
    assert.ok(result.ok && result.deck);
    if (!result.ok) return;
    const html = await fs.readFile(path.join(root, result.pages[0]!.entryPath), 'utf8');
    assert.strictEqual((html.match(/class="od-canva-page slide"/g) ?? []).length, 2);
  });

  it('names the elements where the rebuild differs from the PNG', () => {
    const make = (paint: (x: number, y: number) => number) => {
      const png = new PNG({ width: 100, height: 100 });
      for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) {
        const i = (y * 100 + x) * 4;
        const v = paint(x, y);
        png.data[i] = png.data[i + 1] = png.data[i + 2] = v;
        png.data[i + 3] = 255;
      }
      return png;
    };
    const ref = make(() => 255);
    const boxes = [{ id: 'headline', top: 0, left: 0, width: 50, height: 50 }, { id: 'footer', top: 60, left: 0, width: 100, height: 40 }];
    const same = comparePageImages(make(() => 255), ref, { page: 1, width: 100, height: 100, boxes });
    assert.strictEqual(same.score, 1);
    const off = comparePageImages(make((x, y) => (x < 50 && y < 50 ? 0 : 255)), ref, { page: 1, width: 100, height: 100, boxes });
    assert.ok(off.score < 0.9);
    assert.strictEqual(off.elements[0]!.id, 'headline');
  });
});

describe('Canva import fidelity in a browser (add-canva-design-import)', function () {
  this.timeout(60000);
  before(async function () {
    if (!(await findBrowser()).ok) this.skip();
  });

  it('renders the rebuild and names what differs from the PNG export', async () => {
    const root = await tmp();
    // A reference that is only the page colour: the headline and photo must be named.
    const ref = new PNG({ width: 159, height: 225 });
    for (let i = 0; i < ref.data.length; i += 4) {
      ref.data[i] = 0xf6;
      ref.data[i + 1] = 0xf4;
      ref.data[i + 2] = 0xf1;
      ref.data[i + 3] = 255;
    }
    const result = await importCanvaDesign({
      workspaceRoot: root,
      designMetadata: META,
      pages: [{ number: 1, content: probePage() }],
      pptx: { data: (await probePptx()).toString('base64') },
      pngs: [{ page: 1, data: PNG.sync.write(ref).toString('base64') }],
    });
    assert.ok(result.ok);
    if (!result.ok) return;
    const findings = await checkCanvaFidelity(root, result.pages);
    assert.strictEqual(findings.length, 1);
    assert.strictEqual(findings[0]!.check, 'import-fidelity');
    assert.strictEqual(findings[0]!.severity, 'warning');
    assert.match(findings[0]!.message, /LBmb7R8Y437dRPz3/);
  });
});
