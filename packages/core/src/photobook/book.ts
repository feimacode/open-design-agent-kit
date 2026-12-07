// render_feima_design_photo_book and the photo book check (openspec
// add-photo-book-layout): the plan goes in, a registered HTML artifact (and a
// cover sheet when the spine is known) comes out, with the book findings.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { findBrowser, openHeadlessBrowser } from '../export/browserDiscovery';
import { saveCheckRun, formatSavedCheckRun } from '../export/checkHistory';
import { startStaticServer } from '../export/staticServer';
import { readPhotoSet, type PhotoSet } from '../photos/photoSet';
import { ensureScreenCopies } from '../photos/screenCopies';
import { spineWidthFor, type PrintHouse } from '../poster/printHouses';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { bookFindings, formatBookFindings, type BookFinding, type PageRules } from './checks';
import { ALBUM_PLAN_FILE, planPhotoNumbers, validateAlbumPlan, type AlbumPlan, type BookUnit } from './plan';
import { bookStyle, renderPhotoBook, renderPhotoBookCover } from './render';

export const PHOTOBOOK_SKILL_ID = 'feima-design-photo-book';

/**
 * What a photo book's manifest lists (openspec fix-photo-book-previews):
 * print PDFs (interior and cover), the photos in book order (a zip, format
 * "photo-order") and the shareable HTML forms. No PNG or PPTX: a book is
 * pages to print. Manifest values come from a fixed upstream list, so the
 * photo order is listed as "zip".
 */
export const PHOTOBOOK_EXPORTS: readonly string[] = ['pdf', 'zip', 'standalone', 'site'];

/** The note the manifest keeps for agents (the page itself shows none). */
export const PHOTOBOOK_AGENT_NOTE = 'Made from album.json. To change the book, edit the plan and render again (render_feima_design_photo_book); never edit the HTML.';

/** Saved check runs keep up to this many spread screenshots; the agent sees up to 6. */
export const BOOK_CHECK_RUN_IMAGES = 12;

export interface DesignSystemInput {
  id: string;
  body: string;
  tokensCss?: string;
  tokensOverrideCss?: string;
}

export interface PhotoBookMetadata {
  plan: string;
  photoSet: string;
  pages: number;
  format: string;
  printHouse?: string;
  cover?: string;
  spineMm?: number;
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/g, '') || 'photo-book'
  );
}

/** Reads a registered photo book's metadata, or undefined when the artifact isn't one. */
export function photoBookMetadata(manifest: JsonRecord | null | undefined): PhotoBookMetadata | undefined {
  const meta = manifest?.metadata;
  if (!meta || typeof meta !== 'object') return undefined;
  const pb = (meta as JsonRecord).photoBook;
  if (!pb || typeof pb !== 'object') return undefined;
  const r = pb as Record<string, unknown>;
  if (typeof r.plan !== 'string' || typeof r.photoSet !== 'string') return undefined;
  return r as unknown as PhotoBookMetadata;
}

export async function isPhotoBook(workspaceRoot: string, entryPath: string): Promise<boolean> {
  const art = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  return photoBookMetadata(art?.manifest) !== undefined;
}

/** The page rules, margins and spine a printer profile sets for this plan, with any reason it can't print it. */
export function printerFor(plan: AlbumPlan, printHouse: PrintHouse | undefined): { rules?: PageRules; safeMm?: number; gutterMm?: number; spineMm?: number; spineTextMinMm?: number; wrapMm?: number; problems: string[]; notes: string[] } {
  const problems: string[] = [];
  const notes: string[] = [];
  if (!printHouse) return { spineMm: plan.spineMm, spineTextMinMm: 6, problems, notes };
  if (!printHouse.book) return { problems: [`${printHouse.label} is a card printer, not a book printer.`], notes };
  if (!printHouse.formats.some((f) => f.format === plan.format.id)) {
    problems.push(`${printHouse.label} doesn't print ${plan.format.label}; it takes ${printHouse.formats.map((f) => f.format).join(', ')}.`);
  }
  const spine = spineWidthFor(printHouse.book, plan.paper, plan.pageCount);
  if (!spine.ok && !plan.spineMm) problems.push(`Spine: ${spine.error}.`);
  if (printHouse.book.spineNote) notes.push(printHouse.book.spineNote);
  return {
    rules: { ...printHouse.book.pages, from: printHouse.label },
    safeMm: printHouse.book.safeMm,
    gutterMm: printHouse.book.gutterMm,
    spineMm: plan.spineMm ?? (spine.ok ? spine.mm : undefined),
    spineTextMinMm: printHouse.book.spineTextMinMm,
    wrapMm: printHouse.book.coverWrapMm,
    problems,
    notes,
  };
}

