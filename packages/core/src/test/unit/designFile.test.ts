// File import (openspec add-design-file-import): PowerPoint, SVG, PDF and
// pictures rebuilt as designs. Fixtures are built here: a deck with a master,
// placeholders, bullets, a table, a group, a cropped picture and notes
// (pptxgenjs, then a group spliced in), SVGs, a flyer PDF printed by the
// browser, a scanned page, and a PNG poster.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { PNG } from 'pngjs';
import * as PptxGenJSModule from 'pptxgenjs';
import { resolvePptxConstructor } from '../../export/deck/assemble';
import { findBrowser, openHeadlessBrowser } from '../../export/browserDiscovery';
import { canvaStockMediaOf } from '../../import/canvaDesign';
import {
  fileOriginOf,
  FILE_OWNERSHIP_QUESTION,
  formatDesignFileImportResult,
  importDesignFile,
  recordFileOwnership,
  sniffDesignFile,
} from '../../import/designFile';
import { checkImportFidelity } from '../../import/importFidelity';
import { layoutText, renderLayoutPage, type LayoutElement } from '../../import/layoutModel';
import { groupLines, groupParagraphs, pdfFontFamily, type PdfTextItem } from '../../import/pdfLayout';
import { acceptRebuildHtml, pictureSize } from '../../import/pictureRebuild';
import { readPptxLayout } from '../../import/pptxLayout';
import { readSvgLayout } from '../../import/svgLayout';
import { saveTemplate } from '../../templates/template';
import { readArtifact } from '../../vendored/artifactCreate';

/** A solid PNG, w×h, with an optional darker block (x, y, w, h). */
function png(w: number, h: number, rgb: [number, number, number], block?: { x: number; y: number; w: number; h: number; rgb: [number, number, number] }): Buffer {
  const img = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inBlock = block && x >= block.x && x < block.x + block.w && y >= block.y && y < block.y + block.h;
      const c = inBlock ? block!.rgb : rgb;
      const i = (y * w + x) * 4;
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(img);
}

/** A deck: a master with a footer bar and a title placeholder; slide 1 with title, runs, bullets, shapes, a table, a cropped picture and notes; slide 2 plain. */
async function fixtureDeck(options: { canva?: boolean; secondTitle?: string } = {}): Promise<Buffer> {
  const Ctor = resolvePptxConstructor(PptxGenJSModule);
  const p = new Ctor();
  p.layout = 'LAYOUT_16x9';
  p.title = 'Quarterly review';
  p.defineSlideMaster({
    title: 'M',
    background: { color: 'F1F1F1' },
    objects: [{ rect: { x: 0, y: 5.2, w: 10, h: 0.425, fill: { color: '1F4E79' } } }, { placeholder: { options: { name: 'title', type: 'title', x: 0.5, y: 0.3, w: 9, h: 1, fontSize: 44, color: '1F4E79' }, text: '' } }],
  });
  const s = p.addSlide({ masterName: 'M' });
  s.addText('Quarterly results', { placeholder: 'title' });
  s.addText([{ text: 'Revenue up ', options: { bold: true } }, { text: '12%', options: { color: 'C00000' } }], { x: 0.5, y: 1.5, w: 5, h: 1, fontFace: 'Calibri', fontSize: 20 });
  s.addText('Point one\nPoint two', { x: 0.5, y: 2.6, w: 5, h: 1, bullet: true, fontSize: 16 });
  s.addShape(p.ShapeType.ellipse, { x: 6, y: 1.5, w: 2, h: 2, fill: { color: 'FFC000' } });
  s.addShape(p.ShapeType.triangle, { x: 8.2, y: 1.5, w: 1, h: 1, fill: { color: '70AD47' }, rotate: 30 });
  s.addShape(p.ShapeType.cloud, { x: 8.2, y: 3, w: 1, h: 1, fill: { color: '5B9BD5' } });
  s.addTable([[{ text: 'Region' }, { text: 'Sales' }], [{ text: 'North' }, { text: '42' }]], { x: 0.5, y: 3.8, w: 4, colW: [2, 2] });
  s.addImage({ data: `image/png;base64,${png(40, 20, [200, 30, 30], { x: 20, y: 0, w: 20, h: 20, rgb: [30, 30, 200] }).toString('base64')}`, x: 6, y: 3.8, w: 1, h: 1, sizing: { type: 'crop', x: 0.5, y: 0, w: 1, h: 1 } });
  s.addNotes('Say the number slowly');
  const s2 = p.addSlide({ masterName: 'M' });
  s2.addText(options.secondTitle ?? 'Next steps', { placeholder: 'title' });
  let buf = (await p.write({ outputType: 'nodebuffer' })) as Buffer;
  // Splice a group of two boxes into slide 2, with its own child space (chOff/chExt half the size: children scale ×2).
  const zip = await JSZip.loadAsync(buf);
  const slide2 = await zip.file('ppt/slides/slide2.xml')!.async('string');
  const box = (id: number, x: number, color: string) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Box ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="0"/><a:ext cx="476250" cy="476250"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></p:spPr></p:sp>`;
  const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="90" name="Badge"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="952500" y="1905000"/><a:ext cx="1905000" cy="952500"/><a:chOff x="0" y="0"/><a:chExt cx="952500" cy="476250"/></a:xfrm></p:grpSpPr>${box(91, 0, 'FF0000')}${box(92, 476250, '00AA00')}</p:grpSp>`;
  zip.file('ppt/slides/slide2.xml', slide2.replace('</p:spTree>', `${group}</p:spTree>`));
  if (options.canva) {
    const app = (await zip.file('docProps/app.xml')?.async('string')) ?? '<Properties></Properties>';
    zip.file('docProps/app.xml', app.replace(/<Application>[^<]*<\/Application>/, '<Application>Canva</Application>'));
  }
  buf = await zip.generateAsync({ type: 'nodebuffer' });
  return buf;
}

