// Plan edits for photo books (openspec add-photo-book-steering): every
// change to a book is a change to its album.json, applied here and rendered
// again, never an edit of the HTML. Edits are all-or-nothing: the whole plan
// is validated after applying them, and if any fails nothing is written.
// Each edit keeps the plan before it in <book folder>/.album-history/, so
// `undo` can restore it; the folder is hidden, so shared copies skip it.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { PrintHouse } from '../poster/printHouses';
import { readPhotoSet } from '../photos/photoSet';
import { resolveArtifactComments } from '../workspace/artifactComments';
import { readArtifact } from '../vendored/artifactCreate';
import { checkPhotoBook, photoBookMetadata, renderPhotoBookArtifact, type CheckPhotoBookResult, type DesignSystemInput, type RenderPhotoBookResult } from './book';
import type { BookFinding } from './checks';
import { getLayout, type LayoutDef } from './layouts';
import { ALBUM_PLAN_FILE, validateAlbumPlan } from './plan';

export const BOOK_HISTORY_DIR = '.album-history';
export const BOOK_HISTORY_LIMIT = 20;

export type BookEdit =
  | { op: 'swap'; spread: number; slot: string; photo: number; focus?: [number, number] }
  | { op: 'layout'; spread: number; layout: string }
  | { op: 'move'; spread: number; slot: string; toSpread: number; toSlot: string }
  | { op: 'focus'; spread: number; slot: string; focus: [number, number] }
  | { op: 'caption'; spread: number; slot: string; text: string }
  | { op: 'spreads'; chapter: number | string; spreads: unknown[] };

export const BOOK_EDIT_OPS = ['swap', 'layout', 'move', 'focus', 'caption', 'spreads'] as const;

export interface EditPhotoBookInput {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  edits?: unknown[];
  /** Restore the plan from before the last `undo` edits instead (1 = the last edit). */
  undo?: number;
  designSystem?: (id: string | undefined) => Promise<DesignSystemInput | undefined>;
  printHouse?: (id: string) => Promise<PrintHouse | undefined>;
  browserPath?: string;
  /** Tests: skip the browser check after the render. */
  noCheck?: boolean;
  /** Comments these edits address: marked resolved once the book is rendered. */
  resolvedCommentIds?: string[];
}

export interface EditPhotoBookResult {
  ok: boolean;
  errors: string[];
  /** Spreads the edits touched (1-based). */
  touched: number[];
  render?: RenderPhotoBookResult;
  check?: CheckPhotoBookResult;
  /** Findings for the touched spreads and the whole-book rules. */
  findings: BookFinding[];
  undone?: number;
  historyLeft: number;
  /** Comment ids marked resolved, and ids that matched no comment. */
  resolved?: string[];
  unknownComments?: string[];
}

type RawSpread = { layout?: unknown; slots?: Record<string, unknown> };
type RawPlan = { chapters?: Array<{ title?: unknown; spreads?: RawSpread[] }>; [k: string]: unknown };

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Spread n (1-based, across chapters) in the raw plan. */
function spreadAt(plan: RawPlan, n: number): { chapter: number; index: number; spread: RawSpread } | undefined {
  let count = 0;
  for (const [ci, ch] of (plan.chapters ?? []).entries()) {
    for (const [si, s] of (ch?.spreads ?? []).entries()) {
      if (++count === n) return { chapter: ci, index: si, spread: s };
    }
  }
  return undefined;
}

function spreadCount(plan: RawPlan): number {
  return (plan.chapters ?? []).reduce((n, ch) => n + (ch?.spreads?.length ?? 0), 0);
}

function photoOf(v: unknown): { photo: number; focus?: [number, number] } | undefined {
  if (typeof v === 'number') return { photo: v };
  if (isObj(v) && typeof v.photo === 'number') return { photo: v.photo, ...(Array.isArray(v.focus) ? { focus: v.focus as [number, number] } : {}) };
  return undefined;
}

