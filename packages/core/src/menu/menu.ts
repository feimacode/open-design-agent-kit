// render_feima_design_menu and the menu check (openspec add-menu-format,
// add-menu-channels): menu.json goes in; a registered printed menu, web menu
// and menu board come out, each fitted in a headless browser, with the menu
// findings. Every output names menu.json in its metadata, so a change to the
// file reaches all of them on the next render.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Browser } from 'puppeteer-core';
import { findBrowser, openHeadlessBrowser } from '../export/browserDiscovery';
import { saveCheckRun, formatSavedCheckRun } from '../export/checkHistory';
import { startStaticServer } from '../export/staticServer';
import { photoPath, readPhotoSet, type PhotoSet } from '../photos/photoSet';
import type { DesignSystemInput } from '../photobook/book';
import { bookStyle, type BookStyle } from '../photobook/render';
import { getFormat, type CanvasFormat } from '../poster/formats';
import { decodeQrPng, qrSvg } from '../poster/qr';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { renderMenuBoard } from './board';
import { menuFitFindings, formatMenuFindings, MENU_PAGE_PROBE, probeFindings, staticMenuFindings, type MenuFinding, type MenuProbe } from './checks';
import { importMenuData, mergeImport, type MenuColumnMap } from './data';
import { applyVariant, MENU_FILE, menuSlug, validateMenuPlan, type MenuItem, type MenuOutputKind, type MenuPlan } from './plan';
import { fitSizes, MENU_DATA_ID, readMenuFit, renderMenuHtml, type MenuFit } from './render';
import { renderWebMenu } from './web';

export const MENU_SKILL_ID = 'feima-design-menu';
export const MENU_AGENT_NOTE = 'Made from menu.json. To change the menu, use edit_feima_design_menu (or edit menu.json and render again with render_feima_design_menu); never edit the HTML.';
export const MENU_PRINT_EXPORTS: readonly string[] = ['pdf', 'png', 'standalone'];
export const MENU_WEB_EXPORTS: readonly string[] = ['standalone', 'site', 'png'];
export const MENU_BOARD_EXPORTS: readonly string[] = ['png', 'standalone'];
export const DEFAULT_BOARD_FORMAT = 'menu-board-1080p';

export interface MenuMetadata {
  /** menu.json, relative to this output's folder. */
  file: string;
  kind: MenuOutputKind;
  format?: string;
  variant?: string;
}

export function menuMetadata(manifest: JsonRecord | null | undefined): MenuMetadata | undefined {
  const meta = manifest?.metadata;
  if (!meta || typeof meta !== 'object') return undefined;
  const m = (meta as JsonRecord).menu;
  if (!m || typeof m !== 'object') return undefined;
  const r = m as Record<string, unknown>;
  if (typeof r.file !== 'string' || typeof r.kind !== 'string') return undefined;
  return r as unknown as MenuMetadata;
}

export async function isMenu(workspaceRoot: string, entryPath: string): Promise<boolean> {
  const art = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  return menuMetadata(art?.manifest) !== undefined;
}

const posix = (p: string): string => p.split(path.sep).join('/');

/** The menu file behind an output, and the output's metadata. */
export async function loadMenuFor(workspaceRoot: string, entryPath: string): Promise<{ meta: MenuMetadata; menuPath: string; raw: Record<string, unknown> } | { error: string }> {
  const art = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  const meta = menuMetadata(art?.manifest);
  if (!meta) return { error: `${entryPath} isn't a menu made with render_feima_design_menu.` };
  const menuPath = path.posix.normalize(path.posix.join(path.posix.dirname(posix(entryPath)), meta.file));
  try {
    return { meta, menuPath, raw: JSON.parse(await fs.readFile(path.resolve(workspaceRoot, menuPath), 'utf8')) as Record<string, unknown> };
  } catch {
    return { error: `The menu file ${menuPath} is missing.` };
  }
}

