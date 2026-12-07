// sync_feima_design_menu (openspec add-menu-channels): one menu file, every
// output in step. Renders every recorded output again, checks they agree item
// by item, keeps the web menu's link (the printed QR codes point at it) and
// says how to republish it to the same place. With fromSource, the data file
// is imported again first, with guards against a broken spreadsheet.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { DesignSystemInput } from '../photobook/book';
import { readArtifact } from '../vendored/artifactCreate';
import { latestShareFor, readShareRecords, type ShareRecord } from '../workspace/shareRecords';
import type { MenuFinding } from './checks';
import { diffMenus, importMenuData, mergeImport, type MenuColumnMap, type MenuDiff } from './data';
import { loadMenuFor, renderMenuArtifact, type RenderMenuResult } from './menu';
import { applyVariant, validateMenuPlan, type MenuPlan } from './plan';

/** Refresh stops when a price moved by more than this share… */
export const REFRESH_MAX_PRICE_CHANGE = 0.5;
/** …or more than this share of the items disappeared. */
export const REFRESH_MAX_REMOVED = 0.25;

export interface SyncMenuInput {
  workspaceRoot: string;
  outputDir: string;
  /** Any output of the menu, or its menu.json. */
  entryPath: string;
  /** The web menu's published link, to record (the QR codes will point at it). */
  url?: string;
  /** Import the data file again through the kept column map first. */
  fromSource?: boolean;
  /** Go ahead past a refresh guard or a changed link (never in a recurring job). */
  force?: boolean;
  designSystem?: (id: string | undefined) => Promise<DesignSystemInput | undefined>;
  browserPath?: string;
  noBrowser?: boolean;
}

export interface OutputReport {
  kind: string;
  entryPath: string;
  variant?: string;
  changed: string[];
}

export interface SyncMenuResult {
  ok: boolean;
  stopped?: string;
  errors?: string[];
  diff?: MenuDiff;
  render?: RenderMenuResult;
  reports: OutputReport[];
  findings: MenuFinding[];
  republish?: string;
}

