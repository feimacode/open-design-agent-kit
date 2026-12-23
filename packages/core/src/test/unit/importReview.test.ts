// Import review (openspec add-import-diff-review): source values kept on
// every import, measured differences with fingerprints, decisions (accept,
// snap, fix, use the real font) that reopen when the element changes,
// profiles, and the strict print gate.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as PptxGenJSModule from 'pptxgenjs';
import { resolvePptxConstructor } from '../../export/deck/assemble';
import { findBrowser, openHeadlessBrowser } from '../../export/browserDiscovery';
import { importDesignFile } from '../../import/designFile';
import { exportArtifact } from '../../export/exportArtifact';
import { readDesignFacts } from '../../preview/views/facts';
import { availableViews } from '../../preview/views/registry';
import {
  acceptedDifferencesLine,
  compareImportPage,
  defaultImportProfile,
  importReviewGate,
  REVIEW_PROFILES,
  reviewImport,
  reviewRevision,
  snapDifference,
  useRealFont,
  type ImportDifference,
} from '../../import/importReview';
import { canvaSourceElements, pictureSourceElements, readImportSource, type SourcePage } from '../../import/importSource';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';

async function flyerDeck(): Promise<Buffer> {
  const Ctor = resolvePptxConstructor(PptxGenJSModule);
  const p = new Ctor();
  p.layout = 'LAYOUT_16x9';
  const s = p.addSlide();
  s.background = { color: 'FFFFFF' };
  s.addText('Summer Market', { x: 0.5, y: 0.4, w: 9, h: 1, fontFace: 'Calibri', fontSize: 40, color: '1F4E79', align: 'center' });
  s.addText('Saturday 14 June', { x: 0.5, y: 1.6, w: 9, h: 0.6, fontFace: 'Arial', fontSize: 20, color: '333333' });
  s.addShape(p.ShapeType.rect, { x: 0.5, y: 3, w: 2, h: 1, fill: { color: 'FFC000' } });
  return (await p.write({ outputType: 'nodebuffer' })) as Buffer;
}

const page = (elements: SourcePage['elements']): SourcePage => ({ page: 1, entryPath: 'a.html', index: 0, width: 600, height: 400, elements });

