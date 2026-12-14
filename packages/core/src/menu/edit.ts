// Menu edits (openspec add-menu-format, "edits and comments"): every change
// to a menu is a change to menu.json, applied here and rendered again to every
// output, never an edit of the HTML. All-or-nothing: the whole file is
// validated after the edits, and if any fails nothing is written. Each edit
// keeps the file before it in <menu folder>/.menu-history/ for undo.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { resolveArtifactComments } from '../workspace/artifactComments';
import type { DesignSystemInput } from '../photobook/book';
import { getFormat } from '../poster/formats';
import type { MenuFinding } from './checks';
import { getMenuLayout } from './layouts';
import { checkMenu, loadMenuFor, renderMenuArtifact, type CheckMenuResult, type RenderMenuResult } from './menu';
import { menuSlug, validateMenuPlan } from './plan';

export const MENU_HISTORY_DIR = '.menu-history';
export const MENU_HISTORY_LIMIT = 20;
export const MENU_EDIT_OPS = ['price', 'item', 'move', 'remove', 'soldOut', 'section', 'layout', 'format', 'special'] as const;
export const SPECIALS_ID = 'specials';

export interface EditMenuInput {
  workspaceRoot: string;
  outputDir: string;
  /** Any output of the menu (printed, web or board). */
  entryPath: string;
  edits?: unknown[];
  undo?: number;
  designSystem?: (id: string | undefined) => Promise<DesignSystemInput | undefined>;
  browserPath?: string;
  noCheck?: boolean;
  resolvedCommentIds?: string[];
}

export interface EditMenuResult {
  ok: boolean;
  errors: string[];
  touched: string[];
  render?: RenderMenuResult;
  check?: CheckMenuResult;
  findings: MenuFinding[];
  undone?: number;
  historyLeft: number;
  resolved?: string[];
  unknownComments?: string[];
  republish?: string;
}

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => v !== null && typeof v === 'object' && !Array.isArray(v);
const sectionsOf = (m: Raw): Raw[] => (Array.isArray(m.sections) ? (m.sections as Raw[]) : []);
const itemsOf = (s: Raw): Raw[] => (Array.isArray(s.items) ? (s.items as Raw[]) : (s.items = []) as Raw[]);

function findItem(m: Raw, id: string): { section: Raw; index: number; item: Raw } | undefined {
  for (const section of sectionsOf(m)) {
    const index = itemsOf(section).findIndex((i) => i.id === id || (typeof i.name === 'string' && menuSlug(i.name) === id));
    if (index >= 0) return { section, index, item: itemsOf(section)[index] };
  }
  return undefined;
}

const ITEM_FIELDS = ['name', 'description', 'price', 'prices', 'marketPrice', 'marks', 'photo', 'image', 'signature', 'new', 'soldOut', 'kcal', 'translations'];
const SECTION_FIELDS = ['title', 'note', 'layout', 'priceHeads', 'translations', 'hidden'];

function setFields(target: Raw, set: Raw, allowed: string[]): string | undefined {
  const bad = Object.keys(set).filter((k) => !allowed.includes(k));
  if (bad.length) return `unknown field${bad.length === 1 ? '' : 's'} ${bad.join(', ')} (use ${allowed.join(', ')}).`;
  for (const [k, v] of Object.entries(set)) {
    if (v === null) delete target[k];
    else target[k] = v;
  }
  if ('price' in set) delete target.prices;
  if ('prices' in set) delete target.price;
  return undefined;
}