export interface RenderMenuInput {
  workspaceRoot: string;
  outputDir: string;
  /** The menu (menu.json's content). */
  menu?: unknown;
  /** Or a workspace-relative menu.json to read. */
  menuPath?: string;
  /** Or a data file (CSV, XLSX, JSON; a Square item library export works) to make the sections from. */
  data?: string;
  columns?: MenuColumnMap;
  sheet?: string;
  /** The printed menu's file; default <outputDir>/<restaurant slug>-menu/<slug>.html, or beside menuPath. */
  entryPath?: string;
  /** Which outputs to render; default the ones the menu already has, or print. */
  outputs?: MenuOutputKind[];
  /** Render this variant's printed menu too ("all" for every variant). */
  variants?: string[] | 'all';
  designSystem?: (id: string | undefined) => Promise<DesignSystemInput | undefined>;
  browserPath?: string;
  /** Don't bake the layout in a browser (tests); the page fits itself when opened. */
  noBrowser?: boolean;
  /** Time shown on boards and the web menu; default now. */
  now?: Date;
}

export interface RenderedOutput {
  kind: MenuOutputKind;
  entryPath: string;
  format?: string;
  variant?: string;
  fit?: MenuFit;
  screens?: number;
}

export interface RenderMenuResult {
  ok: boolean;
  errors?: string[];
  menuPath?: string;
  outputs: RenderedOutput[];
  changedSections?: string[];
  findings: MenuFinding[];
  notes: string[];
  /** What a data import changed (refresh). */
  imported?: { rows: number; map: MenuColumnMap };
}

function sectionSig(s: unknown): string {
  return createHash('sha1').update(JSON.stringify(s)).digest('hex');
}

function photoSrcFor(workspaceRoot: string, outputDir: string, menuDir: string, entryPath: string, set: PhotoSet | undefined): (item: MenuItem) => string | undefined {
  const from = path.posix.dirname(posix(entryPath));
  const enc = (p: string): string => p.split('/').map(encodeURIComponent).join('/');
  return (item) => {
    if (item.image) {
      if (/^https:\/\//.test(item.image)) return item.image;
      return enc(path.posix.relative(from, path.posix.join(menuDir, item.image)));
    }
    if (item.photo !== undefined && set) {
      const p = set.photos.find((x) => x.n === item.photo);
      if (!p) return undefined;
      return enc(path.posix.relative(from, photoPath(outputDir, set.id, p.screen ?? p.file)));
    }
    return undefined;
  };
}

/** Opens each file in the browser, lets the fitting engine run and saves the fitted page without it. */
export async function bakeMenus(workspaceRoot: string, entryPaths: string[], browserPath?: string): Promise<Map<string, MenuFit | undefined> | undefined> {
  const found = await findBrowser({ explicitPath: browserPath });
  if (!found.ok && !process.env.OPEN_DESIGN_BROWSER_URL?.trim()) return undefined;
  const handle = await openHeadlessBrowser(found.ok ? { executablePath: found.executablePath } : {});
  const server = await startStaticServer(workspaceRoot);
  const out = new Map<string, MenuFit | undefined>();
  try {
    for (const rel of entryPaths) {
      const page = await handle.browser.newPage();
      try {
        await page.setViewport({ width: 1400, height: 1000, deviceScaleFactor: 1 });
        await page.goto(new URL(rel.split('/').map(encodeURIComponent).join('/'), server.baseUrl).toString(), { waitUntil: 'networkidle0', timeout: 60_000 });
        await page.waitForSelector('body[data-od-fitted]', { timeout: 30_000 });
        const html = await page.evaluate(() => {
          document.getElementById('od-menu-fit')?.remove();
          return `<!doctype html>\n${document.documentElement.outerHTML}\n`;
        });
        await fs.writeFile(path.resolve(workspaceRoot, rel), html);
        out.set(rel, readMenuFit(html));
      } finally {
        await page.close().catch(() => undefined);
      }
    }
  } finally {
    await server.close();
    await handle.close();
  }
  return out;
}

async function readRawMenu(input: RenderMenuInput): Promise<{ raw?: Record<string, unknown>; menuRel?: string; errors?: string[]; imported?: RenderMenuResult['imported']; notes: string[] }> {
  const notes: string[] = [];
  let raw: unknown = input.menu;
  const menuRel = input.menuPath ? posix(input.menuPath) : undefined;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { errors: ['menu is not valid JSON.'], notes };
    }
  }
  if (raw === undefined && menuRel) {
    try {
      raw = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, menuRel), 'utf8'));
    } catch (err) {
      if (!input.data) return { errors: [`Couldn't read ${menuRel}: ${err instanceof Error ? err.message : String(err)}`], notes };
    }
  }
  let base = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  let imported: RenderMenuResult['imported'];
  const source = base.source && typeof base.source === 'object' ? (base.source as Record<string, unknown>) : undefined;
  const dataPath = input.data ?? undefined;
  if (dataPath) {
    let imp;
    try {
      imp = await importMenuData(input.workspaceRoot, dataPath, input.columns ?? (source?.columns as MenuColumnMap | undefined), input.sheet ?? (source?.sheet as string | undefined));
    } catch (err) {
      return { errors: [err instanceof Error ? err.message : String(err)], notes };
    }
    if (!imp.sections.length) return { errors: imp.warnings, notes };
    notes.push(...imp.warnings);
    base = mergeImport(base, imp);
    base.source = { data: posix(dataPath), columns: imp.map, ...(input.sheet ? { sheet: input.sheet } : {}) };
    imported = { rows: imp.rows, map: imp.map };
  }
  if (raw === undefined && !dataPath) return { errors: ['Pass menu (menu.json as JSON), menuPath (a menu.json in the workspace) or data (a CSV, XLSX or JSON of items).'], notes };
  return { raw: base, menuRel, imported, notes };
}

