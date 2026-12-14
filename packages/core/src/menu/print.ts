// Printing a menu (openspec add-menu-format, "print PDF"): one PDF page per
// side of the sheet at trim plus bleed, TrimBox and BleedBox set, and for
// folded formats crop and fold marks in the slug (on by default: the
// printer needs to know where the folds go).
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { findBrowser, openHeadlessBrowser } from '../export/browserDiscovery';
import { startStaticServer } from '../export/staticServer';
import { bleedBox, getFormat } from '../poster/formats';
import { finishPrintPdf, RGB_NOTE } from '../poster/printPdf';
import { loadMenuFor } from './menu';
import { applyVariant, validateMenuPlan } from './plan';
import { foldPositions, readMenuFit } from './render';

export interface ExportMenuInput {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  /** Default: on for folded formats, off otherwise. */
  cropMarks?: boolean;
  browserPath?: string;
}

export interface ExportMenuResult {
  ok: boolean;
  error?: string;
  files: Array<{ path: string; bytes: number; pages?: number }>;
  warnings: string[];
  notes: string[];
}

export async function exportMenu(input: ExportMenuInput): Promise<ExportMenuResult> {
  const result: ExportMenuResult = { ok: false, files: [], warnings: [], notes: [] };
  const loaded = await loadMenuFor(input.workspaceRoot, input.entryPath);
  if ('error' in loaded) return { ...result, error: loaded.error };
  if (loaded.meta.kind !== 'print') return { ...result, error: `${input.entryPath} is the ${loaded.meta.kind} menu; export PNG or HTML from it, or export the printed menu as PDF.` };
  const raw = loaded.meta.variant ? applyVariant(loaded.raw, loaded.meta.variant) : loaded.raw;
  const valid = validateMenuPlan(raw);
  if (!valid.ok) return { ...result, error: `The menu no longer validates; fix it and render again:\n${valid.errors.map((e) => `- ${e}`).join('\n')}` };
  const format = getFormat(loaded.meta.format) ?? valid.plan.format;
  const folded = format.menu!.panels.some((p) => p.length > 1);
  const box = bleedBox(format);
  const found = await findBrowser({ explicitPath: input.browserPath });
  if (!found.ok && !process.env.OPEN_DESIGN_BROWSER_URL?.trim()) return { ...result, error: 'Making a PDF needs Chrome, Edge or Chromium, and none was found.' };
  const handle = await openHeadlessBrowser(found.ok ? { executablePath: found.executablePath } : {});
  const server = await startStaticServer(input.workspaceRoot);
  let pdf: Buffer;
  let sides = 0;
  try {
    const page = await handle.browser.newPage();
    await page.goto(new URL(input.entryPath.split('/').map(encodeURIComponent).join('/'), server.baseUrl).toString(), { waitUntil: 'networkidle0', timeout: 60_000 });
    await page.waitForSelector('body[data-od-fitted]', { timeout: 30_000 });
    await page.evaluate('document.fonts.ready');
    const fit = readMenuFit((await page.evaluate('document.body.outerHTML.slice(0, 20000)')) as string);
    if (fit && !fit.ok) result.warnings.push('Some items don\'t fit, so they are missing from the PDF. check_feima_design_artifact names them.');
    sides = (await page.evaluate('document.querySelectorAll(".od-side").length')) as number;
    pdf = Buffer.from(await page.pdf({ printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }));
    await page.close();
  } finally {
    await server.close();
    await handle.close();
  }
  const cropMarks = input.cropMarks ?? folded;
  const folds = folded ? { axis: format.menu!.axis, at: Array.from({ length: format.menu!.sides }, (_, s) => foldPositions(format, s)) } : undefined;
  const out = await finishPrintPdf(pdf, { trimWidth: format.width, trimHeight: format.height, bleed: box.bleed }, { cropMarks, title: `${valid.plan.restaurant} menu`, folds });
  const dir = path.posix.dirname(input.entryPath);
  const rel = path.posix.join(dir, `${path.posix.basename(input.entryPath, '.html')}-${format.fileLabel}${cropMarks ? '-marks' : ''}.pdf`);
  await fs.writeFile(path.resolve(input.workspaceRoot, rel), out);
  result.files.push({ path: rel, bytes: out.length, pages: sides });
  result.notes.push(
    folded && sides > 1
      ? `${sides} pages: page 1 is the outside of the sheet, page 2 the inside. Print double-sided, flipped on the ${format.width > format.height ? 'short' : 'long'} edge; the dashed marks show the folds.`
      : folded
        ? '1 page: fold along the dashed marks; the top face is printed upside down so both faces read the right way up.'
        : `${sides} page${sides === 1 ? '' : 's'}.`,
    RGB_NOTE,
  );
  result.ok = true;
  return result;
}

export function formatExportMenuResult(r: ExportMenuResult): string {
  if (!r.ok) return `Export failed: ${r.error}`;
  return [`Exported ${r.files.map((f) => `${f.path} (${f.pages} pages, ${Math.round(f.bytes / 1024)} KB)`).join(', ')}.`, ...r.warnings.map((w) => `Warning: ${w}`), ...r.notes].join('\n');
}