/** Item id → price text, as each output shows it. */
export function outputItems(html: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /data-od-menu-item="([^"]+)"[\s\S]*?data-od-price="([^"]*)"/g;
  for (const m of html.matchAll(re)) if (!out.has(m[1])) out.set(m[1], m[2]);
  return out;
}

function expected(plan: MenuPlan): Map<string, string> {
  return new Map(plan.sections.flatMap((s) => s.items.map((i) => [i.id, i.prices.join('/') || 'MP'] as const)));
}

/** Every output agrees with menu.json: same items, same prices (by item id). */
export async function checkMenuConsistency(workspaceRoot: string, menuPath: string, raw: Record<string, unknown>): Promise<MenuFinding[]> {
  const out: MenuFinding[] = [];
  const dir = path.posix.dirname(menuPath);
  for (const o of (Array.isArray(raw.outputs) ? raw.outputs : []) as Array<Record<string, unknown>>) {
    const rel = path.posix.join(dir, String(o.entryPath));
    const html = await fs.readFile(path.resolve(workspaceRoot, rel), 'utf8').catch(() => undefined);
    if (html === undefined) {
      out.push({ id: 'menu-consistency', severity: 'error', where: rel, message: 'This output is missing. Run sync_feima_design_menu.' });
      continue;
    }
    const v = validateMenuPlan(typeof o.variant === 'string' ? applyVariant(raw, o.variant) : raw);
    if (!v.ok) continue;
    const want = expected(v.plan);
    const got = outputItems(html);
    const missing = [...want.keys()].filter((id) => !got.has(id));
    const extra = [...got.keys()].filter((id) => !want.has(id));
    const priced = [...want].filter(([id, p]) => got.has(id) && got.get(id) !== p).map(([id]) => id);
    const problems = [missing.length ? `missing ${missing.slice(0, 5).join(', ')}` : '', extra.length ? `not in menu.json: ${extra.slice(0, 5).join(', ')}` : '', priced.length ? `other prices for ${priced.slice(0, 5).join(', ')}` : ''].filter(Boolean);
    if (problems.length) out.push({ id: 'menu-consistency', severity: 'error', where: rel, item: missing[0] ?? priced[0] ?? extra[0], message: `This output doesn't match menu.json (${problems.join('; ')}). It was changed by hand or not rendered again: run sync_feima_design_menu.` });
  }
  return out;
}

/** Whether a refresh looks like a broken data file rather than a new menu. */
export function refreshGuard(diff: MenuDiff, before: number): string | undefined {
  const big = diff.repriced.filter((r) => r.from.some((p, i) => r.to[i] !== undefined && p > 0 && Math.abs(r.to[i] - p) / p > REFRESH_MAX_PRICE_CHANGE));
  if (big.length) return `${big.map((r) => `${r.name} ${r.from.join('/')} → ${r.to.join('/')}`).slice(0, 5).join(', ')} changed by more than half.`;
  if (before && diff.removed.length / before > REFRESH_MAX_REMOVED) return `${diff.removed.length} of ${before} items disappeared from the data file.`;
  return undefined;
}

export async function syncMenu(input: SyncMenuInput): Promise<SyncMenuResult> {
  const fail = (errors: string[]): SyncMenuResult => ({ ok: false, errors, reports: [], findings: [] });
  const entry = input.entryPath.split(path.sep).join('/');
  let menuPath: string;
  let raw: Record<string, unknown>;
  if (entry.endsWith('.json')) {
    menuPath = entry;
    try {
      raw = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, menuPath), 'utf8')) as Record<string, unknown>;
    } catch {
      return fail([`Couldn't read ${menuPath}.`]);
    }
  } else {
    const loaded = await loadMenuFor(input.workspaceRoot, entry);
    if ('error' in loaded) return fail([loaded.error]);
    menuPath = loaded.menuPath;
    raw = loaded.raw;
  }
  const dir = path.posix.dirname(menuPath);
  const outputs = (Array.isArray(raw.outputs) ? raw.outputs : []) as Array<Record<string, unknown>>;
  const before = new Map<string, Map<string, string>>();
  for (const o of outputs) {
    const html = await fs.readFile(path.resolve(input.workspaceRoot, dir, String(o.entryPath)), 'utf8').catch(() => '');
    before.set(String(o.entryPath), outputItems(html));
  }

  // The web menu's link: what the menu records, what the last publish recorded, and what was passed.
  const web = outputs.find((o) => o.kind === 'web');
  let share: ShareRecord | undefined;
  if (web) {
    const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: path.posix.join(dir, String(web.entryPath)) }).catch(() => null);
    const records = readShareRecords(art?.manifest);
    share = records.length ? records.reduce((a, b) => (a.publishedAt > b.publishedAt ? a : b)) : undefined;
    if (share && !latestShareFor(records, share.provider)) share = undefined;
  }
  const recorded = typeof web?.url === 'string' ? web.url : undefined;
  const newUrl = input.url ?? (!recorded ? share?.url : undefined);
  if (recorded && input.url && input.url !== recorded && !input.force)
    return { ok: false, stopped: `The web menu is recorded at ${recorded}, and you passed ${input.url}. Printed QR codes point at ${recorded}, so they would stop working. Republish to the same place, or pass force: true if the restaurant will reprint the QR codes.`, reports: [], findings: [] };
  if (recorded && share && share.url !== recorded && !input.force)
    return { ok: false, stopped: `The web menu was last published to ${share.url}, but the printed QR codes point at ${recorded}. Publish it again to ${recorded} (the same site and path), or pass url and force: true if the codes will be reprinted.`, reports: [], findings: [] };

  // Refresh from the data file.
  let diff: MenuDiff | undefined;
  let next = raw;
  if (input.fromSource) {
    const source = raw.source && typeof raw.source === 'object' ? (raw.source as Record<string, unknown>) : undefined;
    if (typeof source?.data !== 'string') return fail(['This menu wasn\'t made from a data file, so there is nothing to refresh from. Pass data to render_feima_design_menu first.']);
    let imp;
    try {
      imp = await importMenuData(input.workspaceRoot, source.data, source.columns as MenuColumnMap | undefined, source.sheet as string | undefined);
    } catch (err) {
      return fail([err instanceof Error ? err.message : String(err)]);
    }
    if (!imp.sections.length) return fail(imp.warnings);
    next = mergeImport(raw, imp);
    diff = diffMenus(raw, next);
    const count = ((raw.sections ?? []) as Array<{ items?: unknown[] }>).reduce((a, s) => a + (s.items?.length ?? 0), 0);
    const guard = refreshGuard(diff, count);
    if (guard && !input.force) return { ok: false, stopped: `Stopped before changing anything: ${guard} That is more often a broken spreadsheet than a new menu. Check ${source.data}; if it is right, run the sync again with force: true (in a recurring job, ask the owner).`, diff, reports: [], findings: [] };
  }
  if (newUrl && web) {
    next = { ...next, outputs: outputs.map((o) => (o === web ? { ...o, url: newUrl } : o)) };
  }
  const printOut = outputs.find((o) => o.kind === 'print' && !o.variant);
  const render = await renderMenuArtifact({
    workspaceRoot: input.workspaceRoot,
    outputDir: input.outputDir,
    menu: next,
    menuPath,
    entryPath: printOut ? path.posix.join(dir, String(printOut.entryPath)) : undefined,
    variants: outputs.filter((o) => typeof o.variant === 'string').map((o) => String(o.variant)),
    designSystem: input.designSystem,
    browserPath: input.browserPath,
    noBrowser: input.noBrowser,
  });
  if (!render.ok) return fail(render.errors ?? ['The menu could not be rendered.']);
  const after = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, menuPath), 'utf8')) as Record<string, unknown>;
  const reports: OutputReport[] = [];
  for (const o of render.outputs) {
    const rel = path.posix.relative(dir, o.entryPath);
    const now = outputItems(await fs.readFile(path.resolve(input.workspaceRoot, o.entryPath), 'utf8'));
    const was = before.get(rel) ?? new Map<string, string>();
    const changed: string[] = [];
    for (const [id, p] of now) if (!was.has(id)) changed.push(`+${id}`);
      else if (was.get(id) !== p) changed.push(`${id} ${was.get(id)} → ${p}`);
    for (const id of was.keys()) if (!now.has(id)) changed.push(`-${id}`);
    reports.push({ kind: o.kind, entryPath: o.entryPath, variant: o.variant, changed });
  }
  const findings = [...render.findings, ...(await checkMenuConsistency(input.workspaceRoot, menuPath, after))];
  const webOut = render.outputs.find((o) => o.kind === 'web');
  const url = (after.outputs as Array<Record<string, unknown>> | undefined)?.find((o) => o.kind === 'web')?.url as string | undefined;
  let republish: string | undefined;
  if (webOut) {
    if (url) {
      republish = `Republish ${webOut.entryPath} to the same place${share?.siteRef ? ` (${share.provider}, ${share.siteRef})` : share ? ` (${share.provider})` : ''} with publish_feima_design_artifact so ${url} shows the new menu. The link must not change: the printed QR codes open it.`;
    } else {
      republish = `The web menu isn't published yet. Publish ${webOut.entryPath} with publish_feima_design_artifact (a lasting host, not a temporary link, since printed QR codes will open it), then run sync_feima_design_menu with url set to its link to put the QR code on the printed menu.`;
    }
  }
  return { ok: true, diff, render, reports, findings, republish };
}