function unitSignature(u: BookUnit): string {
  return createHash('sha1').update(JSON.stringify([u.layout.id, u.fills])).digest('hex');
}

export interface RenderPhotoBookInput {
  workspaceRoot: string;
  outputDir: string;
  /** The album plan (album.json's content). */
  plan?: unknown;
  /** Or a workspace-relative album.json to read. */
  planPath?: string;
  /** Where the book goes; default <outputDir>/<title slug>/<title slug>.html, or beside planPath. */
  entryPath?: string;
  /** Resolves the plan's design system (with no id, the active one may be passed). */
  designSystem?: (id: string | undefined) => Promise<DesignSystemInput | undefined>;
  printHouse?: (id: string) => Promise<PrintHouse | undefined>;
  browserPath?: string;
  /** Skip making missing screen copies (tests, or no browser wanted). */
  noBrowser?: boolean;
}

export interface RenderPhotoBookResult {
  ok: boolean;
  errors?: string[];
  entryPath?: string;
  planPath?: string;
  coverPath?: string;
  pages?: number;
  spreads?: number;
  changedSpreads?: number[];
  findings: BookFinding[];
  notes: string[];
}

export async function renderPhotoBookArtifact(input: RenderPhotoBookInput): Promise<RenderPhotoBookResult> {
  const fail = (errors: string[]): RenderPhotoBookResult => ({ ok: false, errors, findings: [], notes: [] });
  let raw = input.plan;
  let planRel = input.planPath;
  if (raw === undefined) {
    if (!planRel) return fail(['Pass plan (the album plan as JSON) or planPath (an album.json in the workspace).']);
    try {
      raw = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, planRel), 'utf8'));
    } catch (err) {
      return fail([`Couldn't read ${planRel}: ${err instanceof Error ? err.message : String(err)}`]);
    }
  }
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return fail(['plan is not valid JSON.']);
    }
  }
  const setId = raw && typeof raw === 'object' && typeof (raw as { photoSet?: unknown }).photoSet === 'string' ? ((raw as { photoSet: string }).photoSet as string) : undefined;
  const set = setId ? await readPhotoSet(input.workspaceRoot, input.outputDir, setId) : undefined;
  if (setId && !set) return fail([`There is no photo set "${setId}". Import the photos with import_feima_design_photos first.`]);
  const valid = validateAlbumPlan(raw, set);
  if (!valid.ok) return fail(valid.errors);
  const plan = valid.plan;
  const slug = slugify(plan.title);
  const entryPath = (input.entryPath ?? (planRel ? path.posix.join(path.posix.dirname(planRel), `${slug}.html`) : path.posix.join(input.outputDir, slug, `${slug}.html`))).split(path.sep).join('/');
  if (!entryPath.endsWith('.html')) return fail(['entryPath must be an .html file.']);
  const dir = path.posix.dirname(entryPath);
  planRel = path.posix.join(dir, ALBUM_PLAN_FILE);
  const absDir = path.resolve(input.workspaceRoot, dir);
  const within = path.relative(path.resolve(input.workspaceRoot), absDir);
  if (within.startsWith('..') || path.isAbsolute(within)) return fail(['entryPath must be inside the workspace.']);
  await fs.mkdir(absDir, { recursive: true });

  // Which spreads changed since the last render.
  let changedSpreads: number[] | undefined;
  const previousRaw = await fs.readFile(path.resolve(input.workspaceRoot, planRel), 'utf8').catch(() => undefined);
  if (previousRaw) {
    const prev = validateAlbumPlan(JSON.parse(previousRaw), set);
    if (prev.ok) {
      const before = new Map(prev.plan.units.filter((u) => u.spread).map((u) => [u.spread!, unitSignature(u)]));
      changedSpreads = plan.units.filter((u) => u.spread && before.get(u.spread) !== unitSignature(u)).map((u) => u.spread!);
    }
  }

  const notes: string[] = [...valid.warnings];
  const ds = input.designSystem ? await input.designSystem(plan.designSystem) : undefined;
  if (plan.designSystem && !ds) notes.push(`There is no design system "${plan.designSystem}", so the book uses the kit's quiet default style.`);
  const style = bookStyle(ds);
  const printHouse = plan.printHouse && input.printHouse ? await input.printHouse(plan.printHouse) : undefined;
  if (plan.printHouse && !printHouse) notes.push(`There is no print-house profile "${plan.printHouse}"; list_feima_design_print_houses shows the book printers. Page rules fall back to the format's.`);
  const printer = printerFor(plan, printHouse);

  // Screen copies first, so the book shows them instead of the originals (fix-photo-book-previews).
  if (!input.noBrowser && set) {
    const screens = await ensureScreenCopies({ workspaceRoot: input.workspaceRoot, outputDir: input.outputDir, set, photos: planPhotoNumbers(plan), browserPath: input.browserPath });
    if (screens.missing) notes.push(`${screens.missing} photo${screens.missing === 1 ? ' has' : 's have'} no screen copy (no browser was found), so the book shows the originals and previews will be heavy. Render again where Chrome, Edge or Chromium is available.`);
  }
  await fs.writeFile(path.resolve(input.workspaceRoot, planRel), `${JSON.stringify(raw, null, 2)}\n`);
  await fs.writeFile(path.resolve(input.workspaceRoot, entryPath), renderPhotoBook({ plan, set: set!, outputDir: input.outputDir, entryPath, style }));

  let coverPath: string | undefined;
  const findings = bookFindings(plan, set!, printer);
  for (const p of printer.problems) findings.push({ id: 'pages', severity: 'error', where: 'printer', message: p });
  if (plan.cover) {
    if (printer.spineMm !== undefined) {
      coverPath = path.posix.join(dir, `${slug}-cover.html`);
      const cover = renderPhotoBookCover({ plan, set: set!, outputDir: input.outputDir, entryPath: coverPath, style }, { spine: printer.spineMm, minTextMm: printer.spineTextMinMm ?? 6, wrap: printer.wrapMm });
      await fs.writeFile(path.resolve(input.workspaceRoot, coverPath), cover.html);
      notes.push(...cover.warnings);
    } else {
      findings.push({ id: 'cover-spine', severity: 'warning', where: 'cover', message: 'The cover needs a spine width: name a book printer as printHouse in the plan (list_feima_design_print_houses), or set spineMm from your printer\'s cover calculator.' });
    }
  }
  notes.push(...printer.notes);

  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
  const previousMeta = art?.manifest?.metadata && typeof art.manifest.metadata === 'object' ? (art.manifest.metadata as JsonRecord) : {};
  const metadata: JsonRecord = {
    ...previousMeta,
    format: plan.format.id,
    agentNote: PHOTOBOOK_AGENT_NOTE,
    photoBook: {
      plan: ALBUM_PLAN_FILE,
      photoSet: plan.photoSet,
      pages: plan.pageCount,
      format: plan.format.id,
      ...(plan.printHouse ? { printHouse: plan.printHouse } : {}),
      ...(coverPath ? { cover: path.posix.basename(coverPath) } : {}),
      ...(printer.spineMm !== undefined ? { spineMm: printer.spineMm } : {}),
    } as unknown as JsonRecord,
  };
  await writeArtifactManifest({
    workspaceRoot: input.workspaceRoot,
    entryPath,
    artifactManifest: {
      kind: 'html',
      renderer: 'html',
      exports: [...PHOTOBOOK_EXPORTS],
      title: plan.title,
      sourceSkillId: PHOTOBOOK_SKILL_ID,
      ...(style.designSystemId ? { designSystemId: style.designSystemId } : {}),
      supportingFiles: [ALBUM_PLAN_FILE, ...(coverPath ? [path.posix.basename(coverPath)] : [])],
      metadata,
    },
  });
  return {
    ok: true,
    entryPath,
    planPath: planRel,
    coverPath,
    pages: plan.pageCount,
    spreads: plan.units.filter((u) => u.spread).length,
    changedSpreads,
    findings,
    notes,
  };
}