function isFocus(v: unknown): v is [number, number] {
  return Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && n >= 0 && n <= 1);
}

/** Parses one edit, or says what's wrong with it. */
export function parseBookEdit(raw: unknown, i: number): BookEdit | string {
  const at = `edit ${i + 1}`;
  if (!isObj(raw) || typeof raw.op !== 'string') return `${at}: expected { op: ${BOOK_EDIT_OPS.join(' | ')}, ... }.`;
  const int = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 1;
  const str = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  switch (raw.op) {
    case 'swap':
      if (!int(raw.spread) || !str(raw.slot) || !int(raw.photo)) return `${at} (swap): needs spread, slot and photo.`;
      if (raw.focus !== undefined && !isFocus(raw.focus)) return `${at} (swap): focus must be [x, y], each between 0 and 1.`;
      return { op: 'swap', spread: raw.spread as number, slot: raw.slot as string, photo: raw.photo as number, ...(raw.focus ? { focus: raw.focus as [number, number] } : {}) };
    case 'layout':
      if (!int(raw.spread) || !str(raw.layout)) return `${at} (layout): needs spread and layout.`;
      return { op: 'layout', spread: raw.spread as number, layout: raw.layout as string };
    case 'move':
      if (!int(raw.spread) || !str(raw.slot) || !int(raw.toSpread) || !str(raw.toSlot)) return `${at} (move): needs spread, slot, toSpread and toSlot.`;
      return { op: 'move', spread: raw.spread as number, slot: raw.slot as string, toSpread: raw.toSpread as number, toSlot: raw.toSlot as string };
    case 'focus':
      if (!int(raw.spread) || !str(raw.slot) || !isFocus(raw.focus)) return `${at} (focus): needs spread, slot and focus [x, y] (each between 0 and 1).`;
      return { op: 'focus', spread: raw.spread as number, slot: raw.slot as string, focus: raw.focus as [number, number] };
    case 'caption':
      if (!int(raw.spread) || !str(raw.slot) || typeof raw.text !== 'string') return `${at} (caption): needs spread, slot and text.`;
      return { op: 'caption', spread: raw.spread as number, slot: raw.slot as string, text: raw.text };
    case 'spreads':
      if (!(int(raw.chapter) || str(raw.chapter)) || !Array.isArray(raw.spreads) || !raw.spreads.length) return `${at} (spreads): needs chapter (number from 1, or title) and a non-empty spreads list.`;
      return { op: 'spreads', chapter: raw.chapter as number | string, spreads: raw.spreads };
    default:
      return `${at}: unknown op "${raw.op}". Ops: ${BOOK_EDIT_OPS.join(', ')}.`;
  }
}

/** The photo slots of a layout, in reading order (top to bottom, then left to right). */
function photoSlots(layout: LayoutDef): string[] {
  return layout.slots
    .filter((s) => s.type === 'photo')
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((s) => s.id);
}

/**
 * Applies edits to a copy of the raw plan. Returns the new plan and the
 * touched spreads, or errors naming the edit, spread and slot. The result is
 * still validated by the caller.
 */