/** Applies edits to a copy of the menu; returns the new menu and the sections touched, or errors. */
export function applyMenuEdits(menu: Raw, edits: unknown[]): { menu: Raw; touched: string[] } | { errors: string[] } {
  const m = JSON.parse(JSON.stringify(menu)) as Raw;
  const errors: string[] = [];
  const touched = new Set<string>();
  const sectionById = (id: unknown): Raw | undefined => sectionsOf(m).find((s) => s.id === id);
  for (const [i, e] of edits.entries()) {
    const at = `edit ${i + 1}`;
    if (!isObj(e) || typeof e.op !== 'string' || !(MENU_EDIT_OPS as readonly string[]).includes(e.op)) {
      errors.push(`${at}: op is one of ${MENU_EDIT_OPS.join(', ')}.`);
      continue;
    }
    const where = (id: unknown) => (typeof id === 'string' ? findItem(m, id) : undefined);
    switch (e.op) {
      case 'price': {
        const f = where(e.item);
        if (!f) errors.push(`${at}: no item "${String(e.item)}".`);
        else if (e.price === undefined && !Array.isArray(e.prices)) errors.push(`${at}: give price (or prices).`);
        else {
          setFields(f.item, Array.isArray(e.prices) ? { prices: e.prices } : { price: e.price }, ITEM_FIELDS);
          touched.add(String(f.section.id));
        }
        break;
      }
      case 'item': {
        const set = isObj(e.set) ? e.set : undefined;
        if (!set) {
          errors.push(`${at}: give set: { name, price, description, marks, ... }.`);
          break;
        }
        if (typeof e.item === 'string') {
          const f = where(e.item);
          if (!f) errors.push(`${at}: no item "${e.item}". To add one, pass section instead of item.`);
          else {
            const bad = setFields(f.item, set, ITEM_FIELDS);
            if (bad) errors.push(`${at}: ${bad}`);
            touched.add(String(f.section.id));
          }
        } else {
          const s = sectionById(e.section);
          if (!s) {
            errors.push(`${at}: no section "${String(e.section)}" to add the item to.`);
            break;
          }
          const item: Raw = {};
          const bad = setFields(item, set, ITEM_FIELDS);
          if (bad) errors.push(`${at}: ${bad}`);
          const items = itemsOf(s);
          const after = typeof e.after === 'string' ? items.findIndex((x) => x.id === e.after) : -1;
          items.splice(after >= 0 ? after + 1 : items.length, 0, item);
          touched.add(String(s.id));
        }
        break;
      }
      case 'move': {
        const f = where(e.item);
        const to = sectionById(e.section ?? f?.section.id);
        if (!f) errors.push(`${at}: no item "${String(e.item)}".`);
        else if (!to) errors.push(`${at}: no section "${String(e.section)}".`);
        else {
          itemsOf(f.section).splice(f.index, 1);
          const items = itemsOf(to);
          const after = e.after === null || e.after === 'start' ? -1 : typeof e.after === 'string' ? items.findIndex((x) => x.id === e.after) : items.length - 1;
          if (typeof e.after === 'string' && e.after !== 'start' && after < 0) errors.push(`${at}: no item "${e.after}" in section "${String(to.id)}".`);
          items.splice(after + 1, 0, f.item);
          touched.add(String(f.section.id));
          touched.add(String(to.id));
        }
        break;
      }
      case 'remove': {
        const f = where(e.item);
        if (!f) errors.push(`${at}: no item "${String(e.item)}".`);
        else {
          itemsOf(f.section).splice(f.index, 1);
          touched.add(String(f.section.id));
        }
        break;
      }
      case 'soldOut': {
        const f = where(e.item);
        if (!f) errors.push(`${at}: no item "${String(e.item)}".`);
        else {
          if (e.soldOut === false) delete f.item.soldOut;
          else f.item.soldOut = true;
          touched.add(String(f.section.id));
        }
        break;
      }
      case 'section': {
        if (e.remove === true) {
          const idx = sectionsOf(m).findIndex((s) => s.id === e.section);
          if (idx < 0) errors.push(`${at}: no section "${String(e.section)}".`);
          else {
            touched.add(String(e.section));
            sectionsOf(m).splice(idx, 1);
          }
          break;
        }
        const set = isObj(e.set) ? e.set : {};
        if (typeof set.layout === 'string' && !getMenuLayout(set.layout)) {
          errors.push(`${at}: unknown layout "${set.layout}".`);
          break;
        }
        let s = typeof e.section === 'string' ? sectionById(e.section) : undefined;
        if (typeof e.section === 'string' && !s) {
          errors.push(`${at}: no section "${e.section}". To add one, leave section out and give set.title.`);
          break;
        }
        if (!s) {
          if (typeof set.title !== 'string') {
            errors.push(`${at}: a new section needs set.title.`);
            break;
          }
          s = { title: set.title, items: [] };
          const list = sectionsOf(m);
          const after = typeof e.after === 'string' ? list.findIndex((x) => x.id === e.after) : list.length - 1;
          list.splice(after + 1, 0, s);
        }
        const bad = setFields(s, set, SECTION_FIELDS);
        if (bad) errors.push(`${at}: ${bad}`);
        if (typeof e.moveAfter === 'string' || e.moveAfter === null) {
          const list = sectionsOf(m);
          list.splice(list.indexOf(s), 1);
          const after = e.moveAfter === null ? -1 : list.findIndex((x) => x.id === e.moveAfter);
          list.splice(after + 1, 0, s);
        }
        touched.add(String(s.id ?? menuSlug(String(s.title))));
        break;
      }
      case 'layout': {
        if (typeof e.layout !== 'string' || !getMenuLayout(e.layout)) {
          errors.push(`${at}: unknown layout "${String(e.layout)}".`);
          break;
        }
        if (typeof e.section === 'string') {
          const s = sectionById(e.section);
          if (!s) errors.push(`${at}: no section "${e.section}".`);
          else {
            s.layout = e.layout;
            touched.add(e.section);
          }
        } else {
          m.layout = e.layout;
          if (typeof e.pricePlacement === 'string') m.pricePlacement = e.pricePlacement;
          for (const s of sectionsOf(m)) touched.add(String(s.id));
        }
        break;
      }
      case 'format': {
        if (typeof e.format !== 'string' || !getFormat(e.format)?.menu || getFormat(e.format)!.medium !== 'print') {
          errors.push(`${at}: "${String(e.format)}" isn't a printed menu format.`);
          break;
        }
        m.format = e.format;
        if (typeof e.pages === 'number') m.pages = e.pages;
        for (const s of sectionsOf(m)) touched.add(String(s.id));
        break;
      }
      case 'special': {
        // Daily specials: a hidden section shown by the "specials" variant (a board or table tent).
        if (!Array.isArray(e.items)) {
          errors.push(`${at}: give items: [{ name, price, description?, marks? }] (an empty list clears the specials).`);
          break;
        }
        const vid = typeof e.variant === 'string' ? menuSlug(e.variant) : SPECIALS_ID;
        let s = sectionById(SPECIALS_ID);
        if (!s) {
          s = { id: SPECIALS_ID, title: typeof e.title === 'string' ? e.title : "Today's specials", hidden: true, items: [] };
          sectionsOf(m).push(s);
        }
        if (typeof e.title === 'string') s.title = e.title;
        s.items = (e.items as unknown[]).map((x) => (isObj(x) ? { ...x } : x));
        const variants = (Array.isArray(m.variants) ? m.variants : (m.variants = [])) as Raw[];
        if (!variants.some((v) => v.id === vid)) variants.push({ id: vid, name: 'Daily specials', sections: [SPECIALS_ID], ...(typeof e.format === 'string' ? { format: e.format } : { format: 'menu-a6-tent' }) });
        touched.add(SPECIALS_ID);
        break;
      }
    }
  }
  if (errors.length) return { errors };
  return { menu: m, touched: [...touched] };
}

