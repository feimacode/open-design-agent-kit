import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { proofreadText, visibleText, weekdayMismatches } from '../../poster/proofread';
import { proofPrint, proofRevision, proofStatusLine, readProofRecord } from '../../poster/proof';
import { buildProofPdf } from '../../poster/proofPdf';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';

const ENTRY = '.open-design/poster/poster.html';

async function workspace(html: string, metadata: Record<string, unknown> = { format: 'a3' }): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-proof-'));
  await fs.mkdir(path.join(root, '.open-design', 'poster'), { recursive: true });
  await fs.writeFile(path.join(root, ENTRY), html);
  await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Poster', metadata } });
  return root;
}

const poster = (extra = '', cardStyle = 'background:#14213d;color:#fff') => `<!doctype html><html><head><style>
  body{margin:0;background:#888;display:flex;justify-content:center;padding:40px}
  [data-od-card]{width:303mm;height:426mm;position:relative;overflow:hidden;box-sizing:border-box;${cardStyle};font-family:sans-serif}
  h1{position:absolute;left:30mm;top:40mm;margin:0;font-size:60pt}
  p{position:absolute;left:30mm;top:120mm;margin:0;font-size:16pt}
</style></head><body><div data-od-card><h1>Hack Night</h1><p>Friday 3 December 2026, 7 pm</p>${extra}</div></body></html>`;

describe('print proof: proofreading', () => {
  it('flags a weekday that does not match its date', () => {
    const found = weekdayMismatches('Doors open Friday 3 December 2026 at 7 pm', new Date('2026-11-01'));
    assert.strictEqual(found.length, 1, JSON.stringify(found));
    assert.match(found[0].message, /Friday/);
    assert.match(found[0].message, /Thursday|Friday/);
    assert.deepStrictEqual(weekdayMismatches('Doors open Thursday 3 December 2026', new Date('2026-11-01')), []);
  });

  it('flags an email on another domain and phones a digit apart, and lists contacts to confirm', () => {
    const text = 'Visit hacknight.org. Tickets: tickets@hacknigth.org. Call 0412 345 678 or 0412 345 679.';
    const found = proofreadText(text, new Date('2026-11-01'));
    assert.ok(found.some((f) => /hacknigth\.org/.test(f.message) && f.severity === 'warning'), JSON.stringify(found));
    assert.ok(found.some((f) => /0412 345 678/.test(f.message) && /0412 345 679/.test(f.message)), JSON.stringify(found));
    assert.ok(found.some((f) => /Confirm these before printing/.test(f.message)), JSON.stringify(found));
    assert.ok(found.every((f) => f.check === 'proofread'));
  });

  it('reads only visible text', () => {
    assert.strictEqual(visibleText('<html><body><p>Hi</p><script>var x = "Monday 1 January 2026"</script><style>p{}</style></body></html>'), 'Hi');
  });
});

describe('print proof: record and status', () => {
  it('pins approval to the revision', () => {
    const rev = proofRevision('<p>a</p>');
    assert.strictEqual(proofStatusLine({}, '<p>a</p>'), undefined);
    assert.match(proofStatusLine({ proof: { revision: rev, acceptedAt: '2026-12-08T00:00:00Z', ignored: [] } }, '<p>a</p>') ?? '', /approved for this version \(2026-12-08\)/);
    assert.match(proofStatusLine({ proof: { revision: rev, ignored: [] } }, '<p>b</p>') ?? '', /changed since/);
    assert.deepStrictEqual(readProofRecord({ proof: { ignored: ['a', 3] } }).ignored, ['a']);
  });

  it('refuses a design with no print format', async () => {
    const root = await workspace(poster(), { format: 'ig-square' });
    const result = await proofPrint({ workspaceRoot: root, entryPath: ENTRY, exportImpl: (async () => ({ ok: true, files: [], findings: [] })) as never });
    assert.ok(!result.ok && result.code === 'not-print', JSON.stringify(result));
  });

  it('gives each finding an id, a page and a fix; Ignore and Accept are remembered', async () => {
    const root = await workspace(poster());
    const fake = (async () => ({ ok: true, files: [], findings: [{ check: 'safe-area', severity: 'error', message: 'h1 is 2 mm from the trim.', selector: 'h1' }, { check: 'hairline', severity: 'warning', message: 'A 0.1 pt line.', selector: 'hr', card: 1 }] })) as never;
    const first = await proofPrint({ workspaceRoot: root, entryPath: ENTRY, exportImpl: fake, now: new Date('2026-11-01') });
    assert.ok(first.ok, JSON.stringify(first));
    const safe = first.findings.find((f) => f.check === 'safe-area');
    assert.ok(safe && safe.id && safe.page === 'Page' && /safe area/.test(safe.fix));
    assert.match(first.text, new RegExp(`\\[${safe.id}\\]`));
    assert.ok(first.findings.some((f) => f.check === 'proofread'), 'proofreading flags join the findings');

    const second = await proofPrint({ workspaceRoot: root, entryPath: ENTRY, exportImpl: fake, ignore: [safe.id], accept: true, now: new Date('2026-11-02') });
    assert.ok(second.ok);
    assert.ok(!second.findings.some((f) => f.id === safe.id));
    assert.strictEqual(second.ignored.length, 1);
    assert.ok(second.accepted?.current);
    const art = await readArtifact({ workspaceRoot: root, entryPath: ENTRY });
    const meta = (art?.manifest as { metadata: Record<string, unknown> }).metadata;
    assert.deepStrictEqual(readProofRecord(meta).ignored, [safe.id]);
    assert.strictEqual(readProofRecord(meta).revision, proofRevision(art!.entryContent));

    const third = await proofPrint({ workspaceRoot: root, entryPath: ENTRY, exportImpl: fake, unignore: [safe.id] });
    assert.ok(third.ok && third.findings.some((f) => f.id === safe.id));
  });
});

