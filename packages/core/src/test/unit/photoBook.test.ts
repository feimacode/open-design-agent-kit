import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { findBrowser, openHeadlessBrowser } from '../../export/browserDiscovery';
import { importPhotos } from '../../photos/importPhotos';
import { newPhotoSet, type PhotoRecord, type PhotoSet } from '../../photos/photoSet';
import { FORMAT_IDS, getFormat } from '../../poster/formats';
import { loadPrintHouses, parsePrintHouses, spineWidthFor } from '../../poster/printHouses';
import { checkPhotoBook, printerFor, renderPhotoBookArtifact, sampleRows } from '../../photobook/book';
import { bookFindings, nearestValidPageCounts } from '../../photobook/checks';
import { placePhoto, slotRect, visibleRect } from '../../photobook/geometry';
import { crossesFold, LAYOUTS } from '../../photobook/layouts';
import { validateAlbumPlan } from '../../photobook/plan';
import { exportPhotoBook } from '../../photobook/print';
import { buildArtifactPreviewState } from '../../preview/server/mcpApp';
import { readPhotoSet, writePhotoSet } from '../../photos/photoSet';
import { listCheckRuns } from '../../export/checkHistory';
import { startStaticServer } from '../../export/staticServer';
import { bookStyle, renderPhotoBook, ROLE_SIZE } from '../../photobook/render';
import { realJpeg, withExif } from './photoFixtures';

const BOOK_FORMATS = FORMAT_IDS.map((id) => getFormat(id)!).filter((f) => f.book);

function fakeSet(count: number, size: [number, number] = [4000, 3000]): PhotoSet {
  const set = newPhotoSet('trip', 'Trip');
  for (let n = 1; n <= count; n++) {
    set.photos.push({ n, file: `originals/${String(n).padStart(3, '0')}.jpg`, mime: 'image/jpeg', width: size[0], height: size[1], bytes: 1, sha256: String(n), name: `${n}.jpg`, dateSource: 'none', source: { kind: 'file', ref: `${n}.jpg` }, flags: [], addedAt: '' } as PhotoRecord);
  }
  set.nextNumber = count + 1;
  return set;
}

/** A valid plan of `spreads` spreads using photos 1…, cycling layouts. */
function samplePlan(spreads: number, format = 'photobook-square-20', layouts = ['opener-left-text', 'hero-plus-two', 'full-bleed-pair', 'grid-4', 'caption-pair', 'full-bleed-spread']): Record<string, unknown> {
  let next = 1;
  const spreadsOut = [];
  for (let i = 0; i < spreads; i++) {
    const layout = LAYOUTS.find((l) => l.id === layouts[i % layouts.length])!;
    const slots: Record<string, unknown> = {};
    for (const s of layout.slots) {
      if (s.type === 'photo') slots[s.id] = { photo: next++ };
      else if (!s.optional) slots[s.id] = s.role === 'title' ? 'Tokyo' : 'A few words';
    }
    spreadsOut.push({ layout: layout.id, slots });
  }
  return {
    format,
    photoSet: 'trip',
    title: 'Japan, April 2026',
    opening: { layout: 'title-page', slots: { title: 'Japan', subtitle: 'April 2026' } },
    chapters: [{ title: 'Tokyo', spreads: spreadsOut }],
    closing: { layout: 'closing-page', slots: { text: 'Thanks for coming along.' } },
  };
}