function flat(elements: LayoutElement[]): LayoutElement[] {
  return elements.flatMap((e) => (e.type === 'group' ? [e, ...flat(e.children)] : [e]));
}

const SVG = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="210mm" height="297mm" viewBox="0 0 210 297" onload="alert(1)">
  <script>alert(2)</script>
  <g id="background" inkscape:label="Background"><rect width="210" height="297" fill="#102030"/></g>
  <g id="title"><text x="20" y="60" font-family="Helvetica Neue" font-size="24" fill="#ffffff">Night Market</text></g>
  <image x="20" y="100" width="40" height="20" xlink:href="data:image/png;base64,${png(4, 2, [255, 0, 0]).toString('base64')}"/>
  <image x="80" y="100" width="40" height="20" href="https://example.com/track.png"/>
  <foreignObject width="10" height="10"><div>x</div></foreignObject>
</svg>`;

describe('File import (add-design-file-import)', () => {
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-file-import-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('tells formats apart by their bytes', async () => {
    assert.strictEqual(await sniffDesignFile(Buffer.from('%PDF-1.7\n')), 'pdf');
    assert.strictEqual(await sniffDesignFile(png(2, 2, [0, 0, 0])), 'png');
    assert.strictEqual(await sniffDesignFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), 'jpeg');
    assert.strictEqual(await sniffDesignFile(Buffer.from(SVG)), 'svg');
    assert.strictEqual(await sniffDesignFile(Buffer.from('<!doctype html><html></html>')), 'html');
    assert.strictEqual(await sniffDesignFile(await fixtureDeck()), 'pptx');
    const docx = new JSZip();
    docx.file('word/document.xml', '<w:document/>');
    assert.strictEqual(await sniffDesignFile(await docx.generateAsync({ type: 'nodebuffer' })), 'docx');
    assert.strictEqual(await sniffDesignFile(Buffer.from('hello')), 'unknown');
    assert.deepStrictEqual(pictureSize(png(30, 12, [0, 0, 0])), { width: 30, height: 12 });
  });

  it('reads a PowerPoint: master shapes, placeholder title from the layout, runs, bullets, shapes, table, crop, notes and groups', async () => {
    const read = await readPptxLayout(await fixtureDeck());
    assert.strictEqual(read.width, 960);
    assert.strictEqual(read.height, 540);
    assert.strictEqual(read.pages.length, 2);
    const [s1, s2] = read.pages;
    const els = flat(s1!.elements);
    // The master's footer bar is drawn; its title placeholder prompt isn't.
    assert.ok(els.some((e) => e.type === 'box' && e.fill === '#1f4e79' && Math.round(e.y) === 499));
    const title = els.find((e) => e.type === 'text' && layoutText([e]) === 'Quarterly results');
    assert.ok(title && title.type === 'text');
    // No size or position of its own: 44 pt and the layout's box.
    assert.strictEqual(Math.round(title.paragraphs[0]!.runs[0]!.size!), Math.round((44 * 4) / 3));
    assert.deepStrictEqual([Math.round(title.x), Math.round(title.y)], [48, 29]);
    const revenue = els.find((e) => e.type === 'text' && layoutText([e]).startsWith('Revenue'));
    assert.ok(revenue && revenue.type === 'text');
    const runs = revenue.paragraphs[0]!.runs;
    assert.strictEqual(runs[0]!.weight, 700);
    assert.strictEqual(runs[1]!.color, '#c00000');
    assert.strictEqual(runs[0]!.family, 'Calibri');
    const bullets = els.find((e) => e.type === 'text' && layoutText([e]).includes('Point two'));
    assert.ok(bullets && bullets.type === 'text' && bullets.paragraphs.every((p) => p.bullet));
    assert.ok(els.some((e) => e.type === 'box' && e.ellipse && e.fill === '#ffc000'));
    const tri = els.find((e) => e.type === 'svg' && e.markup.includes('polygon'));
    assert.strictEqual(tri?.rotation, 30);
    assert.ok(els.some((e) => e.type === 'flattened' && e.why.includes('cloud')));
    const table = els.find((e) => e.type === 'table');
    assert.ok(table && table.type === 'table' && table.rows.length === 2 && layoutText([table]).includes('North'));
    const pic = els.find((e) => e.type === 'picture');
    assert.ok(pic && pic.type === 'picture' && pic.src.startsWith('assets/'));
    assert.ok(read.media.some((m) => m.file === pic.src));
    assert.strictEqual(s1!.notes, 'Say the number slowly');
    // The group: its box on the slide, children scaled ×2 from its child space.
    const group = s2!.elements.find((e) => e.type === 'group');
    assert.ok(group && group.type === 'group');
    assert.strictEqual(group.name, 'Badge');
    assert.deepStrictEqual([group.x, group.y, group.w, group.h], [100, 200, 200, 100]);
    assert.deepStrictEqual(group.children.map((c) => [c.x, c.w]), [[0, 100], [100, 100]]);
  });

  it('renders the layout: text, crop, group and notes', async () => {
    const read = await readPptxLayout(await fixtureDeck());
    const ctx = { pageNumber: 1, findings: [], usedFamilies: new Set<string>(), substitutions: new Map<string, string>() };
    const body = renderLayoutPage(read.pages[0]!, ctx);
    assert.match(body, /data-od-import-page="1"/);
    assert.match(body, /Quarterly results/);
    assert.match(body, /<aside class="notes" hidden>Say the number slowly<\/aside>/);
    assert.match(body, /overflow:hidden"><img src="assets\//);
    // Calibri gets its metric-compatible stand-in.
    assert.strictEqual(ctx.substitutions.get('Calibri'), 'Carlito');
    assert.ok(ctx.usedFamilies.has('Carlito'));
    assert.ok(ctx.findings.some((f: { check: string }) => f.check === 'import-flattened'));
  });

  it('imports a PowerPoint as one deck, records the origin, and reports changes on re-import', async () => {
    await fs.writeFile(path.join(root, 'review.pptx'), await fixtureDeck());
    const first = await importDesignFile({ workspaceRoot: root, path: 'review.pptx', now: new Date('2026-12-09T00:00:00Z') });
    assert.ok(first.ok && first.kind === 'imported');
    assert.strictEqual(first.deck, true);
    assert.strictEqual(first.title, 'Quarterly review');
    assert.deepStrictEqual(first.pages.map((p) => p.status), ['new', 'new']);
    const entry = first.pages[0]!.entryPath;
    assert.strictEqual(entry, '.open-design/imports/file-review/deck.html');
    const html = await fs.readFile(path.join(root, entry), 'utf8');
    assert.strictEqual((html.match(/class="od-import-page slide"/g) ?? []).length, 2);
    const art = await readArtifact({ workspaceRoot: root, entryPath: entry });
    const origin = (art!.manifest!.metadata as { origin: Record<string, unknown> }).origin;
    assert.strictEqual(origin.kind, 'file');
    assert.strictEqual(origin.format, 'pptx');
    assert.strictEqual(origin.file, 'review.pptx');
    assert.strictEqual(typeof origin.sha256, 'string');
    assert.strictEqual((origin.pageHashes as string[]).length, 2);
    assert.ok(first.findings.some((f) => f.check === 'import-reference'));
    const text = formatDesignFileImportResult(first);
    assert.match(text, /as one deck \(2 slides\)/);
    assert.match(text, /Calibri → Carlito/);

    const again = await importDesignFile({ workspaceRoot: root, path: 'review.pptx' });
    assert.ok(again.ok && again.kind === 'imported');
    assert.deepStrictEqual(again.pages.map((p) => p.status), ['unchanged', 'unchanged']);
    await fs.writeFile(path.join(root, 'review.pptx'), await fixtureDeck({ secondTitle: 'Next steps (v2)' }));
    const changed = await importDesignFile({ workspaceRoot: root, path: 'review.pptx' });
    assert.ok(changed.ok && changed.kind === 'imported');
    assert.deepStrictEqual(changed.pages.map((p) => p.status), ['unchanged', 'changed']);
  });

  it('asks about Canva photos for a Canva download and turns on the licence guard', async () => {
    await fs.writeFile(path.join(root, 'canva.pptx'), await fixtureDeck({ canva: true }));
    const first = await importDesignFile({ workspaceRoot: root, path: 'canva.pptx', asDeck: false });
    assert.ok(first.ok && first.kind === 'imported');
    assert.strictEqual(first.canvaFile, true);
    assert.strictEqual(first.askCanvaPhotos, true);
    assert.ok(first.collectionId);
    assert.match(formatDesignFileImportResult(first), /usesCanvaPhotos/);
    const answered = await importDesignFile({ workspaceRoot: root, path: 'canva.pptx', asDeck: false, usesCanvaPhotos: true });
    assert.ok(answered.ok && answered.kind === 'imported');
    assert.strictEqual(answered.askCanvaPhotos, false);
    const art = await readArtifact({ workspaceRoot: root, entryPath: answered.pages[0]!.entryPath });
    assert.strictEqual((art!.manifest!.metadata as { origin: { kind: string } }).origin.kind, 'canva-file');
    assert.deepStrictEqual(canvaStockMediaOf(art!.manifest), ['canva-file']);
  });

  it('asks about ownership before a template, and records the answer', async () => {
    await fs.writeFile(path.join(root, 'review.pptx'), await fixtureDeck());
    const r = await importDesignFile({ workspaceRoot: root, path: 'review.pptx', asDeck: false });
    assert.ok(r.ok && r.kind === 'imported');
    const entry = r.pages[0]!.entryPath;
    const html = await fs.readFile(path.join(root, entry), 'utf8');
    await fs.writeFile(path.join(root, entry), html.replace('Quarterly results', '<span data-od-field="title">Quarterly results</span>'));
    const refused = await saveTemplate({ workspaceRoot: root, entryPath: entry });
    assert.ok(!refused.ok && refused.error === FILE_OWNERSHIP_QUESTION);
    assert.match(await recordFileOwnership({ workspaceRoot: root, entryPath: entry, ownership: 'maybe' }), /must be one of/);
    assert.match(await recordFileOwnership({ workspaceRoot: root, entryPath: entry, ownership: 'own' }), /Recorded/);
    const art = await readArtifact({ workspaceRoot: root, entryPath: entry });
    assert.strictEqual(fileOriginOf(art!.manifest).ownership, 'own');
    const saved = await saveTemplate({ workspaceRoot: root, entryPath: entry });
    assert.ok(saved.ok);
    // Re-importing keeps the answer.
    await importDesignFile({ workspaceRoot: root, path: 'review.pptx', asDeck: false });
    assert.strictEqual(fileOriginOf((await readArtifact({ workspaceRoot: root, entryPath: entry }))!.manifest).ownership, 'own');
  });

  it('cleans an SVG, keeps its text, names its groups and moves pictures to assets', async () => {
    const read = readSvgLayout(SVG);
    assert.strictEqual(Math.round(read.width), 794);
    assert.strictEqual(Math.round(read.height), 1123);
    const el = read.page.elements[0]!;
    assert.ok(el.type === 'svg');
    assert.doesNotMatch(el.markup, /<script|onload|foreignObject|example\.com/);
    assert.match(el.markup, /<text[^>]*>Night Market<\/text>/);
    assert.match(el.markup, /data-od-name="Background"/);
    assert.match(el.markup, /data-od-id="svg-title"/);
    assert.match(el.markup, /href="assets\/svg-picture-1\.png"/);
    assert.strictEqual(read.files.length, 1);
    assert.strictEqual(read.substitutions.get('Helvetica Neue'), 'Inter');
    const cleaned = read.findings.find((f) => f.check === 'import-svg-cleaned');
    assert.ok(cleaned && /a script/.test(cleaned.message) && /event handlers/.test(cleaned.message));
    const outlined = readSvgLayout(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${'<path d="M0 0L1 1"/>'.repeat(25)}</svg>`);
    assert.ok(outlined.findings.some((f) => f.check === 'import-outlined-text'));
  });

  it('regroups PDF text items into lines and paragraphs', () => {
    const item = (str: string, x: number, y: number, extra: Partial<PdfTextItem> = {}): PdfTextItem => ({ str, x, y, size: 20, width: str.length * 10, angle: 0, ascent: 0.9, descent: 0.2, eol: false, font: 'ABCDEF+OpenSans-Bold', bold: false, italic: false, generic: 'sans-serif', color: '#fefefe', ...extra });
    const lines = groupLines([item('Saturday', 40, 100), item('14 June', 125, 100), item('Town square', 40, 124), item('Elsewhere', 400, 400, { size: 12 })]);
    assert.strictEqual(lines.length, 3);
    assert.strictEqual(lines[0]!.runs.map((r) => r.text).join(''), 'Saturday 14 June');
    assert.strictEqual(lines[0]!.runs[0]!.color, '#ffffff');
    assert.strictEqual(lines[0]!.family, 'Open Sans Bold');
    const blocks = groupParagraphs(lines);
    assert.strictEqual(blocks.length, 2);
    assert.strictEqual(blocks[0]!.lines.length, 2);
    assert.strictEqual(pdfFontFamily('XYZABC+ArialMT,Bold'), 'Arial Bold');
  });

  it('makes a picture a two-step rebuild and keeps the agent\'s page safe', async () => {
    await fs.writeFile(path.join(root, 'poster.png'), png(400, 600, [240, 230, 200]));
    const first = await importDesignFile({ workspaceRoot: root, path: 'poster.png' });
    assert.ok(first.ok && first.kind === 'imported');
    assert.strictEqual(first.pages.length, 0);
    assert.strictEqual(first.pending.length, 1);
    assert.deepStrictEqual([first.pending[0]!.width, first.pending[0]!.height], [400, 600]);
    const text = formatDesignFileImportResult(first, [], { callArgs: 'path "poster.png"' });
    assert.match(text, /Status: needs-visual-rebuild/);
    assert.match(text, /rebuilds/);
    await fs.access(path.join(root, first.pending[0]!.reference));
    const accepted = acceptRebuildHtml('<html><head></head><body><h1>Hi</h1><script>x()</script><img src="https://x.test/a.png"></body></html>', { number: 1, width: 400, height: 600, title: 'Poster' });
    assert.match(accepted.html, /data-od-import-page="1"/);
    assert.match(accepted.html, /width:400px;height:600px/);
    assert.doesNotMatch(accepted.html, /<script|x\.test/);
    assert.strictEqual(accepted.notes.length, 3);
  });

  it('hands HTML to the Claude page import and refuses Word files', async () => {
    await fs.writeFile(path.join(root, 'page.pdf'), '<!doctype html><html><body>hi</body></html>');
    const html = await importDesignFile({ workspaceRoot: root, path: 'page.pdf' });
    assert.ok(html.ok && html.kind === 'handoff' && html.path === 'page.pdf');
    const docx = new JSZip();
    docx.file('word/document.xml', '<w:document/>');
    await fs.writeFile(path.join(root, 'letter.docx'), await docx.generateAsync({ type: 'nodebuffer' }));
    const refused = await importDesignFile({ workspaceRoot: root, path: 'letter.docx' });
    assert.ok(!refused.ok && /Save it as PDF/.test(refused.error));
    const outside = await importDesignFile({ workspaceRoot: root, path: '../x.pdf' });
    assert.ok(!outside.ok && /outside the workspace/.test(outside.error));
    const canvaLink = await importDesignFile({ workspaceRoot: root, fileUrl: 'https://www.canva.com/design/DAHXIhXhUfw/view' });
    assert.ok(!canvaLink.ok && /import_feima_design_canva_design/.test(canvaLink.error));
  });
});