describe('print proof: proof PDF', () => {
  async function source(wMm: number, hMm: number): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    doc.addPage([(wMm * 72) / 25.4, (hMm * 72) / 25.4]).drawRectangle({ x: 20, y: 20, width: 40, height: 40 });
    return doc.save();
  }

  it('puts an A5 flyer on one A4 sheet at 100% and adds a findings page', async () => {
    const built = await buildProofPdf({ sources: [{ label: 'flyer.pdf', bytes: await source(154, 216) }], bleedMm: 3, sheet: 'a4', title: 'Flyer', findings: [{ id: 'abc', page: 'Page', severity: 'warning', check: 'hairline', message: 'A thin line.', fix: 'Thicken it.' }], revision: 'r1' });
    const doc = await PDFDocument.load(built.bytes);
    assert.strictEqual(built.scaled, false);
    assert.strictEqual(doc.getPageCount(), 2);
    assert.strictEqual(built.pages, 2);
    const size = doc.getPage(0).getSize();
    assert.ok(Math.abs(size.width - 595.28) < 1 && Math.abs(size.height - 841.89) < 1, JSON.stringify(size));
  });

  it('tiles an A3 poster over a few sheets and scales an A1 one', async () => {
    const a3 = await buildProofPdf({ sources: [{ label: 'a3.pdf', bytes: await source(303, 426) }], bleedMm: 3, sheet: 'a4', title: 'A3', findings: [], revision: 'r1' });
    assert.strictEqual(a3.scaled, false);
    assert.ok(a3.pages >= 3 && a3.pages <= 5, `A3 tiles: ${a3.pages}`);
    const a1 = await buildProofPdf({ sources: [{ label: 'a1.pdf', bytes: await source(600, 847) }], bleedMm: 3, sheet: 'letter', title: 'A1', findings: [], revision: 'r1' });
    assert.strictEqual(a1.scaled, true);
  });
});

describe('print proof (real browser; skipped when none is installed)', function () {
  this.timeout(120000);
  let browserPath: string | undefined;
  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    else browserPath = found.executablePath;
  });

  it('finds a hairline, small rich-black text and a transparent card, then writes a proof PDF', async () => {
    const extra = '<svg style="position:absolute;left:30mm;top:200mm" width="400" height="20"><line x1="0" y1="10" x2="400" y2="10" stroke="#fff" stroke-width="0.1"/></svg><span style="position:absolute;left:30mm;top:260mm;font-size:8pt;color:#000">Small print</span>';
    const root = await workspace(poster(extra, 'color:#fff'));
    const result = await proofPrint({ workspaceRoot: root, entryPath: ENTRY, browserPath, pdf: true, now: new Date('2026-11-01') });
    assert.ok(result.ok, JSON.stringify(result));
    const checks = new Set(result.findings.map((f) => f.check));
    for (const c of ['hairline', 'rich-black-text', 'printed-transparency', 'proofread']) assert.ok(checks.has(c), `${c} missing: ${[...checks].join(', ')}`);
    assert.ok(result.pdf, 'proof PDF');
    const doc = await PDFDocument.load(await fs.readFile(path.join(root, result.pdf!.path)));
    assert.strictEqual(doc.getPageCount(), result.pdf!.pages);
    assert.ok(result.pdf!.path.endsWith('poster-proof.pdf'));
  });

  it('flags fronts and backs out of order in a double-sided set', async () => {
    const card = (side: string, n: number) => `<div data-od-card data-od-side="${side}" style="width:91mm;height:61mm;background:#fff;color:#111;font-family:sans-serif;position:relative"><p style="position:absolute;left:8mm;top:8mm;margin:0;font-size:11pt">Card ${n} ${side}</p></div>`;
    const html = `<!doctype html><html><body style="margin:0">${card('front', 1)}${card('front', 2)}${card('back', 1)}${card('back', 2)}</body></html>`;
    const root = await workspace(html, { format: 'business-card' });
    const result = await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, format: 'pdf', checkOnly: true } as never);
    assert.ok(result.ok, JSON.stringify(result));
    const findings = ((result as { findings?: { check: string }[] }).findings ?? []);
    assert.ok(findings.some((f) => f.check === 'side-order'), JSON.stringify(findings.map((f) => f.check)));
  });
});