describe('photo book layout (add-photo-book-layout)', () => {
  describe('layout library guard', () => {
    it('keeps every slot on its unit, text clear of the fold and inside the safe area, at a readable size', () => {
      const ids = new Set<string>();
      for (const layout of LAYOUTS) {
        assert.ok(!ids.has(layout.id), `${layout.id} listed twice`);
        ids.add(layout.id);
        assert.ok(layout.slots.some((s) => s.type === 'photo') || layout.kind === 'page', `${layout.id} has no photo`);
        if (layout.kind === 'spread') assert.ok(layout.slots.some((s) => s.hero) || layout.slots.filter((s) => s.type === 'photo').length >= 4, `${layout.id} has no hero and isn't a grid`);
        for (const s of layout.slots) {
          assert.ok(s.x >= -1e-9 && s.y >= -1e-9 && s.x + s.w <= 1 + 1e-9 && s.y + s.h <= 1 + 1e-9, `${layout.id}.${s.id} leaves the unit`);
          if (s.type === 'text') assert.ok(s.role && s.maxChars, `${layout.id}.${s.id} needs a role and limit`);
        }
        for (const f of BOOK_FORMATS) {
          for (const s of layout.slots) {
            const v = visibleRect(f, layout, s);
            if (s.type === 'photo' && layout.kind === 'spread' && !crossesFold(layout, s)) {
              const toFold = Math.min(Math.abs(v.x - f.width), Math.abs(v.x + v.w - f.width));
              assert.ok(toFold < 0.01 || toFold >= f.book!.gutter - 0.01, `${layout.id}.${s.id} stops ${toFold.toFixed(1)} mm from the fold on ${f.id}`);
            }
            if (s.type !== 'text') continue;
            const pageX = layout.kind === 'spread' && v.x >= f.width ? v.x - f.width : v.x;
            // Text must clear the strictest printer margin we ship (Lulu: 12.7 mm).
            const inset = Math.max(f.safeInset, 12.7);
            assert.ok(pageX >= inset - 0.01 && v.y >= inset - 0.01 && pageX + v.w <= f.width - inset + 0.01 && v.y + v.h <= f.height - inset + 0.01, `${layout.id}.${s.id} is outside the safe area on ${f.id}`);
            const pt = ROLE_SIZE[s.role!] * f.height * (72 / 25.4);
            assert.ok(pt >= (f.minTypePt ?? 0) - 0.05, `${s.role} is ${pt.toFixed(1)} pt on ${f.id}`);
          }
        }
      }
    });
  });

  describe('plan', () => {
    it('validates a plan and counts pages as page 1 + spreads + the last page', () => {
      const r = validateAlbumPlan(samplePlan(9), fakeSet(60));
      assert.ok(r.ok, r.ok ? '' : r.errors.join('\n'));
      assert.strictEqual(r.plan.pageCount, 20);
      assert.strictEqual(r.plan.units[1].firstPage, 2);
      assert.strictEqual(r.plan.units[r.plan.units.length - 1].firstPage, 20);
    });
    it('accepts a three-photo strip spread plan', () => {
      const plan = samplePlan(1, 'photobook-square-20', ['caption-pair']);
      const spread = (plan.chapters as Array<{ spreads: Array<{ layout: string; slots: Record<string, unknown> }> }>)[0].spreads[0];
      spread.layout = 'strip-3';
      spread.slots = { p1: { photo: 1 }, p2: { photo: 2 }, p3: { photo: 3 } };
      const r = validateAlbumPlan(plan, fakeSet(10));
      assert.ok(r.ok, r.ok ? '' : r.errors.join('\n'));
    });
    it('keeps the three strip photos on one page clear of the binding gutter', async () => {
      const layout = LAYOUTS.find((l) => l.id === 'strip-3')!;
      const { printHouses } = await loadPrintHouses(path.resolve(__dirname, '../../../../content/local'));
      const printerGutter = Math.max(0, ...printHouses.map((p) => p.book?.gutterMm ?? 0));
      const photos = layout.slots.filter((s) => s.type === 'photo');
      assert.strictEqual(photos.length, 3);
      for (const f of BOOK_FORMATS) {
        const rects = photos.map((s) => visibleRect(f, layout, s));
        const widths = new Set(rects.map((r) => Math.round(r.w * 1000)));
        const heights = new Set(rects.map((r) => Math.round(r.h * 1000)));
        assert.strictEqual(widths.size, 1, `strip-3 photo widths differ on ${f.id}`);
        assert.strictEqual(heights.size, 1, `strip-3 photo heights differ on ${f.id}`);
        const sides = new Set(rects.map((r) => (r.x + r.w <= f.width ? 'left' : r.x >= f.width ? 'right' : 'crossing')));
        assert.strictEqual(sides.size, 1, `strip-3 photos are not together on one page on ${f.id}`);
        const side = [...sides][0];
        assert.notStrictEqual(side, 'crossing', `strip-3 crosses the fold on ${f.id}`);
        const gutter = Math.max(f.book!.gutter, printerGutter);
        for (const r of rects) {
          const clear = side === 'left' ? r.x + r.w <= f.width - gutter + 0.01 : r.x >= f.width + gutter - 0.01;
          assert.ok(clear, `strip-3 photo enters the ${gutter} mm binding gutter on ${f.id}`);
        }
        const facingText = layout.slots.some((s) => {
          if (s.type !== 'text') return false;
          const r = visibleRect(f, layout, s);
          return side === 'left' ? r.x >= f.width : r.x + r.w <= f.width;
        });
        assert.ok(facingText, `strip-3 leaves no text slot on the facing page on ${f.id}`);
      }
    });
    it('names unknown photos, layouts, slots and long text by place', () => {
      const plan = samplePlan(2);
      const spreads = (plan.chapters as Array<{ spreads: Array<{ layout: string; slots: Record<string, unknown> }> }>)[0].spreads;
      spreads[0].slots.photo = { photo: 412 };
      spreads[1].layout = 'no-such-layout';
      (plan.opening as { slots: Record<string, unknown> }).slots.title = 'x'.repeat(200);
      (plan.closing as { slots: Record<string, unknown> }).slots.extra = 'y';
      const r = validateAlbumPlan(plan, fakeSet(30));
      assert.ok(!r.ok);
      const all = r.errors.join('\n');
      assert.match(all, /chapter 1 \(Tokyo\), spread 1 \(pages 2–3\), slot photo: there is no photo #412/);
      assert.match(all, /unknown layout "no-such-layout"/);
      assert.match(all, /opening \(page 1\), slot title: the text is 200 characters/);
      assert.match(all, /has no slot "extra"/);
    });
    it('refuses a spread layout on the first page and a non-book format', () => {
      const plan = samplePlan(1, 'a4');
      (plan.opening as { layout: string }).layout = 'grid-4';
      const r = validateAlbumPlan(plan);
      assert.ok(!r.ok);
      assert.match(r.errors.join('\n'), /not a photo book format/);
      assert.match(r.errors.join('\n'), /grid-4 is a spread layout/);
    });
  });

  describe('geometry and checks', () => {
    it('keeps the focus in view and computes print resolution', () => {
      const box = { x: 0, y: 0, w: 100, h: 200 };
      const p = placePhoto(box, box, 4000, 3000, [0.8, 0.5]);
      assert.ok(p.posX > 70, 'object-position moves towards the focus');
      // 3000 px tall drawn 200 mm tall: 381 dpi.
      assert.ok(Math.abs(p.dpi - 381) < 1);
      assert.ok(p.cropShare > 0.6);
    });
    it('reports low resolution, page counts, repeats and pacing', () => {
      const set = fakeSet(60, [1200, 900]);
      const plan = samplePlan(8, 'photobook-square-20', ['grid-4']);
      const spreads = (plan.chapters as Array<{ spreads: Array<{ slots: Record<string, unknown> }> }>)[0].spreads;
      spreads[1].slots.p1 = { photo: 1 };
      const r = validateAlbumPlan(plan, set);
      assert.ok(r.ok);
      const findings = bookFindings(r.plan, set);
      const ids = new Set(findings.map((f) => f.id));
      assert.ok(ids.has('pages'), '18 pages is under the 20 minimum');
      assert.match(findings.find((f) => f.id === 'pages')!.message, /Nearest valid: 20 pages/);
      assert.ok(ids.has('repeat-photo'));
      assert.ok(ids.has('repeat-layout'));
      assert.ok(ids.has('pacing'));
      assert.deepStrictEqual(nearestValidPageCounts(31, { min: 20, max: 100, step: 2, from: 'x' }), [30, 32]);
      const big = validateAlbumPlan(samplePlan(9, 'photobook-square-30', ['full-bleed-spread']), fakeSet(20, [1200, 800]));
      assert.ok(big.ok);
      const res = bookFindings(big.plan, fakeSet(20, [1200, 800])).find((f) => f.id === 'resolution');
      assert.ok(res && res.severity === 'error', 'a 1200 px photo across a 60 cm spread is far under 150 dpi');
    });
    it('a photo across the fold with its focus in the gutter is flagged', () => {
      const plan = samplePlan(9, 'photobook-square-20', ['full-bleed-spread']);
      (plan.chapters as Array<{ spreads: Array<{ slots: Record<string, unknown> }> }>)[0].spreads[0].slots.photo = { photo: 1, focus: [0.5, 0.5] };
      const set = fakeSet(20, [8000, 4000]);
      const r = validateAlbumPlan(plan, set);
      assert.ok(r.ok);
      const fold = bookFindings(r.plan, set).filter((f) => f.id === 'fold');
      assert.ok(fold.some((f) => f.severity === 'warning' && /from the fold/.test(f.message)));
    });
    it('fold-crossing slots continue across both pages', () => {
      const f = getFormat('photobook-square-20')!;
      const layout = LAYOUTS.find((l) => l.id === 'full-bleed-spread')!;
      const r = slotRect(f, layout, layout.slots[0]);
      assert.deepStrictEqual([r.x, r.w], [-3, 406]);
    });
    it('samples spread screenshots across the book with the first and last', () => {
      assert.deepStrictEqual(sampleRows(4), [0, 1, 2, 3]);
      const s = sampleRows(30);
      assert.strictEqual(s.length, 6);
      assert.strictEqual(s[0], 0);
      assert.strictEqual(s[5], 29);
    });
  });

  describe('render', () => {
    it('uses the same slot geometry in two styles and links photos relative to the book', () => {
      const set = fakeSet(60);
      const r = validateAlbumPlan(samplePlan(9), set);
      assert.ok(r.ok);
      const a = renderPhotoBook({ plan: r.plan, set, outputDir: 'Open Design', entryPath: 'Open Design/japan/japan.html', style: bookStyle() });
      const b = renderPhotoBook({ plan: r.plan, set, outputDir: 'Open Design', entryPath: 'Open Design/japan/japan.html', style: bookStyle({ id: 'x', body: '# X', tokensCss: ':root{--bg:#000;--fg:#fff;--font-display:"Inter"}' }) });
      const geometry = (html: string) => [...html.matchAll(/class="slot photo"[^>]*style="([^"]+)"/g)].map((m) => m[1]);
      assert.deepStrictEqual(geometry(a), geometry(b));
      assert.ok(b.includes('--bg:#000'));
      assert.ok(a.includes('src="../photos/trip/originals/001.jpg"'));
      assert.strictEqual((a.match(/<section [^>]*data-od-page="/g) ?? []).length, 20);
    });
    it('shows screen copies on screen, keeps the original for print, and shows no agent note (fix-photo-book-previews)', () => {
      const set = fakeSet(60);
      for (const p of set.photos) p.screen = `screen/${String(p.n).padStart(3, '0')}.webp`;
      const r = validateAlbumPlan(samplePlan(3), set);
      assert.ok(r.ok);
      const html = renderPhotoBook({ plan: r.plan, set, outputDir: 'Open Design', entryPath: 'Open Design/japan/japan.html', style: bookStyle() });
      assert.ok(html.includes('src="../photos/trip/screen/001.webp" data-od-print-src="../photos/trip/originals/001.jpg"'));
      assert.doesNotMatch(html, /<header/);
      assert.match(html, /<!-- Japan, April 2026: [^>]*album\.json[^>]*-->/);
    });
  });

  describe('book printers', () => {
    it('ships Lulu book profiles that pass the guard, with spines from the table or formula', async () => {
      const { printHouses, problems } = await loadPrintHouses(path.resolve(__dirname, '../../../../content/local'));
      assert.deepStrictEqual(problems, []);
      const hard = printHouses.find((p) => p.id === 'lulu-hardcover')!;
      assert.ok(hard.book);
      const s = spineWidthFor(hard.book!, undefined, 24);
      assert.ok(s.ok && s.mm === 6);
      const soft = printHouses.find((p) => p.id === 'lulu-paperback')!;
      const p = spineWidthFor(soft.book!, undefined, 100);
      assert.ok(p.ok && Math.abs(p.mm - (100 / 17.48 + 1.524)) < 0.05);
    });
    it('checks BookBaby page counts and uses the spine width from the cover template', async () => {
      const { printHouses, problems } = await loadPrintHouses(path.resolve(__dirname, '../../../../content/local'));
      assert.deepStrictEqual(problems, []);
      const profile = printHouses.find((p) => p.id === 'bookbaby-paperback');
      assert.ok(profile?.book);
      const set = fakeSet(60);
      const result = validateAlbumPlan(samplePlan(9, 'photobook-portrait-8.5x11'), set);
      assert.ok(result.ok, result.ok ? undefined : result.errors.join("\n"));
      const plan = result.plan;
      assert.match(printerFor(plan, profile).problems.join(' '), /set spineMm/);
      const withSpine = { ...plan, pageCount: 26, spineMm: 4 };
      const printer = printerFor(withSpine, profile);
      assert.deepStrictEqual(printer.problems, []);
      assert.strictEqual(printer.spineMm, 4);
      assert.match(bookFindings(withSpine, set, printer).find((f) => f.id === 'pages')?.message ?? '', /BookBaby.*steps of 4/);
      assert.ok(!bookFindings({ ...withSpine, pageCount: 28 }, set, printer).some((f) => f.id === 'pages'));
    });
    it('refuses a book format on a card printer and a card format on a book printer', () => {
      const r = parsePrintHouses({
        printHouses: [
          { id: 'cards', label: 'C', url: 'https://x', source: 'https://x', checkedAt: '2026-12-03', backs: 'none', formats: [{ format: 'photobook-square-20', type: 'pdf' }] },
          { id: 'books', label: 'B', url: 'https://x', source: 'https://x', checkedAt: '2026-12-03', backs: 'none', formats: [{ format: 'a4', type: 'pdf' }], book: { pages: { min: 20, max: 100, step: 2 }, papers: [{ id: 'p', label: 'P', spine: { perPageMm: 0.1 } }], spineTextMinMm: 6, coverWrapMm: 0, colour: 'RGB' } },
        ],
      });
      assert.strictEqual(r.printHouses.length, 0);
      assert.strictEqual(r.problems.length, 2);
    });
  });

  describe('end to end with a browser', function () {
    this.timeout(240_000);
    let root: string;
    before(async function () {
      const found = await findBrowser({});
      if (!found.ok) this.skip();
      root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-book-'));
      const handle = await openHeadlessBrowser({ executablePath: found.executablePath });
      try {
        await fs.mkdir(path.join(root, 'trip'));
        for (let i = 1; i <= 40; i++) {
          const landscape = i % 3 !== 0;
          const jpeg = await realJpeg(handle.browser, landscape ? 2400 : 1800, landscape ? 1800 : 2400, i);
          await fs.writeFile(path.join(root, 'trip', `IMG_${String(i).padStart(4, '0')}.jpg`), withExif(jpeg, { date: `2026:04:${String(3 + Math.floor(i / 10)).padStart(2, '0')} ${String(8 + (i % 10)).padStart(2, '0')}:00:00` }));
        }
      } finally {
        await handle.close();
      }
      const imported = await importPhotos({ workspaceRoot: root, outputDir: 'Open Design', set: 'trip', sources: [{ kind: 'folder', path: 'trip' }] });
      assert.strictEqual(imported.added.length, 40);
      // Screen copies come with the import (fix-photo-book-previews).
      const first = imported.added[0];
      assert.match(first.screen ?? '', /^screen\/\d{3}\.webp$/);
      const screen = await fs.readFile(path.join(root, 'Open Design/photos/trip', first.screen!));
      assert.strictEqual(screen.subarray(8, 12).toString('ascii'), 'WEBP');
    });
    after(async () => {
      if (root && !process.env.KEEP_BOOK) await fs.rm(root, { recursive: true, force: true });
      else if (root) console.log(`kept ${root}`);
    });

    it('renders, checks, exports a print PDF with cover and the photo order', async () => {
      const plan: Record<string, unknown> = {
        ...samplePlan(9, 'photobook-square-8.5in', ['opener-left-text', 'hero-plus-two', 'full-bleed-pair', 'grid-4', 'caption-pair', 'date-left', 'quote-right']),
        printHouse: 'lulu-hardcover',
        cover: { front: { photo: 1 }, title: 'Japan', subtitle: 'April 2026', back: { text: 'Ten days, three cities.' }, spine: 'Japan 2026' },
      };
      // Lulu hardcover needs 24 pages: 11 spreads.
      const chapters = plan.chapters as Array<{ title: string; spreads: Array<Record<string, unknown>> }>;
      chapters.push({ title: 'Kyoto', spreads: [{ layout: 'opener-right-text', slots: { photo: { photo: 30, focus: [0.3, 0.4] }, title: 'Kyoto' } }, { layout: 'hero-plus-four', slots: { hero: { photo: 31 }, p1: { photo: 32 }, p2: { photo: 33 }, p3: { photo: 34 }, p4: { photo: 35 } } }] });
      const printHouse = async (id: string) => (await loadPrintHouses(path.resolve(__dirname, '../../../../content/local'))).printHouses.find((p) => p.id === id);
      const rendered = await renderPhotoBookArtifact({ workspaceRoot: root, outputDir: 'Open Design', plan, printHouse });
      assert.ok(rendered.ok, rendered.errors?.join('\n'));
      assert.strictEqual(rendered.pages, 24);
      assert.ok(rendered.coverPath, 'a cover with the Lulu spine');
      assert.ok(!rendered.findings.some((f) => f.severity === 'error'), JSON.stringify(rendered.findings.filter((f) => f.severity === 'error')));

      const checked = await checkPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath: rendered.entryPath!, printHouse });
      assert.ok(checked.ok, checked.error);
      assert.ok(!checked.findings.some((f) => f.id === 'text-overflow' || f.id === 'broken-image'), JSON.stringify(checked.findings));
      assert.strictEqual(checked.images.length, 6);
      // The check saves a run for the preview's Checks panel, covering more of the book (fix-photo-book-previews).
      assert.ok(checked.saved, 'a saved check run');
      assert.strictEqual(checked.saved!.run.images.length, 12);
      assert.strictEqual(checked.saved!.run.mode, 'photo-book');
      assert.strictEqual((await listCheckRuns(root, 'Open Design', rendered.entryPath!)).length, 1);
      const bookHtml = await fs.readFile(path.join(root, rendered.entryPath!), 'utf8');
      assert.match(bookHtml, /src="[^"]*\/screen\/\d{3}\.webp" data-od-print-src="[^"]*\/originals\//);

      // The spread view (add-photo-book-mode): one spread fitted to a laptop window, keys move by spread,
      // #pages (what checks and print use) shows every page, and the book's own controls are inert.
      {
        const found = await findBrowser({});
        const handle = await openHeadlessBrowser({ executablePath: found.ok ? found.executablePath : undefined });
        const server = await startStaticServer(root);
        try {
          const page = await handle.browser.newPage();
          await page.setViewport({ width: 1440, height: 900 });
          const url = new URL(rendered.entryPath!.split('/').map(encodeURIComponent).join('/'), server.baseUrl).toString();
          await page.goto(url, { waitUntil: 'networkidle0' });
          const first = (await page.evaluate(() => {
            const r = document.querySelector('.book>.row.is-current')!.getBoundingClientRect();
            const shown = Array.from(document.querySelectorAll('.book>.row')).filter((x) => x.getBoundingClientRect().height > 0).length;
            return { right: r.right, bottom: r.bottom, shown, label: document.querySelector('.od-bv-label')!.textContent, inert: document.querySelector('.od-bv-bar')!.hasAttribute('data-od-inert'), scrollW: document.documentElement.scrollWidth };
          })) as { right: number; bottom: number; shown: number; label: string; inert: boolean; scrollW: number };
          assert.strictEqual(first.shown, 1);
          assert.ok(first.right <= 1440 && first.bottom <= 900, JSON.stringify(first));
          assert.ok(first.scrollW <= 1440, 'no sideways scroll');
          assert.strictEqual(first.label, 'Page 1');
          assert.ok(first.inert);
          await page.keyboard.press('ArrowRight');
          await page.keyboard.press('ArrowRight');
          assert.strictEqual(await page.evaluate(() => document.querySelector('.od-bv-label')!.textContent), 'Spread 2 of 11 · pages 4–5 · Tokyo');
          await page.goto(`${url}#pages`, { waitUntil: 'networkidle0' });
          await page.reload({ waitUntil: 'networkidle0' });
          const all = (await page.evaluate(() => [Array.from(document.querySelectorAll('.book>.row')).filter((x) => x.getBoundingClientRect().height > 0).length, !!document.querySelector('.od-bv-bar')])) as [number, boolean];
          assert.deepStrictEqual(all, [13, false]);
          await page.close();
        } finally {
          await server.close();
          await handle.close();
        }
      }

      // The inline preview: the live book within its limit, and book export buttons.
      const inline = await buildArtifactPreviewState({ workspaceRoot: root, outputDir: 'Open Design', entryPath: rendered.entryPath!, bridgeJs: '' });
      assert.ok(inline.ok);
      if (inline.ok) {
        assert.ok(inline.state.html, inline.state.fallback);
        assert.ok(Buffer.byteLength(inline.state.html!) < 5 * 1024 * 1024);
        assert.match(inline.state.html!, /data:image\/webp/);
        assert.deepStrictEqual(inline.state.exports, ['pdf', 'photo-order']);
        assert.strictEqual(inline.state.book, true);
        assert.ok(inline.state.checkImages.length > 0, 'the fallback has the saved spreads');
      }
      if (process.env.KEEP_BOOK) for (const [i, img] of checked.images.entries()) await fs.writeFile(path.join(root, `spread-${i}.jpg`), img.data);

      const pdf = await exportPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath: rendered.entryPath!, format: 'pdf', printHouse });
      assert.ok(pdf.ok, pdf.error);
      const interior = pdf.files.find((f) => f.path.endsWith('-interior.pdf'))!;
      const doc = await PDFDocument.load(await fs.readFile(path.join(root, interior.path)));
      assert.strictEqual(doc.getPageCount(), 24);
      const trim = doc.getPage(0).getTrimBox();
      assert.ok(Math.abs(trim.width - (215.9 * 72) / 25.4) < 1, `trim ${trim.width}`);
      const cover = pdf.files.find((f) => f.path.endsWith('-cover.pdf'));
      assert.ok(cover, 'cover PDF');
      const coverDoc = await PDFDocument.load(await fs.readFile(path.join(root, cover!.path)));
      assert.ok(Math.abs(coverDoc.getPage(0).getTrimBox().width - ((2 * 215.9 + 6) * 72) / 25.4) < 1.5);
      assert.ok(interior.bytes < 40 * 1024 * 1024);

      const order = await exportPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath: rendered.entryPath!, format: 'photo-order' });
      assert.ok(order.ok);
      const zip = await JSZip.loadAsync(await fs.readFile(path.join(root, order.files[0].path)));
      const names = Object.keys(zip.files).sort();
      assert.ok(names.includes('captions.txt'));
      assert.ok(names.some((n) => /^001-/.test(n)));

      // Editing the plan re-renders and names the spreads that changed.
      chapters[0].spreads[2] = { layout: 'framed-pair', slots: { left: { photo: 36 }, right: { photo: 37 } } };
      const again = await renderPhotoBookArtifact({ workspaceRoot: root, outputDir: 'Open Design', plan, printHouse });
      assert.deepStrictEqual(again.changedSpreads, [3]);

      // A set from before screen copies gets them on the next render.
      const set = (await readPhotoSet(root, 'Open Design', 'trip'))!;
      delete set.photos[0].screen;
      await writePhotoSet(root, 'Open Design', set);
      const backfilled = await renderPhotoBookArtifact({ workspaceRoot: root, outputDir: 'Open Design', plan, printHouse });
      assert.ok(backfilled.ok);
      assert.ok((await readPhotoSet(root, 'Open Design', 'trip'))!.photos[0].screen);
    });
  });
});