export function formatRenderPhotoBookResult(r: RenderPhotoBookResult): string {
  if (!r.ok) return [`Nothing was rendered. Fix the plan:`, ...(r.errors ?? []).map((e) => `- ${e}`)].join('\n');
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  const warnings = r.findings.filter((f) => f.severity === 'warning').length;
  const lines = [
    `Rendered the photo book at ${r.entryPath} (${r.pages} pages: page 1, ${r.spreads} spreads, last page) from ${r.planPath}. It is registered, so show, check and export it as usual.`,
    r.changedSpreads ? (r.changedSpreads.length ? `Spreads changed since the last render: ${r.changedSpreads.join(', ')}. Re-check those.` : 'No spread changed since the last render.') : '',
    r.coverPath ? `Cover sheet: ${r.coverPath}.` : '',
    '',
    `Book checks: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`,
    formatBookFindings(r.findings),
    ...(r.notes.length ? ['', ...r.notes] : []),
    '',
    'To change the book, edit album.json (swap a photo number, change a layout, move a spread) and render again; never edit the HTML by hand. check_feima_design_artifact shows spreads and finds text that overflows.',
  ];
  return lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

export interface CheckPhotoBookInput {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  printHouse?: (id: string) => Promise<PrintHouse | undefined>;
  browserPath?: string;
  /** Spreads to screenshot (1-based); default up to 6 across the book. */
  spreads?: number[];
  /** false: don't save a check run (default: save one, so the preview's Checks panel shows it). */
  saveRun?: boolean;
}

export interface CheckPhotoBookResult {
  ok: boolean;
  error?: string;
  findings: BookFinding[];
  images: Array<{ data: Buffer; mime: string }>;
  shown: string[];
  pages?: number;
  saved?: Awaited<ReturnType<typeof saveCheckRun>>;
}

/** Up to `max` rows spread across the book, always with the first and last. */
export function sampleRows(total: number, max = 6): number[] {
  if (total <= max) return Array.from({ length: total }, (_, i) => i);
  const out = new Set<number>([0, total - 1]);
  for (let i = 1; out.size < max; i++) out.add(Math.round((i * (total - 1)) / (max - 1)));
  return [...out].sort((a, b) => a - b);
}

export async function checkPhotoBook(input: CheckPhotoBookInput): Promise<CheckPhotoBookResult> {
  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  const meta = photoBookMetadata(art?.manifest);
  if (!meta) return { ok: false, error: `${input.entryPath} isn't a rendered photo book.`, findings: [], images: [], shown: [] };
  const dir = path.posix.dirname(input.entryPath.split(path.sep).join('/'));
  const set: PhotoSet | undefined = await readPhotoSet(input.workspaceRoot, input.outputDir, meta.photoSet);
  let raw: unknown;
  try {
    raw = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, dir, meta.plan), 'utf8'));
  } catch {
    return { ok: false, error: `The plan ${path.posix.join(dir, meta.plan)} is missing.`, findings: [], images: [], shown: [] };
  }
  const valid = validateAlbumPlan(raw, set);
  if (!valid.ok) return { ok: false, error: `The plan no longer validates:\n${valid.errors.map((e) => `- ${e}`).join('\n')}`, findings: [], images: [], shown: [] };
  const printHouse = valid.plan.printHouse && input.printHouse ? await input.printHouse(valid.plan.printHouse) : undefined;
  const printer = printerFor(valid.plan, printHouse);
  const findings = bookFindings(valid.plan, set!, printer);
  for (const p of printer.problems) findings.push({ id: 'pages', severity: 'error', where: 'printer', message: p });
  const images: CheckPhotoBookResult['images'] = [];
  const runImages: Array<{ label: string; data: Buffer; width: number; height: number }> = [];
  const shown: string[] = [];
  const finish = async (): Promise<CheckPhotoBookResult> => {
    const result: CheckPhotoBookResult = { ok: true, findings, images, shown, pages: valid.plan.pageCount };
    if (input.saveRun === false) return result;
    try {
      result.saved = await saveCheckRun(input.workspaceRoot, input.outputDir, input.entryPath, {
        mode: 'photo-book',
        findings: findings.map((f) => ({ severity: f.severity, check: f.id, message: f.where ? `${f.where}: ${f.message}` : f.message })),
        images: runImages,
      });
    } catch {
      // A failed save never fails the check.
    }
    return result;
  };
  const found = await findBrowser({ explicitPath: input.browserPath });
  if (!found.ok && !process.env.OPEN_DESIGN_BROWSER_URL?.trim()) return finish();
  const handle = await openHeadlessBrowser(found.ok ? { executablePath: found.executablePath } : {});
  const server = await startStaticServer(input.workspaceRoot);
  try {
    const page = await handle.browser.newPage();
    // Bundlers that keep names wrap functions in __name(), which the page lacks.
    await page.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
    await page.evaluate('globalThis.__name = globalThis.__name || ((fn) => fn)');
    const width = Math.ceil(((2 * valid.plan.format.width) / 25.4) * 96) + 80;
    await page.setViewport({ width, height: 1000, deviceScaleFactor: 1 });
    // #pages: every page showing, not the on-screen spread view (add-photo-book-mode).
    const url = `${new URL(input.entryPath.split('/').map(encodeURIComponent).join('/'), server.baseUrl).toString()}#pages`;
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((i) => (i.complete ? null : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))));
    });
    const dom = (await page.evaluate(() => {
      const overflow = Array.from(document.querySelectorAll<HTMLElement>('.slot.text'))
        .filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
        .map((el) => ({ page: Number(el.closest('[data-od-page]')?.getAttribute('data-od-page')), slot: el.getAttribute('data-od-slot') }));
      const broken = Array.from(document.querySelectorAll<HTMLImageElement>('img[data-od-photo]')).filter((i) => !i.naturalWidth).map((i) => ({ page: Number(i.closest('[data-od-page]')?.getAttribute('data-od-page')), photo: Number(i.getAttribute('data-od-photo')) }));
      return { overflow, broken, rows: document.querySelectorAll('.row').length };
    })) as { overflow: Array<{ page: number; slot: string }>; broken: Array<{ page: number; photo: number }>; rows: number };
    const seen = new Set<string>();
    for (const o of dom.overflow) {
      const key = `${o.slot}`;
      if (seen.has(`${o.page}:${key}`)) continue;
      seen.add(`${o.page}:${key}`);
      findings.push({ id: 'text-overflow', severity: 'error', where: `page ${o.page}, slot ${o.slot}`, page: o.page, message: 'The text doesn\'t fit its box: shorten it or use a layout with more room.' });
    }
    for (const b of dom.broken) findings.push({ id: 'broken-image', severity: 'error', where: `page ${b.page}`, page: b.page, photo: b.photo, message: `Photo #${b.photo} didn't load: is the photo set still there?` });
    const rows = await page.$$('.row');
    // Row 0 is page 1, row k is spread k, the last row is the last page.
    const label = (i: number) => (i === 0 ? 'page 1' : i === rows.length - 1 ? `page ${valid.plan.pageCount}` : `spread ${i} (pages ${2 * i}–${2 * i + 1})`);
    const asked = input.spreads?.length ? input.spreads.filter((n) => Number.isInteger(n) && n >= 1 && n <= rows.length - 2).slice(0, 6) : undefined;
    const forAgent = new Set(asked ?? sampleRows(rows.length));
    // The saved run covers the book more widely than what the agent is shown (fix-photo-book-previews).
    const forRun = asked ? [...forAgent] : sampleRows(rows.length, BOOK_CHECK_RUN_IMAGES);
    for (const i of [...new Set([...forRun, ...forAgent])].sort((a, b) => a - b)) {
      const row = rows[i];
      if (!row) continue;
      const box = await row.boundingBox();
      const data = Buffer.from(await row.screenshot({ type: 'jpeg', quality: 80 }));
      runImages.push({ label: label(i), data, width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0) });
      if (forAgent.has(i)) {
        images.push({ data, mime: 'image/jpeg' });
        shown.push(label(i));
      }
    }
    await page.close();
  } finally {
    await server.close();
    await handle.close();
  }
  return finish();
}

export function formatCheckPhotoBookResult(r: CheckPhotoBookResult, entryPath: string): string {
  if (!r.ok) return `Check failed: ${r.error}`;
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  const warnings = r.findings.filter((f) => f.severity === 'warning').length;
  return [
    `Photo book check of ${entryPath} (${r.pages} pages): ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`,
    formatBookFindings(r.findings),
    '',
    r.images.length ? `Screenshots (as facing pages, fold shaded): ${r.shown.join('; ')}. Pass spreads: [n, …] to see others.` : 'No browser was found, so only the geometric checks ran (no overflow check or screenshots).',
    errors ? 'Fix the errors in album.json and render again (render_feima_design_photo_book), then check again.' : 'No errors. For a second opinion, run the critic on these spread screenshots before calling it done.',
    ...(r.saved ? formatSavedCheckRun(r.saved) : []),
  ].join('\n');
}