async function historyFiles(dirAbs: string): Promise<string[]> {
  const names = await fs.readdir(dirAbs).catch(() => [] as string[]);
  return names.filter((n) => /^\d{14}-\d+\.json$/.test(n)).sort();
}

function stamp(now: Date, seq: number): string {
  return `${now.toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${String(seq).padStart(3, '0')}.json`;
}

export async function editMenu(input: EditMenuInput): Promise<EditMenuResult> {
  const fail = (errors: string[]): EditMenuResult => ({ ok: false, errors, touched: [], findings: [], historyLeft: 0 });
  const loaded = await loadMenuFor(input.workspaceRoot, input.entryPath.split(path.sep).join('/'));
  if ('error' in loaded) return fail([loaded.error]);
  const menuAbs = path.resolve(input.workspaceRoot, loaded.menuPath);
  const dir = path.posix.dirname(loaded.menuPath);
  const historyAbs = path.resolve(input.workspaceRoot, dir, MENU_HISTORY_DIR);
  const currentText = await fs.readFile(menuAbs, 'utf8');
  const history = await historyFiles(historyAbs);
  let next: Raw;
  let touched: string[] = [];
  let undone: number | undefined;
  let restoreFrom: string[] = [];
  if (input.undo !== undefined) {
    if (!history.length) return fail(['There is nothing to undo: no edit has been made with edit_feima_design_menu yet.']);
    const n = Math.min(Math.max(1, Math.floor(input.undo)), history.length);
    restoreFrom = history.slice(history.length - n);
    next = JSON.parse(await fs.readFile(path.join(historyAbs, restoreFrom[0]), 'utf8')) as Raw;
    // Keep the outputs (and their links) as they are now.
    next.outputs = loaded.raw.outputs;
    undone = n;
  } else {
    if (!input.edits?.length) return fail(['Pass edits (a list of { op, ... }) or undo.']);
    const applied = applyMenuEdits(loaded.raw, input.edits);
    if ('errors' in applied) return fail(applied.errors);
    next = applied.menu;
    touched = applied.touched;
  }
  const valid = validateMenuPlan(next);
  if (!valid.ok) return fail(['Nothing was changed: the menu would no longer be valid.', ...valid.errors]);
  // A new specials variant gets its own printed output.
  const variants = (Array.isArray(next.variants) ? next.variants : []) as Raw[];
  const variantIds = [...new Set([...((Array.isArray(loaded.raw.outputs) ? loaded.raw.outputs : []) as Raw[]).filter((o) => typeof o.variant === 'string').map((o) => String(o.variant)), ...(touched.includes(SPECIALS_ID) ? variants.filter((v) => Array.isArray(v.sections) && (v.sections as string[]).includes(SPECIALS_ID)).map((v) => String(v.id)) : [])])];
  const printOut = ((Array.isArray(loaded.raw.outputs) ? loaded.raw.outputs : []) as Raw[]).find((o) => o.kind === 'print' && !o.variant);
  const render = await renderMenuArtifact({
    workspaceRoot: input.workspaceRoot,
    outputDir: input.outputDir,
    menu: next,
    menuPath: loaded.menuPath,
    entryPath: printOut ? path.posix.join(dir, String(printOut.entryPath)) : undefined,
    variants: variantIds,
    designSystem: input.designSystem,
    browserPath: input.browserPath,
    noBrowser: input.noCheck,
  });
  if (!render.ok) return fail(render.errors ?? ['The menu could not be rendered.']);
  if (undone !== undefined) touched = render.changedSections ?? [];

  await fs.mkdir(historyAbs, { recursive: true });
  if (undone !== undefined) {
    for (const f of restoreFrom) await fs.rm(path.join(historyAbs, f), { force: true });
  } else {
    const now = new Date();
    const last = history[history.length - 1];
    let seq = 1;
    let name = stamp(now, seq);
    while (last && name <= last) name = stamp(now, ++seq);
    await fs.writeFile(path.join(historyAbs, name), currentText);
    const all = await historyFiles(historyAbs);
    for (const old of all.slice(0, Math.max(0, all.length - MENU_HISTORY_LIMIT))) await fs.rm(path.join(historyAbs, old), { force: true });
  }
  const historyLeft = (await historyFiles(historyAbs)).length;

  // Re-check: the fit of every output (from the render) plus the page checks on the printed menu.
  let findings = render.findings.filter((f) => !f.section || touched.includes(f.section) || f.id === 'menu-fit');
  let check: CheckMenuResult | undefined;
  const printEntry = render.outputs.find((o) => o.kind === 'print' && !o.variant)?.entryPath;
  if (!input.noCheck && printEntry && touched.length) {
    check = await checkMenu({ workspaceRoot: input.workspaceRoot, outputDir: input.outputDir, entryPath: printEntry, browserPath: input.browserPath });
    if (check.ok) findings = [...check.findings.filter((f) => !f.section || touched.includes(f.section) || !f.item), ...render.findings.filter((f) => f.id === 'menu-fit' && !/^print(,|$)/.test(f.where ?? ''))];
  }
  let resolved: string[] | undefined;
  let unknownComments: string[] | undefined;
  if (input.resolvedCommentIds?.length) {
    const r = await resolveArtifactComments(input.workspaceRoot, input.entryPath, input.resolvedCommentIds);
    resolved = r.resolved;
    unknownComments = r.unknown;
  }
  const web = ((Array.isArray(next.outputs) ? next.outputs : []) as Raw[]).find((o) => o.kind === 'web' && typeof o.url === 'string');
  const republish = web ? `The web menu is published at ${String(web.url)}: run sync_feima_design_menu to republish it at the same link.` : undefined;
  return { ok: true, errors: [], touched, render, check, findings, undone, historyLeft, resolved, unknownComments, republish };
}