export async function renderMenuArtifact(input: RenderMenuInput): Promise<RenderMenuResult> {
  const fail = (errors: string[]): RenderMenuResult => ({ ok: false, errors, outputs: [], findings: [], notes: [] });
  const read = await readRawMenu(input);
  if (read.errors) return fail(read.errors);
  const valid = validateMenuPlan(read.raw);
  if (!valid.ok) return fail(valid.errors);
  const raw = valid.raw;
  const plan = valid.plan;
  const notes = [...read.notes, ...valid.warnings];
  const slug = menuSlug(plan.restaurant);
  // Where the printed menu goes; menu.json sits beside it.
  const existingPrint = plan.outputs.find((o) => o.kind === 'print' && !o.variant);
  let dir: string;
  if (input.entryPath) dir = path.posix.dirname(posix(input.entryPath));
  else if (read.menuRel) dir = path.posix.dirname(read.menuRel);
  else dir = path.posix.join(posix(input.outputDir), `${slug}-menu`);
  const printEntry = input.entryPath ? posix(input.entryPath) : existingPrint ? path.posix.join(dir, existingPrint.entryPath) : path.posix.join(dir, `${slug}.html`);
  if (!printEntry.endsWith('.html')) return fail(['entryPath must be an .html file.']);
  const within = path.relative(path.resolve(input.workspaceRoot), path.resolve(input.workspaceRoot, dir));
  if (within.startsWith('..') || path.isAbsolute(within)) return fail(['The menu must be inside the workspace.']);
  const menuRel = path.posix.join(dir, MENU_FILE);
  await fs.mkdir(path.resolve(input.workspaceRoot, dir), { recursive: true });

  // Which sections changed since the last render.
  let changedSections: string[] | undefined;
  const prevText = await fs.readFile(path.resolve(input.workspaceRoot, menuRel), 'utf8').catch(() => undefined);
  if (prevText) {
    try {
      const prev = JSON.parse(prevText) as Record<string, unknown>;
      const before = new Map(((prev.sections as Array<Record<string, unknown>>) ?? []).map((s) => [String(s.id), sectionSig(s)]));
      changedSections = ((raw.sections as Array<Record<string, unknown>>) ?? []).filter((s) => before.get(String(s.id)) !== sectionSig(s)).map((s) => String(s.id));
    } catch {
      // An unreadable old file: everything counts as changed.
    }
  }

  const ds = input.designSystem ? await input.designSystem(plan.designSystem) : undefined;
  if (plan.designSystem && !ds) notes.push(`There is no design system "${plan.designSystem}", so the menu uses the kit's quiet default style.`);
  const style = bookStyle(ds);
  const set = plan.photoSet ? await readPhotoSet(input.workspaceRoot, input.outputDir, plan.photoSet) : undefined;
  if (plan.photoSet && !set) notes.push(`There is no photo set "${plan.photoSet}"; items with a photo number show none. Import the photos with import_feima_design_photos.`);

  const kinds = new Set<MenuOutputKind>(input.outputs ?? (plan.outputs.length ? plan.outputs.map((o) => o.kind) : ['print']));
  kinds.add('print');
  const now = (input.now ?? new Date()).toISOString().slice(0, 16).replace('T', ' ');
  const rendered: RenderedOutput[] = [];
  const recorded = (kind: MenuOutputKind, variant?: string) => plan.outputs.find((o) => o.kind === kind && (o.variant ?? undefined) === variant);

  // The QR code points at the web menu's published link (or the menu's own qr link).
  const webUrl = recorded('web')?.url;
  const qrText = plan.qr ?? webUrl;
  const qr = qrText ? await qrSvg(qrText, { errorCorrection: 'M', margin: 2 }) : undefined;
  if (kinds.has('web') && !qrText) notes.push('The printed menu has no QR code yet: publish the web menu, then run sync_feima_design_menu with its link to add one.');

  const register = async (entryPath: string, kind: MenuOutputKind, format: CanvasFormat | undefined, variant: string | undefined, title: string, exports: readonly string[]): Promise<void> => {
    const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
    const prev = art?.manifest?.metadata && typeof art.manifest.metadata === 'object' ? (art.manifest.metadata as JsonRecord) : {};
    const menu: MenuMetadata = { file: path.posix.relative(path.posix.dirname(entryPath), menuRel), kind, ...(format ? { format: format.id } : {}), ...(variant ? { variant } : {}) };
    await writeArtifactManifest({
      workspaceRoot: input.workspaceRoot,
      entryPath,
      artifactManifest: {
        kind: 'html',
        renderer: 'html',
        exports: [...exports],
        title,
        sourceSkillId: MENU_SKILL_ID,
        ...(style.designSystemId ? { designSystemId: style.designSystemId } : {}),
        supportingFiles: kind === 'print' && entryPath === printEntry ? [MENU_FILE] : [],
        metadata: { ...prev, ...(format ? { format: format.id } : {}), agentNote: MENU_AGENT_NOTE, menu: menu as unknown as JsonRecord },
      },
    });
  };

  const write = async (rel: string, html: string): Promise<void> => {
    await fs.mkdir(path.resolve(input.workspaceRoot, path.posix.dirname(rel)), { recursive: true });
    await fs.writeFile(path.resolve(input.workspaceRoot, rel), html);
  };

  // Printed menu, then its variants.
  await write(printEntry, renderMenuHtml({ plan, style, qrSvg: qr, photoSrc: photoSrcFor(input.workspaceRoot, input.outputDir, dir, printEntry, set) }));
  await register(printEntry, 'print', plan.format, undefined, `${plan.restaurant} menu`, MENU_PRINT_EXPORTS);
  rendered.push({ kind: 'print', entryPath: printEntry, format: plan.format.id });
  const variantIds = input.variants === 'all' ? plan.variants.map((v) => v.id) : (input.variants ?? plan.outputs.filter((o) => o.variant).map((o) => o.variant!));
  for (const vid of [...new Set(variantIds)]) {
    const vraw = applyVariant(raw, vid);
    if (!vraw) {
      notes.push(`There is no variant "${vid}".`);
      continue;
    }
    const v = validateMenuPlan(vraw);
    if (!v.ok) {
      notes.push(`Variant "${vid}" doesn't validate: ${v.errors.join(' ')}`);
      continue;
    }
    const rel = path.posix.join(dir, `${slug}-${vid}.html`);
    await write(rel, renderMenuHtml({ plan: v.plan, style, qrSvg: qr, photoSrc: photoSrcFor(input.workspaceRoot, input.outputDir, dir, rel, set) }));
    await register(rel, 'print', v.plan.format, vid, `${plan.restaurant} menu: ${plan.variants.find((x) => x.id === vid)?.name ?? vid}`, MENU_PRINT_EXPORTS);
    rendered.push({ kind: 'print', entryPath: rel, format: v.plan.format.id, variant: vid });
  }
  if (kinds.has('web')) {
    const rel = path.posix.join(dir, 'web', 'index.html');
    await write(rel, renderWebMenu({ plan, style, url: webUrl, updated: now, photoSrc: photoSrcFor(input.workspaceRoot, input.outputDir, dir, rel, set) }));
    await register(rel, 'web', undefined, undefined, `${plan.restaurant} menu (web)`, MENU_WEB_EXPORTS);
    rendered.push({ kind: 'web', entryPath: rel });
  }
  if (kinds.has('board')) {
    const bf = getFormat(plan.board?.format ?? recorded('board')?.format ?? DEFAULT_BOARD_FORMAT);
    if (!bf?.menu || bf.medium !== 'screen') notes.push(`"${plan.board?.format}" isn't a menu board format; use menu-board-1080p, menu-board-1080p-portrait, menu-board-4k or menu-board-4k-portrait.`);
    else {
      const rel = path.posix.join(dir, 'board', `${slug}-board.html`);
      await write(rel, renderMenuBoard({ plan, style, format: bf, updated: now, photoSrc: photoSrcFor(input.workspaceRoot, input.outputDir, dir, rel, set) }));
      await register(rel, 'board', bf, undefined, `${plan.restaurant} menu board`, MENU_BOARD_EXPORTS);
      rendered.push({ kind: 'board', entryPath: rel, format: bf.id });
    }
  }

  // Fit in a browser and bake the result.
  const findings: MenuFinding[] = staticMenuFindings(plan);
  const toBake = rendered.filter((o) => o.kind !== 'web').map((o) => o.entryPath);
  const baked = input.noBrowser ? undefined : await bakeMenus(input.workspaceRoot, toBake, input.browserPath);
  if (!baked && !input.noBrowser) notes.push('No browser was found, so the menus fit themselves when opened and the fit wasn\'t checked. Render again where Chrome, Edge or Chromium is available.');
  for (const o of rendered) {
    if (o.kind === 'web') continue;
    o.fit = baked?.get(o.entryPath);
    o.screens = o.fit?.screens;
    if (baked) {
      const f = getFormat(o.format)!;
      const sizes = fitSizes(plan, f);
      for (const x of menuFitFindings(o.fit, sizes.floor, sizes.unit)) findings.push({ ...x, where: `${o.kind}${o.variant ? ` ${o.variant}` : ''}${x.where ? `, ${x.where}` : ''}` });
    }
  }

  // Record the outputs in menu.json (links survive re-renders).
  raw.outputs = rendered.map((o) => {
    const prev = recorded(o.kind, o.variant);
    return { kind: o.kind, entryPath: path.posix.relative(dir, o.entryPath), ...(o.format ? { format: o.format } : {}), ...(o.variant ? { variant: o.variant } : {}), ...(prev?.url ? { url: prev.url } : {}), ...(o.screens ? { screens: o.screens } : {}) };
  });
  await fs.writeFile(path.resolve(input.workspaceRoot, menuRel), `${JSON.stringify(raw, null, 2)}\n`);
  return { ok: true, menuPath: menuRel, outputs: rendered, changedSections, findings, notes, imported: read.imported };
}