export function formatSyncMenuResult(r: SyncMenuResult): string {
  if (r.stopped) return [`Sync stopped: ${r.stopped}`, ...(r.diff ? [formatDiff(r.diff)] : [])].join('\n');
  if (!r.ok) return ['Sync failed:', ...(r.errors ?? []).map((e) => `- ${e}`)].join('\n');
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  return [
    r.diff ? formatDiff(r.diff) : '',
    'Rendered every output from menu.json:',
    ...r.reports.map((o) => `- ${o.kind}${o.variant ? ` (${o.variant})` : ''}: ${o.entryPath}: ${o.changed.length ? o.changed.slice(0, 8).join('; ') + (o.changed.length > 8 ? `; and ${o.changed.length - 8} more` : '') : 'no item changed'}`),
    `Checks: ${errors} error${errors === 1 ? '' : 's'}.`,
    ...r.findings.filter((f) => f.severity !== 'info').map((f) => `- [${f.severity}] ${f.id}${f.where ? ` (${f.where})` : ''}: ${f.message}`),
    r.republish ?? '',
  ]
    .filter(Boolean)
    .join('\n');
}

function formatDiff(d: MenuDiff): string {
  const parts = [d.added.length ? `new: ${d.added.join(', ')}` : '', d.removed.length ? `removed: ${d.removed.join(', ')}` : '', d.repriced.length ? `re-priced: ${d.repriced.map((r) => `${r.name} ${r.from.join('/')} → ${r.to.join('/')}`).join(', ')}` : ''].filter(Boolean);
  return parts.length ? `From the data file: ${parts.join('; ')}.` : 'The data file has no changes.';
}