export function formatEditMenuResult(r: EditMenuResult, entryPath: string): string {
  if (!r.ok) return [`Nothing was changed in ${entryPath}:`, ...r.errors.map((e) => `- ${e}`)].join('\n');
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  const warnings = r.findings.filter((f) => f.severity === 'warning').length;
  const lines = [
    r.undone !== undefined ? `Undid ${r.undone} edit${r.undone === 1 ? '' : 's'}; ${r.historyLeft} more can be undone.` : `Edited menu.json and rendered every output again. ${r.historyLeft} edit${r.historyLeft === 1 ? '' : 's'} can be undone (undo: 1).`,
    ...(r.render?.outputs ?? []).map((o) => `- ${o.kind}${o.variant ? ` (${o.variant})` : ''}: ${o.entryPath}${o.fit ? (o.fit.ok ? '' : ' (DOESN\'T FIT)') : ''}`),
    r.touched.length ? `Sections changed: ${r.touched.join(', ')}.` : 'No section changed.',
    `Checks: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`,
    ...r.findings.map((f) => `- [${f.severity}] ${f.id}${f.where ? ` (${f.where})` : ''}: ${f.message}`),
  ];
  if (r.check?.images.length) lines.push(`Screenshots: ${r.check.shown.join('; ')}.`);
  if (r.republish) lines.push(r.republish);
  if (r.resolved?.length) lines.push(`Resolved comment${r.resolved.length === 1 ? '' : 's'}: ${r.resolved.join(', ')}.`);
  if (r.unknownComments?.length) lines.push(`No such comment: ${r.unknownComments.join(', ')}.`);
  lines.push('Never edit the menu\'s HTML: the next render replaces it.');
  return lines.join('\n');
}