export function formatRenderMenuResult(r: RenderMenuResult): string {
  if (!r.ok) return ['Nothing was rendered. Fix the menu:', ...(r.errors ?? []).map((e) => `- ${e}`)].join('\n');
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  const warnings = r.findings.filter((f) => f.severity === 'warning').length;
  const out = r.outputs.map((o) => `- ${o.kind}${o.variant ? ` (${o.variant})` : ''}: ${o.entryPath}${o.format ? ` [${o.format}]` : ''}${o.fit ? (o.fit.ok ? `, fits at ${o.fit.size}${o.kind === 'board' ? ' px' : ' pt'}${o.kind === 'board' && o.screens ? ` on ${o.screens} screen${o.screens === 1 ? '' : 's'}` : ''}` : ', DOESN\'T FIT') : ''}`);
  return [
    `Rendered the menu from ${r.menuPath}. Every output is registered, so show, check and export them as usual:`,
    ...out,
    r.imported ? `Imported ${r.imported.rows} rows; column map: ${Object.entries(r.imported.map).map(([k, v]) => `${k} = "${v}"`).join(', ')}. The map is kept in menu.json, so a refresh reads the file the same way.` : '',
    r.changedSections ? (r.changedSections.length ? `Sections changed since the last render: ${r.changedSections.join(', ')}.` : 'No section changed since the last render.') : '',
    '',
    `Menu checks: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`,
    formatMenuFindings(r.findings),
    ...(r.notes.length ? ['', ...r.notes] : []),
    '',
    'Show the restaurant every price you read from a photo, PDF or website before printing. To change the menu use edit_feima_design_menu; never edit the HTML. check_feima_design_artifact shows each side and finds type below 9 pt, folds and QR problems.',
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n');
}

export interface CheckMenuInput {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  browserPath?: string;
  saveRun?: boolean;
}

export interface CheckMenuResult {
  ok: boolean;
  error?: string;
  kind?: MenuOutputKind;
  findings: MenuFinding[];
  images: Array<{ data: Buffer; mime: string }>;
  shown: string[];
  saved?: Awaited<ReturnType<typeof saveCheckRun>>;
}

async function probePage(browser: Browser, baseUrl: string, rel: string, width: number): Promise<{ probe?: MenuProbe; fit?: MenuFit; shots: Array<{ label: string; data: Buffer; width: number; height: number }>; qrDecoded: Array<{ want: string; got?: string }>; web?: { items: number; ld: boolean } }> {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    await page.goto(new URL(rel.split('/').map(encodeURIComponent).join('/'), baseUrl).toString(), { waitUntil: 'networkidle0', timeout: 60_000 });
    await page.evaluate('document.fonts.ready');
    const isWeb = (await page.evaluate('document.body.hasAttribute("data-od-menu-web")')) as boolean;
    const shots: Array<{ label: string; data: Buffer; width: number; height: number }> = [];
    if (isWeb) {
      const items = (await page.evaluate('document.querySelectorAll("[data-od-menu-item]").length')) as number;
      const ld = (await page.evaluate('(() => { try { const s = document.querySelector("script[type=\\"application/ld+json\\"]"); return !!s && JSON.parse(s.textContent)["@type"] === "Menu"; } catch { return false; } })()')) as boolean;
      const data = Buffer.from(await page.screenshot({ type: 'jpeg', quality: 80, fullPage: false }));
      shots.push({ label: 'web menu (phone)', data, width, height: 900 });
      return { shots, qrDecoded: [], web: { items, ld } };
    }
    await page.waitForSelector('body[data-od-fitted]', { timeout: 30_000 });
    const fit = readMenuFit((await page.evaluate('document.body.outerHTML.slice(0, 20000)')) as string);
    const probe = JSON.parse((await page.evaluate(MENU_PAGE_PROBE)) as string) as MenuProbe;
    const qrDecoded: Array<{ want: string; got?: string }> = [];
    for (const q of probe.qr) {
      const data = Buffer.from(await page.screenshot({ type: 'png', clip: { x: q.x, y: q.y, width: Math.max(1, q.w), height: Math.max(1, q.h) }, captureBeyondViewport: true }));
      qrDecoded.push({ want: q.text, got: decodeQrPng(data) });
    }
    const sides = await page.$$('.od-side');
    for (const [i, s] of sides.slice(0, 6).entries()) {
      const box = await s.boundingBox();
      shots.push({ label: sides.length > 1 ? `side ${i + 1}` : 'page', data: Buffer.from(await s.screenshot({ type: 'jpeg', quality: 80 })), width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0) });
    }
    return { probe, fit, shots, qrDecoded };
  } finally {
    await page.close().catch(() => undefined);
  }
}

