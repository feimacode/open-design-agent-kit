// Printing a photo book (openspec add-photo-book-print): the interior as one
// PDF of single pages at trim plus bleed (TrimBox and BleedBox set), the cover
// as one sheet of back, spine and front, and, for sites that only take photos
// through their own editor, the chosen photos in book order with captions.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { findBrowser, openHeadlessBrowser } from '../export/browserDiscovery';
import { startStaticServer } from '../export/staticServer';
import { photoSetAbsDir, readPhotoSet, type PhotoSet } from '../photos/photoSet';
import { finishPrintPdf, RGB_NOTE } from '../poster/printPdf';
import type { PrintHouse } from '../poster/printHouses';
import { readArtifact } from '../vendored/artifactCreate';
import { bookFindings, formatBookFindings } from './checks';
import { photoBookMetadata, printerFor } from './book';
import { isPhotoFill, validateAlbumPlan, type AlbumPlan } from './plan';

/** Photos are embedded at no more than this resolution in their slot. */
export const PRINT_DPI = 300;

export interface ExportPhotoBookInput {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  format: 'pdf' | 'photo-order';
  printHouse?: (id: string) => Promise<PrintHouse | undefined>;
  cropMarks?: boolean;
  browserPath?: string;
}

export interface ExportPhotoBookResult {
  ok: boolean;
  error?: string;
  files: Array<{ path: string; bytes: number; pages?: number }>;
  warnings: string[];
  notes: string[];
}

async function loadBook(input: ExportPhotoBookInput): Promise<{ plan: AlbumPlan; set: PhotoSet; dir: string; cover?: string } | { error: string }> {
  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  const meta = photoBookMetadata(art?.manifest);
  if (!meta) return { error: `${input.entryPath} isn't a rendered photo book.` };
  const dir = path.posix.dirname(input.entryPath.split(path.sep).join('/'));
  const set = await readPhotoSet(input.workspaceRoot, input.outputDir, meta.photoSet);
  if (!set) return { error: `The photo set "${meta.photoSet}" is gone.` };
  let raw: unknown;
  try {
    raw = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, dir, meta.plan), 'utf8'));
  } catch {
    return { error: `The plan ${path.posix.join(dir, meta.plan)} is missing.` };
  }
  const valid = validateAlbumPlan(raw, set);
  if (!valid.ok) return { error: `The plan no longer validates; fix it and render again:\n${valid.errors.map((e) => `- ${e}`).join('\n')}` };
  return { plan: valid.plan, set, dir, cover: meta.cover };
}

/** Prints one HTML file to PDF at its CSS page size, with photos resampled to PRINT_DPI in their slots. */
async function printHtml(browser: import('puppeteer-core').Browser, baseUrl: string, rel: string): Promise<Buffer> {
  const page = await browser.newPage();
  // Bundlers that keep names wrap functions in __name(), which the page lacks.
  await page.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
  await page.evaluate('globalThis.__name = globalThis.__name || ((fn) => fn)');
  try {
    // #pages: every page showing, not the on-screen spread view (add-photo-book-mode).
    const url = `${new URL(rel.split('/').map(encodeURIComponent).join('/'), baseUrl).toString()}#pages`;
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 120_000 });
    await page.evaluate(async (dpi: number) => {
      await document.fonts.ready;
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('img[data-od-print-mm]'));
      // On screen the book shows screen copies; print from the originals.
      for (const img of imgs) {
        const original = img.getAttribute('data-od-print-src');
        if (original) img.setAttribute('src', original);
      }
      await Promise.all(imgs.map((i) => i.decode().catch(() => undefined)));
      const cache = new Map<string, string>();
      for (const img of imgs) {
        const drawnMm = Number(img.getAttribute('data-od-print-mm'));
        if (!img.naturalWidth || !drawnMm) continue;
        const need = Math.ceil((drawnMm / 25.4) * dpi);
        if (img.naturalWidth <= need * 1.05) continue;
        const key = `${img.currentSrc}|${need}`;
        let small = cache.get(key);
        if (!small) {
          const c = document.createElement('canvas');
          c.width = need;
          c.height = Math.round((img.naturalHeight * need) / img.naturalWidth);
          const ctx = c.getContext('2d')!;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, c.width, c.height);
          small = c.toDataURL('image/jpeg', 0.92);
          cache.set(key, small);
        }
        img.src = small;
        await img.decode().catch(() => undefined);
      }
    }, PRINT_DPI);
    return Buffer.from(await page.pdf({ printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }));
  } finally {
    await page.close().catch(() => undefined);
  }
}