describe('Import review (add-import-diff-review)', () => {
  it('lists a letter-spacing drift with both values, and leaves a small offset alone under loose', () => {
    const p = page([{ id: 'h', selector: '[data-canva-id="h"]', label: '"Summer"', box: { x: 10, y: 10, w: 300, h: 60 }, style: { family: 'Poppins', size: 50, letterSpacing: 6, align: 'center', color: '#112233' } }]);
    const measured = [{ id: 'h', found: true, box: { x: 13, y: 10, w: 300, h: 60 }, style: { family: 'Poppins', size: 50, weight: 400, letterSpacing: 4, align: 'left', color: '#112233' } }];
    const loose = compareImportPage(p, measured, REVIEW_PROFILES.loose);
    const ls = loose.drafts.find((d) => d.property === 'letter-spacing')!;
    assert.strictEqual(ls.original, '0.12em (6 px)');
    assert.strictEqual(ls.rebuilt, '0.08em (4 px)');
    assert.ok(loose.drafts.some((d) => d.property === 'alignment' && d.original === 'center' && d.rebuilt === 'left'));
    assert.ok(!loose.drafts.some((d) => d.property === 'position'), 'a 3 px offset is within loose');
    const strict = compareImportPage(p, measured, REVIEW_PROFILES.strict);
    assert.ok(strict.drafts.some((d) => d.property === 'position' && d.drift === '+3, +0 px'));
  });

  it('counts a font stand-in only under strict, and a missing element always', () => {
    const p = page([
      { id: 'a', selector: '#a', label: 'a', box: { x: 0, y: 0, w: 10, h: 10 }, style: { family: 'Brand Sans', standIn: 'Inter' } },
      { id: 'b', selector: '#b', label: 'b', box: { x: 0, y: 0, w: 10, h: 10 } },
    ]);
    const m = [{ id: 'a', found: true, box: { x: 0, y: 0, w: 10, h: 10 }, style: { family: 'Inter', size: 12, weight: 400, letterSpacing: 0, align: 'left', color: '#000000' } }, { id: 'b', found: false }];
    assert.deepStrictEqual(compareImportPage(p, m, REVIEW_PROFILES.loose).drafts.map((d) => d.property), ['missing']);
    assert.deepStrictEqual(compareImportPage(p, m, REVIEW_PROFILES.strict).drafts.map((d) => d.property), ['font', 'missing']);
  });

  it('snaps alignment, position and letter-spacing back to the source values', () => {
    const html = '<html><head></head><body><div data-od-import-page="1" style="position:relative"><div data-od-import-id="t" style="position:absolute;left:12px;top:20px;width:100px;height:30px"><p style="margin:0;text-align:left"><span style="letter-spacing:4px">Hi</span></p></div></div></body></html>';
    const d = (property: ImportDifference['property'], to: ImportDifference['to'], from: ImportDifference['from']): ImportDifference => ({ n: 1, fingerprint: 'x', page: 1, index: 0, element: 't', selector: '[data-od-import-id="t"]', label: 't', property, original: '', rebuilt: '', drift: '', box: { x: 0, y: 0, w: 0, h: 0 }, snap: true, to, from, open: true });
    let out = snapDifference(html, d('alignment', 'center', 'left'));
    assert.ok('html' in out);
    assert.match(out.html, /<p style="margin:0;text-align:center">/);
    out = snapDifference(out.html, d('position', [10, 20], [12, 23]));
    assert.ok('html' in out);
    assert.match(out.html, /left:10px;top:17px/);
    out = snapDifference(out.html, d('letter-spacing', 6, 4));
    assert.ok('html' in out);
    assert.match(out.html, /<span style="letter-spacing:6px">/);
    assert.ok('error' in snapDifference(html, { ...d('pixels', undefined, undefined), snap: false }));
  });

  it('loads the real font and drops the stand-in', () => {
    const html = `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Carlito:wght@400;700&amp;display=swap"></head><body><span style="font-family:'Carlito', sans-serif;font-size:20px">Hi</span></body></html>`;
    const out = useRealFont(html, { family: 'Calibri', standIn: 'Carlito', url: 'assets/fonts/calibri.ttf', ext: '.ttf' });
    assert.match(out, /font-family:'Calibri', sans-serif/);
    assert.match(out, /@font-face\{font-family:'Calibri';src:url\('assets\/fonts\/calibri\.ttf'\) format\('truetype'\)/);
    assert.doesNotMatch(out, /Carlito/);
  });

  it('defaults print and brand work to strict, and gates print exports on open differences', () => {
    assert.strictEqual(defaultImportProfile({ format: 'a3' }), 'strict');
    assert.strictEqual(defaultImportProfile({ format: 'instagram-portrait' }), 'loose');
    assert.strictEqual(defaultImportProfile({ brand: true }), 'strict');
    const html = '<html></html>';
    const origin = { kind: 'file', format: 'pdf' };
    assert.strictEqual(importReviewGate({ origin }, html), undefined, 'loose imports export');
    assert.match(importReviewGate({ origin, format: 'a3' }, html)!, /hasn't been reviewed/);
    const diff = { n: 1, fingerprint: 'f', label: '"Title"', property: 'font', original: 'Brand Sans', rebuilt: 'Inter', open: true, decision: undefined };
    const record = { profile: 'strict', reviewedAt: '2026-12-23T00:00:00Z', revision: reviewRevision(html), open: 1, decisions: {}, differences: [diff], pictures: [] };
    assert.match(importReviewGate({ origin, format: 'a3', importReview: record }, html)!, /1 open difference: #1 "Title" font \(Brand Sans → Inter\)/);
    const closed = { ...record, open: 0, differences: [{ ...diff, open: false, decision: 'accepted' }] };
    assert.strictEqual(importReviewGate({ origin, format: 'a3', importReview: closed }, html), undefined);
    assert.match(importReviewGate({ origin, format: 'a3', importReview: closed }, '<html>changed</html>')!, /changed since its import review/);
    assert.match(acceptedDifferencesLine({ importReview: closed })!, /accepted 1 difference from the original: "Title" font Brand Sans → Inter/);
    assert.strictEqual(importReviewGate({ format: 'a3' }, html), undefined, 'designs made in the kit are not gated');
  });

  it('keeps Canva source values: font asked for, stand-in, letter-spacing in px', () => {
    const els = canvaSourceElements([{ id: 'h', type: 'text', top: 5, left: 6, width: 300, height: 80, textRegions: [{ characters: 'Hello', formatting: { fontRef: 'F1', fontSize: 50, letterSpacing: 0.12, textAlign: 'center', color: '#ff0000' } }] }], new Map([['F1', { original: 'Canva Sans', family: 'Inter' }]]));
    assert.deepStrictEqual(els[0]!.style, { family: 'Canva Sans', standIn: 'Inter', size: 50, letterSpacing: 6, align: 'center', color: '#ff0000' });
    assert.strictEqual(els[0]!.box.x, 6);
  });

  it('marks values read off a picture as estimates', () => {
    const els = pictureSourceElements('<div data-od-import-page="1"><div data-od-id="title" style="position:absolute;left:10px;top:20px;width:200px;height:40px;font-size:32px;color:#fff">Sale</div></div>');
    assert.strictEqual(els.length, 1);
    assert.strictEqual(els[0]!.estimate, true);
    assert.strictEqual(els[0]!.style?.size, 32);
  });

  it('records source values when a PowerPoint is imported', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-review-src-'));
    try {
      await fs.writeFile(path.join(root, 'flyer.pptx'), await flyerDeck());
      const r = await importDesignFile({ workspaceRoot: root, path: 'flyer.pptx' });
      assert.ok(r.ok && r.kind === 'imported');
      const src = await readImportSource(root, r.pages[0]!.entryPath);
      assert.ok(src);
      assert.strictEqual(src.route, 'pptx');
      const title = src.pages[0]!.elements.find((e) => e.label === '"Summer Market"');
      assert.ok(title, JSON.stringify(src.pages[0]!.elements.map((e) => e.label)));
      assert.strictEqual(title.style?.family, 'Calibri');
      assert.strictEqual(title.style?.standIn, 'Carlito');
      assert.strictEqual(title.style?.align, 'center');
      assert.strictEqual(title.style?.color, '#1f4e79');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe('Import review in a browser (add-import-diff-review)', function () {
  this.timeout(120000);
  let root: string;
  before(async function () {
    if (!(await findBrowser()).ok) this.skip();
  });
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-review-b-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('reviews, snaps, accepts, reopens on change and gates strict print exports', async () => {
    await fs.writeFile(path.join(root, 'flyer.pptx'), await flyerDeck());
    const r = await importDesignFile({ workspaceRoot: root, path: 'flyer.pptx' });
    assert.ok(r.ok && r.kind === 'imported');
    const entry = r.pages[0]!.entryPath;
    const abs = path.join(root, entry);
    // Drift the date line by 12 px and the title's alignment, as a hand edit would.
    let html = await fs.readFile(abs, 'utf8');
    const src = (await readImportSource(root, entry))!;
    const date = src.pages[0]!.elements.find((e) => e.label === '"Saturday 14 June"')!;
    const title = src.pages[0]!.elements.find((e) => e.label === '"Summer Market"')!;
    html = html.replace(new RegExp(`(data-od-import-id="${date.id}"[^>]*?left:)([\\d.]+)px`), (_, a, v) => `${a}${Number(v) + 12}px`);
    html = html.replace(/text-align:center/, 'text-align:left');
    await fs.writeFile(abs, html);

    const first = await reviewImport({ workspaceRoot: root, entryPath: entry, profile: 'strict' });
    assert.ok(first.ok, JSON.stringify(first));
    const font = first.differences.find((d) => d.property === 'font' && d.element === title.id);
    assert.ok(font && font.original === 'Calibri' && font.rebuilt === 'Carlito', first.text);
    const pos = first.differences.find((d) => d.property === 'position' && d.element === date.id);
    if (process.env.OD_REVIEW_KEEP) await fs.cp(path.dirname(abs), process.env.OD_REVIEW_KEEP, { recursive: true });
    assert.ok(pos && /\+12, \+0 px/.test(pos.drift), first.text);
    const align = first.differences.find((d) => d.property === 'alignment' && d.element === title.id);
    assert.ok(align, first.text);
    assert.match(first.text, /Font stand-ins first: Calibri → Carlito/);
    assert.ok(first.pictures.length === 1);
    await fs.access(path.join(root, first.pictures[0]!.sideBySide));
    await fs.access(path.join(root, first.pictures[0]!.heatmap));

    // The gate: the design gets a print format, so print exports wait.
    const art = (await readArtifact({ workspaceRoot: root, entryPath: entry }))!;
    const gate = importReviewGate(art.manifest!.metadata, art.entryContent);
    assert.match(gate!, /open difference/);

    // Snap the alignment and the position, accept the font and everything else.
    const rest = first.differences.filter((d) => d !== pos && d !== align);
    const second = await reviewImport({ workspaceRoot: root, entryPath: entry, decisions: [{ fingerprint: pos.fingerprint, action: 'snap' }, { fingerprint: align.fingerprint, action: 'snap' }, ...rest.map((d) => ({ fingerprint: d.fingerprint, action: 'accept' as const }))] });
    assert.ok(second.ok, JSON.stringify(second));
    assert.strictEqual(second.profile, 'strict', 'the chosen profile is kept');
    assert.ok(!second.differences.some((d) => d.element === date.id && d.property === 'position'), second.text);
    assert.ok(!second.differences.some((d) => d.property === 'alignment' && d.element === title.id), second.text);
    assert.strictEqual(second.open.length, 0, second.text);
    const after = (await readArtifact({ workspaceRoot: root, entryPath: entry }))!;
    assert.strictEqual(importReviewGate(after.manifest!.metadata, after.entryContent), undefined);
    assert.match(acceptedDifferencesLine(after.manifest!.metadata)!, /Calibri → Carlito/);

    // Move the title: its accepted font stays accepted, but the move is a new, open difference.
    const moved = after.entryContent.replace(new RegExp(`(data-od-import-id="${title.id}"[^>]*?top:)([\\d.]+)px`), (_, a, v) => `${a}${Number(v) + 9}px`);
    await fs.writeFile(abs, moved);
    assert.match(importReviewGate(after.manifest!.metadata, moved)!, /changed since/);
    const third = await reviewImport({ workspaceRoot: root, entryPath: entry });
    assert.ok(third.ok);
    assert.ok(third.open.some((d) => d.element === title.id && d.property === 'position'), third.text);
    assert.ok(third.differences.some((d) => d.property === 'font' && d.decision === 'accepted'), third.text);
  });

  it('uses the real font the person supplies and closes the stand-in', async () => {
    await fs.writeFile(path.join(root, 'flyer.pptx'), await flyerDeck());
    const r = await importDesignFile({ workspaceRoot: root, path: 'flyer.pptx' });
    assert.ok(r.ok && r.kind === 'imported');
    const entry = r.pages[0]!.entryPath;
    const first = await reviewImport({ workspaceRoot: root, entryPath: entry, profile: 'strict' });
    assert.ok(first.ok);
    const font = first.differences.find((d) => d.property === 'font' && d.original === 'Calibri')!;
    assert.ok(font, first.text);
    // Any real font file stands for the person's: copy one the browser can load.
    const dir = path.dirname(path.join(root, entry));
    await fs.mkdir(path.join(dir, 'assets', 'fonts'), { recursive: true });
    const fontFile = await findTtf();
    if (!fontFile) return;
    await fs.copyFile(fontFile, path.join(dir, 'assets', 'fonts', 'calibri.ttf'));
    const second = await reviewImport({ workspaceRoot: root, entryPath: entry, decisions: [{ fingerprint: font.fingerprint, action: 'use-font', fontFile: 'assets/fonts/calibri.ttf' }] });
    assert.ok(second.ok, JSON.stringify(second));
    assert.ok(!second.differences.some((d) => d.property === 'font' && d.original === 'Calibri'), second.text);
    const html = await fs.readFile(path.join(root, entry), 'utf8');
    assert.match(html, /@font-face\{font-family:'Calibri'/);
    const meta = (await readArtifact({ workspaceRoot: root, entryPath: entry }))!.manifest!.metadata as { fonts?: string[] };
    assert.ok(!(meta.fonts ?? []).includes('Calibri'));
  });

  it('reviews a PDF flyer against its page picture and draws the original beside the rebuild', async () => {
    const browser = await findBrowser();
    const headless = await openHeadlessBrowser({ executablePath: browser.ok ? browser.executablePath : undefined });
    let pdf: Buffer;
    try {
      const tab = await headless.browser.newPage();
      await tab.setContent('<html><body style="margin:0;font-family:Arial"><div style="background:#1f4e79;color:#fff;padding:40px"><h1 style="margin:0;font-size:48px">Summer Market</h1><p style="font-size:20px">Saturday 14 June</p></div></body></html>');
      pdf = Buffer.from(await tab.pdf({ width: '148mm', height: '210mm', printBackground: true }));
    } finally {
      await headless.close();
    }
    await fs.writeFile(path.join(root, 'flyer.pdf'), pdf);
    const r = await importDesignFile({ workspaceRoot: root, path: 'flyer.pdf' });
    assert.ok(r.ok && r.kind === 'imported');
    const src = (await readImportSource(root, r.pages[0]!.entryPath))!;
    assert.strictEqual(src.route, 'pdf');
    assert.ok(src.pages[0]!.reference);
    const review = await reviewImport({ workspaceRoot: root, entryPath: r.pages[0]!.entryPath });
    assert.ok(review.ok, JSON.stringify(review));
    assert.strictEqual(review.profile, 'loose');
    assert.ok(!review.differences.some((d) => d.property === 'font'), 'loose leaves stand-ins out');
    assert.ok(review.pictures[0]);
    // The Original overlay is a view of the design: offered, and drawn without touching it.
    const facts = (await readDesignFacts(root, r.pages[0]!.entryPath))!;
    assert.ok(facts.original && facts.original.heatmap);
    assert.deepStrictEqual(availableViews(facts).filter((v) => v.id.startsWith('original:')).map((v) => v.id), ['original:side', 'original:onion', 'original:swipe', 'original:heatmap']);
    const before = await fs.readFile(path.join(root, r.pages[0]!.entryPath), 'utf8');
    for (const view of ['original:side', 'original:heatmap']) {
      const shot = await exportArtifact({ workspaceRoot: root, entryPath: r.pages[0]!.entryPath, format: 'png', view });
      assert.ok(shot.ok, JSON.stringify(shot));
      if (process.env.OD_REVIEW_KEEP) await fs.cp(path.join(root, shot.files[0]!.path), path.join(process.env.OD_REVIEW_KEEP, `${view.replace(':', '-')}.png`));
    }
    assert.strictEqual(await fs.readFile(path.join(root, r.pages[0]!.entryPath), 'utf8'), before);
  });

  it('refuses a design that was not imported', async () => {
    await fs.mkdir(path.join(root, 'd'), { recursive: true });
    await fs.writeFile(path.join(root, 'd/a.html'), '<html><body>x</body></html>');
    await writeArtifactManifest({ workspaceRoot: root, entryPath: 'd/a.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'A' } as never });
    const r = await reviewImport({ workspaceRoot: root, entryPath: 'd/a.html' });
    assert.ok(!r.ok && r.code === 'not-imported');
  });
});

async function findTtf(): Promise<string | undefined> {
  for (const dir of ['/usr/share/fonts/truetype/dejavu', '/usr/share/fonts/truetype/liberation', '/usr/share/fonts/truetype', '/usr/share/fonts', '/System/Library/Fonts', 'C:\\Windows\\Fonts']) {
    const names = await fs.readdir(dir).catch(() => [] as string[]);
    const f = names.find((n) => /\.ttf$/i.test(n));
    if (f) return path.join(dir, f);
  }
  return undefined;
}