export function applyBookEdits(raw: unknown, edits: BookEdit[]): { plan: RawPlan; touched: number[] } | { errors: string[] } {
  const plan = JSON.parse(JSON.stringify(raw)) as RawPlan;
  const errors: string[] = [];
  const touched = new Set<number>();
  const total = spreadCount(plan);
  const need = (n: number, at: string) => {
    const s = spreadAt(plan, n);
    if (!s) errors.push(`${at}: there is no spread ${n} (the book has ${total}).`);
    return s;
  };
  const slotOf = (s: RawSpread, slot: string, n: number, at: string, type?: 'photo' | 'text') => {
    const layout = getLayout(typeof s.layout === 'string' ? s.layout : undefined);
    const def = layout?.slots.find((x) => x.id === slot);
    if (!layout || !def) {
      errors.push(`${at}: spread ${n} (${String(s.layout)}) has no slot "${slot}"${layout ? ` (its slots: ${layout.slots.map((x) => x.id).join(', ')})` : ''}.`);
      return undefined;
    }
    if (type && def.type !== type) {
      errors.push(`${at}: spread ${n}, slot ${slot} holds ${def.type === 'photo' ? 'a photo' : 'text'}.`);
      return undefined;
    }
    s.slots = isObj(s.slots) ? s.slots : {};
    return def;
  };
  for (const [i, e] of edits.entries()) {
    const at = `edit ${i + 1} (${e.op})`;
    if (e.op === 'spreads') {
      const chapters = plan.chapters ?? [];
      const ci = typeof e.chapter === 'number' ? e.chapter - 1 : chapters.findIndex((c) => typeof c?.title === 'string' && c.title.trim().toLowerCase() === String(e.chapter).trim().toLowerCase());
      if (ci < 0 || ci >= chapters.length) {
        errors.push(`${at}: there is no chapter ${JSON.stringify(e.chapter)} (chapters: ${chapters.map((c, k) => `${k + 1}${typeof c?.title === 'string' ? ` ${c.title}` : ''}`).join(', ')}).`);
        continue;
      }
      const before = chapters.slice(0, ci).reduce((n, c) => n + (c?.spreads?.length ?? 0), 0);
      chapters[ci].spreads = e.spreads as RawSpread[];
      // Every spread from this chapter on may have moved.
      const after = spreadCount(plan);
      for (let n = before + 1; n <= Math.max(after, total); n++) if (n <= after) touched.add(n);
      continue;
    }
    const s = need(e.spread, at);
    if (!s) continue;
    if (e.op === 'swap') {
      if (!slotOf(s.spread, e.slot, e.spread, at, 'photo')) continue;
      s.spread.slots![e.slot] = e.focus ? { photo: e.photo, focus: e.focus } : e.photo;
      touched.add(e.spread);
    } else if (e.op === 'focus') {
      if (!slotOf(s.spread, e.slot, e.spread, at, 'photo')) continue;
      const fill = photoOf(s.spread.slots![e.slot]);
      if (!fill) {
        errors.push(`${at}: spread ${e.spread}, slot ${e.slot} has no photo to set a focus on.`);
        continue;
      }
      s.spread.slots![e.slot] = { photo: fill.photo, focus: e.focus };
      touched.add(e.spread);
    } else if (e.op === 'caption') {
      if (!slotOf(s.spread, e.slot, e.spread, at, 'text')) continue;
      s.spread.slots![e.slot] = e.text;
      touched.add(e.spread);
    } else if (e.op === 'move') {
      const to = need(e.toSpread, at);
      if (!to) continue;
      if (!slotOf(s.spread, e.slot, e.spread, at, 'photo') || !slotOf(to.spread, e.toSlot, e.toSpread, at, 'photo')) continue;
      const a = s.spread.slots![e.slot];
      const b = to.spread.slots![e.toSlot];
      if (!photoOf(a)) {
        errors.push(`${at}: spread ${e.spread}, slot ${e.slot} has no photo to move.`);
        continue;
      }
      // A move trades places, so both spreads stay full; a focus stays with its photo.
      s.spread.slots![e.slot] = b;
      to.spread.slots![e.toSlot] = a;
      touched.add(e.spread);
      touched.add(e.toSpread);
    } else if (e.op === 'layout') {
      const next = getLayout(e.layout);
      const prev = getLayout(typeof s.spread.layout === 'string' ? s.spread.layout : undefined);
      if (!next || next.kind !== 'spread') {
        errors.push(`${at}: "${e.layout}" isn't a spread layout.`);
        continue;
      }
      const slots = isObj(s.spread.slots) ? s.spread.slots : {};
      const photos = prev ? photoSlots(prev).map((id) => slots[id]).filter((v) => photoOf(v)) : Object.values(slots).filter((v) => photoOf(v));
      const want = photoSlots(next);
      if (photos.length !== want.length) {
        errors.push(`${at}: spread ${e.spread} holds ${photos.length} photo${photos.length === 1 ? '' : 's'} and ${next.id} takes ${want.length}. Pick a layout for ${photos.length}, or swap or move photos first (the spreads op can rewrite a chapter).`);
        continue;
      }
      const out: Record<string, unknown> = {};
      want.forEach((id, k) => (out[id] = photos[k]));
      // Text carries over by slot id, then by role.
      const texts = prev ? prev.slots.filter((x) => x.type === 'text' && slots[x.id] !== undefined) : [];
      for (const t of next.slots.filter((x) => x.type === 'text')) {
        const same = texts.find((x) => x.id === t.id) ?? texts.find((x) => x.role === t.role);
        if (same) {
          out[t.id] = slots[same.id];
          texts.splice(texts.indexOf(same), 1);
        }
      }
      s.spread.layout = next.id;
      s.spread.slots = out;
      touched.add(e.spread);
    }
  }
  if (errors.length) return { errors };
  return { plan, touched: [...touched].sort((a, b) => a - b) };
}