function slugOf(entryPath: string): string {
  return path.posix.basename(entryPath, path.posix.extname(entryPath));
}

export async function exportPhotoBook(input: ExportPhotoBookInput): Promise<ExportPhotoBookResult> {
  const result: ExportPhotoBookResult = { ok: false, files: [], warnings: [], notes: [] };
  const book = await loadBook(input);
  if ('error' in book) {
    result.error = book.error;
    return result;
  }
  const { plan, set, dir } = book;
  const slug = slugOf(input.entryPath);
  const write = async (name: string, data: Buffer, pages?: number) => {
    const rel = path.posix.join(dir, name);
    await fs.writeFile(path.resolve(input.workspaceRoot, rel), data);
    result.files.push({ path: rel, bytes: data.length, ...(pages ? { pages } : {}) });
  };

  if (input.format === 'photo-order') {
    const zip = new JSZip();
    const captions: string[] = [`${plan.title}: photos in book order, with each page's text.`, ''];
    let i = 0;
    const setDir = photoSetAbsDir(input.workspaceRoot, input.outputDir, set.id);
    for (const unit of plan.units) {
      const chapter = unit.chapter >= 0 ? (plan.chapters[unit.chapter]?.title ?? `chapter-${unit.chapter + 1}`) : unit.firstPage === 1 ? 'opening' : 'closing';
      const chapterSlug = chapter.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'part';
      const slots = [...unit.layout.slots].sort((a, b) => a.x - b.x || a.y - b.y);
      const texts: string[] = [];
      for (const slot of slots) {
        const fill = unit.fills[slot.id];
        if (!fill) continue;
        if (isPhotoFill(fill)) {
          const p = set.photos.find((x) => x.n === fill.photo)!;
          const name = `${String(++i).padStart(3, '0')}-${chapterSlug}-${p.n}${path.extname(p.file)}`;
          zip.file(name, await fs.readFile(path.join(setDir, p.file)));
          texts.push(`  ${name}`);
        } else texts.push(`  ${slot.role ?? 'text'}: ${fill.text.replace(/\s+/g, ' ')}`);
      }
      captions.push(`${unit.layout.kind === 'spread' ? `Pages ${unit.firstPage}–${unit.firstPage + 1}` : `Page ${unit.firstPage}`} (${unit.where}):`, ...texts, '');
    }
    zip.file('captions.txt', captions.join('\n'));
    await write(`${slug}-photos.zip`, await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' }));
    result.notes.push(`${i} photos, numbered in book order, with captions.txt. For a site that only takes photos through its own editor (Mixbook, Shutterfly and the like), upload them in this order and copy the captions.`);
    result.ok = true;
    return result;
  }

  const printHouse = plan.printHouse && input.printHouse ? await input.printHouse(plan.printHouse) : undefined;
  const printer = printerFor(plan, printHouse);
  const findings = bookFindings(plan, set, printer);
  for (const p of printer.problems) findings.push({ id: 'pages', severity: 'error', where: 'printer', message: p });
  const blocking = findings.filter((f) => f.severity === 'error' && (f.id === 'pages' || f.id === 'resolution' || f.id === 'safe-area'));
  if (blocking.length) {
    result.error = `The book can't go to print yet:\n${formatBookFindings(blocking)}`;
    return result;
  }
  const found = await findBrowser({ explicitPath: input.browserPath });
  if (!found.ok && !process.env.OPEN_DESIGN_BROWSER_URL?.trim()) {
    result.error = 'Printing a photo book needs Chrome, Edge or Chromium, and none was found.';
    return result;
  }
  const handle = await openHeadlessBrowser(found.ok ? { executablePath: found.executablePath } : {});
  const server = await startStaticServer(input.workspaceRoot);
  try {
    const f = plan.format;
    const interior = await printHtml(handle.browser, server.baseUrl, input.entryPath);
    const finished = await finishPrintPdf(interior, { trimWidth: f.width, trimHeight: f.height, bleed: f.bleed ?? 0 }, { cropMarks: input.cropMarks, title: plan.title });
    const pages = (await PDFDocument.load(finished)).getPageCount();
    if (pages !== plan.pageCount) result.warnings.push(`The PDF has ${pages} pages but the plan has ${plan.pageCount}; check for a page that overflows.`);
    await write(`${slug}-interior.pdf`, finished, pages);
    if (book.cover) {
      const coverRel = path.posix.join(dir, book.cover);
      const coverHtml = await fs.readFile(path.resolve(input.workspaceRoot, coverRel), 'utf8').catch(() => undefined);
      const spine = Number(/data-od-spine-mm="([\d.]+)"/.exec(coverHtml ?? '')?.[1]);
      if (coverHtml && Number.isFinite(spine)) {
        const outer = (f.bleed ?? 0) + (printer.wrapMm ?? 0);
        const coverPdf = await printHtml(handle.browser, server.baseUrl, coverRel);
        const coverFinished = await finishPrintPdf(coverPdf, { trimWidth: 2 * f.width + spine, trimHeight: f.height, bleed: outer }, { cropMarks: input.cropMarks, title: `${plan.title}, cover` });
        await write(`${slug}-cover.pdf`, coverFinished, 1);
        result.notes.push(`Cover: back, a ${spine.toFixed(2)} mm spine and front on one sheet, ${(2 * f.width + spine + 2 * outer).toFixed(1)}×${(f.height + 2 * outer).toFixed(1)} mm with bleed.${printHouse ? ` Compare the spine with ${printHouse.label}'s cover template before ordering.` : ''}`);
      }
    } else if (plan.cover) result.warnings.push('The plan has a cover but no spine width, so no cover PDF was made: set printHouse or spineMm in the plan and render again.');
  } finally {
    await server.close();
    await handle.close();
  }
  result.notes.push(`Interior: ${plan.pageCount} single pages at ${plan.format.width}×${plan.format.height} mm trim plus ${plan.format.bleed} mm bleed, page 1 a right-hand page. TrimBox and BleedBox are set; photos are embedded at up to ${PRINT_DPI} dpi in their slots.`);
  if (printHouse?.book) {
    result.notes.push(`${printHouse.label} takes: ${printHouse.book.colour} (from ${printHouse.source}, checked ${printHouse.checkedAt}).`);
    if (printHouse.book.colourWarning) result.warnings.push(`${printHouse.label} asks for a colour or PDF standard the kit doesn't make (it writes RGB PDFs): convert with the printer's own preset or a PDF/X converter before uploading.`);
  } else result.notes.push(RGB_NOTE);
  const warnings = findings.filter((x) => x.severity === 'warning');
  if (warnings.length) result.warnings.push(`${warnings.length} book check warning${warnings.length === 1 ? '' : 's'} remain:\n${formatBookFindings(warnings)}`);
  result.ok = true;
  return result;
}

export function formatExportPhotoBookResult(r: ExportPhotoBookResult): string {
  if (!r.ok) return `Export failed: ${r.error}`;
  return [
    'Exported the photo book:',
    ...r.files.map((f) => `- ${f.path} (${(f.bytes / 1048576).toFixed(1)} MB${f.pages ? `, ${f.pages} page${f.pages === 1 ? '' : 's'}` : ''})`),
    ...(r.notes.length ? ['', ...r.notes] : []),
    ...(r.warnings.length ? ['', ...r.warnings.map((w) => `Warning: ${w}`)] : []),
  ].join('\n');
}