describe('File import in a browser (add-design-file-import)', function () {
  this.timeout(120000);
  let root: string;
  before(async function () {
    if (!(await findBrowser()).ok) this.skip();
  });
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-file-import-b-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  async function printPdf(html: string, size: { width: string; height: string }): Promise<Buffer> {
    const browser = await findBrowser();
    const headless = await openHeadlessBrowser({ executablePath: browser.ok ? browser.executablePath : undefined });
    try {
      const page = await headless.browser.newPage();
      await page.setContent(html);
      return Buffer.from(await page.pdf({ ...size, printBackground: true }));
    } finally {
      await headless.close();
    }
  }

  it('rebuilds a born-digital PDF flyer with real text and checks it against the page', async () => {
    const pdf = await printPdf(
      '<html><body style="margin:0;font-family:Arial"><div style="background:#1f4e79;color:#fff;padding:40px"><h1 style="margin:0;font-size:48px">Summer Market</h1><p style="font-size:20px">Saturday 14 June<br>Town square</p></div><div style="padding:40px"><svg width="200" height="100"><rect width="200" height="100" rx="20" fill="#ffc000"/></svg></div></body></html>',
      { width: '148mm', height: '210mm' },
    );
    await fs.writeFile(path.join(root, 'flyer.pdf'), pdf);
    const r = await importDesignFile({ workspaceRoot: root, path: 'flyer.pdf' });
    assert.ok(r.ok && r.kind === 'imported', JSON.stringify(r));
    assert.strictEqual(r.pages.length, 1);
    const p = r.pages[0]!;
    assert.strictEqual(Math.round(p.width), 560);
    const html = await fs.readFile(path.join(root, p.entryPath), 'utf8');
    assert.match(html, />Summer Market</);
    assert.match(html, /Saturday 14 June<\/span><br><span[^>]*>Town square/);
    assert.match(html, /color:#ffffff/);
    assert.match(html, /Arimo/);
    assert.ok(p.referencePng);
    const fidelity = await checkImportFidelity(root, r.pages, { labels: r.fidelityLabels });
    const f = fidelity.find((x) => x.check === 'import-fidelity');
    assert.ok(f, JSON.stringify(fidelity));
    const pct = Number(/(\d+)% of the page matches/.exec(f.message)?.[1]);
    assert.ok(pct >= 85, f.message);
  });

  it('sends a scanned PDF page to the picture route, then writes the agent\'s rebuild with its crop', async () => {
    const photo = png(200, 120, [200, 60, 60], { x: 0, y: 60, w: 200, h: 60, rgb: [40, 40, 160] }).toString('base64');
    const pdf = await printPdf(`<html><body style="margin:0"><img src="data:image/png;base64,${photo}" style="display:block;width:100%"></body></html>`, { width: '100mm', height: '60mm' });
    await fs.writeFile(path.join(root, 'scan.pdf'), pdf);
    const first = await importDesignFile({ workspaceRoot: root, path: 'scan.pdf' });
    assert.ok(first.ok && first.kind === 'imported');
    assert.strictEqual(first.pending.length, 1);
    assert.strictEqual(first.pending[0]!.why, 'scan');
    const { width, height } = first.pending[0]!;
    const page = `<!doctype html><html><head></head><body><div class="od-import-page" data-od-import-page="1" style="background:#c83c3c"><img src="assets/lower.png" style="position:absolute;left:0;top:${height / 2}px;width:${width}px;height:${height / 2}px"></div></body></html>`;
    const second = await importDesignFile({ workspaceRoot: root, path: 'scan.pdf', rebuilds: [{ page: 1, html: page, crops: [{ name: 'lower', x: 0, y: height / 2, w: width, h: height / 2 }] }] });
    assert.ok(second.ok && second.kind === 'imported');
    assert.strictEqual(second.pending.length, 0);
    assert.deepStrictEqual(second.approximatePages, [1]);
    const crop = PNG.sync.read(await fs.readFile(path.join(root, second.dir, 'assets/lower.png')));
    assert.ok(crop.width > 10 && crop.data[2]! > crop.data[0]!, 'the crop is the blue half');
    const art = await readArtifact({ workspaceRoot: root, entryPath: second.pages[0]!.entryPath });
    assert.strictEqual((art!.manifest!.metadata as { origin: { approximate: boolean } }).origin.approximate, true);
    assert.match(formatDesignFileImportResult(second), /reconstruction/);
    const fidelity = await checkImportFidelity(root, second.pages, { labels: second.fidelityLabels });
    assert.ok(fidelity.some((f) => f.check === 'import-fidelity' && /matches the PDF page/.test(f.message)), JSON.stringify(fidelity));
  });

  it('renders an SVG for its reference and matches it closely', async () => {
    await fs.writeFile(path.join(root, 'poster.svg'), SVG);
    const r = await importDesignFile({ workspaceRoot: root, path: 'poster.svg' });
    assert.ok(r.ok && r.kind === 'imported');
    const fidelity = await checkImportFidelity(root, r.pages, { labels: r.fidelityLabels });
    const pct = Number(/(\d+)% of the page matches/.exec(fidelity[0]?.message ?? '')?.[1]);
    assert.ok(pct >= 90, fidelity[0]?.message);
  });

  it('converts a JPEG for the picture route', async () => {
    // A tiny real JPEG made by the browser.
    const browser = await findBrowser();
    const headless = await openHeadlessBrowser({ executablePath: browser.ok ? browser.executablePath : undefined });
    let jpeg: Buffer;
    try {
      const page = await headless.browser.newPage();
      await page.setViewport({ width: 120, height: 80 });
      await page.setContent('<body style="margin:0;background:#336699"></body>');
      jpeg = Buffer.from(await page.screenshot({ type: 'jpeg' }));
    } finally {
      await headless.close();
    }
    await fs.writeFile(path.join(root, 'photo.png'), jpeg);
    const r = await importDesignFile({ workspaceRoot: root, path: 'photo.png' });
    assert.ok(r.ok && r.kind === 'imported');
    assert.ok(r.findings.some((f) => f.check === 'import-name-mismatch'));
    assert.deepStrictEqual([r.pending[0]!.width, r.pending[0]!.height], [120, 80]);
    const ref = PNG.sync.read(await fs.readFile(path.join(root, r.pending[0]!.reference)));
    assert.strictEqual(ref.width, 120);
  });
});