async function historyFiles(dirAbs: string): Promise<string[]> {
  const names = await fs.readdir(dirAbs).catch(() => [] as string[]);
  return names.filter((n) => /^\d{14}-\d+\.json$/.test(n)).sort();
}

function stamp(now: Date, seq: number): string {
  return `${now.toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${String(seq).padStart(3, '0')}.json`;
}

/** Applies plan edits (or undoes earlier ones), renders the book again and re-checks what changed. */
export async function editPhotoBook(input: EditPhotoBookInput): Promise<EditPhotoBookResult> {
  const fail = (errors: string[]): EditPhotoBookResult => ({ ok: false, errors, touched: [], findings: [], historyLeft: 0 });
  const entryPath = input.entryPath.split(path.sep).join('/');
  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
  const meta = photoBookMetadata(art?.manifest);
  if (!meta) return fail([`${entryPath} isn't a photo book made with render_feima_design_photo_book.`]);
  const dir = path.posix.dirname(entryPath);
  const planRel = path.posix.join(dir, meta.plan ?? ALBUM_PLAN_FILE);
  const planAbs = path.resolve(input.workspaceRoot, planRel);
  const historyAbs = path.resolve(input.workspaceRoot, dir, BOOK_HISTORY_DIR);
  let currentText: string;
  try {
    currentText = await fs.readFile(planAbs, 'utf8');
  } catch {
    return fail([`The plan ${planRel} is missing.`]);
  }
  const current = JSON.parse(currentText) as RawPlan;
  const history = await historyFiles(historyAbs);

  let next: RawPlan;
  let touched: number[];
  let undone: number | undefined;
  let restoreFrom: string[] = [];
  if (input.undo !== undefined) {
    const count = Math.max(1, Math.floor(input.undo));
    if (!history.length) return fail(['There is nothing to undo: no edit has been made with edit_feima_design_photo_book since the book was rendered.']);
    const n = Math.min(count, history.length);
    restoreFrom = history.slice(history.length - n);
    next = JSON.parse(await fs.readFile(path.join(historyAbs, restoreFrom[0]), 'utf8')) as RawPlan;
    undone = n;
    touched = [];
  } else {
    const parsed = (input.edits ?? []).map((e, i) => parseBookEdit(e, i));
    const bad = parsed.filter((p): p is string => typeof p === 'string');
    if (!input.edits?.length) return fail(['Pass edits (a list of { op, ... }) or undo.']);
    if (bad.length) return fail(bad);
    const applied = applyBookEdits(current, parsed as BookEdit[]);
    if ('errors' in applied) return fail(applied.errors);
    next = applied.plan;
    touched = applied.touched;
  }

  // Validate before anything is written: the render refuses an invalid plan and writes nothing.
  const set = typeof next.photoSet === 'string' ? await readPhotoSet(input.workspaceRoot, input.outputDir, next.photoSet) : undefined;
  const valid = validateAlbumPlan(next, set);
  if (!valid.ok) return fail(['Nothing was changed: the plan would no longer be valid.', ...valid.errors]);

  const render = await renderPhotoBookArtifact({
    workspaceRoot: input.workspaceRoot,
    outputDir: input.outputDir,
    plan: next,
    entryPath,
    designSystem: input.designSystem,
    printHouse: input.printHouse,
    browserPath: input.browserPath,
    noBrowser: input.noCheck,
  });
  if (!render.ok) return fail(render.errors ?? ['The book could not be rendered.']);
  if (undone !== undefined) touched = render.changedSpreads ?? [];

  // History: an edit adds the plan before it; an undo drops the entries it restored past.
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
    for (const old of all.slice(0, Math.max(0, all.length - BOOK_HISTORY_LIMIT))) await fs.rm(path.join(historyAbs, old), { force: true });
  }
  const historyLeft = (await historyFiles(historyAbs)).length;

  const wholeBook = new Set<string>(['pages', 'repeat-photo', 'repeat-twin', 'repeat-layout', 'pacing', 'cover-spine']);
  const onTouched = (f: BookFinding) => {
    if (wholeBook.has(f.id) || f.page === undefined) return true;
    const spread = Math.floor(f.page / 2);
    return touched.includes(spread);
  };
  let check: CheckPhotoBookResult | undefined;
  let findings = render.findings.filter(onTouched);
  if (!input.noCheck && touched.length) {
    check = await checkPhotoBook({ workspaceRoot: input.workspaceRoot, outputDir: input.outputDir, entryPath, printHouse: input.printHouse, browserPath: input.browserPath, spreads: touched.slice(0, 6) });
    if (check.ok) findings = check.findings.filter(onTouched);
  }
  let resolved: string[] | undefined;
  let unknownComments: string[] | undefined;
  if (input.resolvedCommentIds?.length) {
    const r = await resolveArtifactComments(input.workspaceRoot, entryPath, input.resolvedCommentIds);
    resolved = r.resolved;
    unknownComments = r.unknown;
  }
  return { ok: true, errors: [], touched, render, check, findings, undone, historyLeft, resolved, unknownComments };
}