export async function checkMenu(input: CheckMenuInput): Promise<CheckMenuResult> {
  const loaded = await loadMenuFor(input.workspaceRoot, input.entryPath);
  if ('error' in loaded) return { ok: false, error: loaded.error, findings: [], images: [], shown: [] };
  const raw = loaded.meta.variant ? applyVariant(loaded.raw, loaded.meta.variant) : loaded.raw;
  const valid = validateMenuPlan(raw);
  if (!valid.ok) return { ok: false, error: `The menu no longer validates:\n${valid.errors.map((e) => `- ${e}`).join('\n')}`, findings: [], images: [], shown: [] };
  const plan: MenuPlan = valid.plan;
  const findings = staticMenuFindings(plan);
  const images: CheckMenuResult['images'] = [];
  const shown: string[] = [];
  const runImages: Array<{ label: string; data: Buffer; width: number; height: number }> = [];
  const finish = async (): Promise<CheckMenuResult> => {
    const result: CheckMenuResult = { ok: true, kind: loaded.meta.kind, findings, images, shown };
    if (input.saveRun === false) return result;
    try {
      result.saved = await saveCheckRun(input.workspaceRoot, input.outputDir, input.entryPath, {
        mode: 'menu',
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
    const format = getFormat(loaded.meta.format) ?? plan.format;
    const width = loaded.meta.kind === 'web' ? 390 : format.unit === 'px' ? Math.min(format.width + 40, 4000) : Math.ceil((format.width / 25.4) * 96) + 80;
    const r = await probePage(handle.browser, server.baseUrl, input.entryPath, width);
    if (r.web) {
      const total = plan.sections.reduce((a, s) => a + s.items.length, 0);
      if (r.web.items !== total) findings.push({ id: 'menu-consistency', severity: 'error', message: `The web menu shows ${r.web.items} items; menu.json has ${total}. Render again.` });
      if (!r.web.ld) findings.push({ id: 'menu-consistency', severity: 'warning', message: 'The web menu has no schema.org Menu data. Render again.' });
    } else {
      const sizes = fitSizes(plan, format);
      findings.push(...menuFitFindings(r.fit, sizes.floor, sizes.unit));
      if (r.probe) findings.push(...probeFindings(r.probe, sizes.unit));
      for (const q of r.qrDecoded) {
        if (!q.got) findings.push({ id: 'menu-qr', severity: 'error', message: 'The QR code doesn\'t scan at this size. Give it more room (at least 20 mm) on the back panel.' });
        else if (q.got !== q.want) findings.push({ id: 'menu-qr', severity: 'error', message: `The QR code opens ${q.got}, not ${q.want}.` });
      }
      const recorded = plan.outputs.find((o) => o.kind === 'web')?.url;
      if (recorded && r.qrDecoded.length && r.qrDecoded.every((q) => q.got && q.got !== recorded) && !plan.qr) findings.push({ id: 'menu-qr', severity: 'error', message: `The QR code doesn't open the web menu's link (${recorded}). Run sync_feima_design_menu.` });
    }
    for (const s of r.shots) {
      runImages.push(s);
      images.push({ data: s.data, mime: 'image/jpeg' });
      shown.push(s.label);
    }
  } finally {
    await server.close();
    await handle.close();
  }
  return finish();
}

export function formatCheckMenuResult(r: CheckMenuResult, entryPath: string): string {
  if (!r.ok) return `Check failed: ${r.error}`;
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  const warnings = r.findings.filter((f) => f.severity === 'warning').length;
  return [
    `Menu check of ${entryPath} (${r.kind}): ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`,
    formatMenuFindings(r.findings),
    '',
    r.images.length ? `Screenshots: ${r.shown.join('; ')}.` : 'No browser was found, so only the menu file checks ran (no fit, type size, fold or QR checks).',
    errors ? 'Fix with edit_feima_design_menu (or edit menu.json and render again), then check again.' : 'No errors. Show the restaurant the prices before it goes to print.',
    ...(r.saved ? formatSavedCheckRun(r.saved) : []),
  ].join('\n');
}

export { MENU_DATA_ID };
export type { BookStyle };