export function formatEditPhotoBookResult(r: EditPhotoBookResult, entryPath: string): string {
  if (!r.ok) return [`Nothing was changed in ${entryPath}:`, ...r.errors.map((e) => `- ${e}`)].join('\n');
  const errors = r.findings.filter((f) => f.severity === 'error').length;
  const warnings = r.findings.filter((f) => f.severity === 'warning').length;
  const lines = [
    r.undone !== undefined
      ? `Undid ${r.undone} edit${r.undone === 1 ? '' : 's'} on ${entryPath}; ${r.historyLeft} more can be undone.`
      : `Edited ${entryPath} (album.json) and rendered it again. ${r.historyLeft} edit${r.historyLeft === 1 ? '' : 's'} can be undone (undo: 1).`,
    r.touched.length ? `Spreads changed: ${r.touched.join(', ')}.` : 'No spread changed.',
    `Checks on those spreads and the whole-book rules: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`,
  ];
  for (const f of r.findings) lines.push(`- [${f.severity}] ${f.where}: ${f.message}`);
  if (r.check?.images.length) lines.push(`Screenshots: ${r.check.shown.join('; ')}.`);
  if (r.resolved?.length) lines.push(`Resolved comment${r.resolved.length === 1 ? '' : 's'}: ${r.resolved.join(', ')}.`);
  if (r.unknownComments?.length) lines.push(`No such comment: ${r.unknownComments.join(', ')}.`);
  lines.push('Never edit the book\'s HTML: the next render replaces it. Pass the ids of comments you addressed as resolvedCommentIds here.');
  return lines.join('\n');
}
