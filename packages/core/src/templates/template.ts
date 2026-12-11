// Brand templates with slots (openspec add-brand-template-slots). A template
// is a registered design whose `data-od-field` / `data-od-qr-field` elements
// are named slots described in `metadata.template.slots`; everything else is
// locked. A fill writes the template's HTML with the slot values in place,
// keeps a snapshot of the template it came from, and records
// `metadata.fromTemplate`. The check compares a filled design with that
// snapshot outside the slots (locks by comparison, not by blocking writes).
import { canvaStockMediaOf, CANVA_STOCK_REFUSAL } from '../import/canvaDesign';
import { fileOriginOf, FILE_NOT_OWNED_NOTE, FILE_OWNERSHIP_QUESTION } from '../import/designFile';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { load, type CheerioAPI } from 'cheerio';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import { loadDataTable, rowFileSuffixes, slugifyName } from '../poster/data';
import { qrSvg } from '../poster/qr';
import { getFormat } from '../poster/formats';
import type { Finding } from '../poster/preflight';
import { newUlid } from '../library/ulid';

export type SlotType = 'text' | 'image' | 'link' | 'qr';

export interface TemplateSlot {
  type: SlotType;
  label?: string;
  /** Text: shortest and longest value, in characters. */
  minLength?: number;
  maxLength?: number;
  /** Image: width / height the photo should have, e.g. 1.5 (a hint for the agent). */
  aspect?: number;
  /** Image: the point to keep in view, fractions of the width and height. */
  focus?: [number, number];
  /** Default true: a fill must give a value. */
  required?: boolean;
}

export interface TemplateMeta {
  id: string;
  name: string;
  /** Content hash of the template's HTML when it was last saved. */
  version: string;
  savedAt: string;
  slots: Record<string, TemplateSlot>;
}

export interface FromTemplate {
  templateId: string;
  /** The template's entry path, workspace-relative. */
  templatePath: string;
  /** The template version this design was filled from. */
  version: string;
  values: Record<string, string>;
  /** Snapshot of the template HTML the fill used, beside the design. */
  snapshot: string;
  filledAt: string;
  detached?: boolean;
}

const SLOT_TYPES: SlotType[] = ['text', 'image', 'link', 'qr'];

/** The content hash a template version is named by. */
export function templateVersion(html: string): string {
  return createHash('sha256').update(html).digest('hex').slice(0, 12);
}

function meta(manifest: unknown): Record<string, unknown> {
  const m = (manifest as { metadata?: unknown } | undefined)?.metadata;
  return m && typeof m === 'object' ? (m as Record<string, unknown>) : {};
}

/** `metadata.template`, validated; undefined when the design isn't a template. */
export function readTemplateMeta(manifest: unknown): TemplateMeta | undefined {
  const t = meta(manifest).template as Record<string, unknown> | undefined;
  if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !t.slots || typeof t.slots !== 'object') return undefined;
  const slots: Record<string, TemplateSlot> = {};
  for (const [name, raw] of Object.entries(t.slots as Record<string, unknown>)) {
    const v = validateSlot(raw);
    if (v.ok) slots[name] = v.slot;
  }
  return { id: t.id, name: typeof t.name === 'string' ? t.name : t.id, version: typeof t.version === 'string' ? t.version : '', savedAt: typeof t.savedAt === 'string' ? t.savedAt : '', slots };
}

/** `metadata.fromTemplate`, when the design was filled from a template. */
export function readFromTemplate(manifest: unknown): FromTemplate | undefined {
  const f = meta(manifest).fromTemplate as Record<string, unknown> | undefined;
  if (!f || typeof f !== 'object' || typeof f.templatePath !== 'string' || typeof f.snapshot !== 'string') return undefined;
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries((f.values as Record<string, unknown>) ?? {})) if (typeof v === 'string') values[k] = v;
  return {
    templateId: typeof f.templateId === 'string' ? f.templateId : '',
    templatePath: f.templatePath,
    version: typeof f.version === 'string' ? f.version : '',
    values,
    snapshot: f.snapshot,
    filledAt: typeof f.filledAt === 'string' ? f.filledAt : '',
    ...(f.detached === true ? { detached: true } : {}),
  };
}

/** One slot description from the agent, checked. */
export function validateSlot(raw: unknown): { ok: true; slot: TemplateSlot } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'a slot is an object: { type, label?, minLength?, maxLength?, aspect?, focus?, required? }' };
  const r = raw as Record<string, unknown>;
  const type = (r.type ?? 'text') as SlotType;
  if (!SLOT_TYPES.includes(type)) return { ok: false, error: `type is one of ${SLOT_TYPES.join(', ')}` };
  const slot: TemplateSlot = { type };
  if (typeof r.label === 'string' && r.label.trim()) slot.label = r.label.trim().slice(0, 80);
  for (const key of ['minLength', 'maxLength'] as const) {
    if (r[key] === undefined) continue;
    if (typeof r[key] !== 'number' || !Number.isInteger(r[key]) || (r[key] as number) < 0) return { ok: false, error: `${key} is a whole number of characters` };
    slot[key] = r[key] as number;
  }
  if (slot.minLength !== undefined && slot.maxLength !== undefined && slot.minLength > slot.maxLength) return { ok: false, error: 'minLength is more than maxLength' };
  if (r.aspect !== undefined) {
    if (typeof r.aspect !== 'number' || !(r.aspect > 0.1 && r.aspect < 10)) return { ok: false, error: 'aspect is width / height, between 0.1 and 10' };
    slot.aspect = r.aspect;
  }
  if (r.focus !== undefined) {
    const f = r.focus as unknown[];
    if (!Array.isArray(f) || f.length !== 2 || !f.every((n) => typeof n === 'number' && n >= 0 && n <= 1)) return { ok: false, error: 'focus is [x, y], fractions from 0 to 1' };
    slot.focus = [f[0] as number, f[1] as number];
  }
  if (r.required === false) slot.required = false;
  return { ok: true, slot };
}

interface SlotElement {
  name: string;
  type: SlotType;
  text: string;
  attrs: Record<string, string>;
}

/** The slot elements of a page, in document order (first element per name). */
export function slotElements(html: string): SlotElement[] {
  const $ = load(html);
  const out: SlotElement[] = [];
  const seen = new Set<string>();
  $('[data-od-field], [data-od-qr-field]').each((_, el) => {
    const node = $(el);
    const qr = node.attr('data-od-qr-field');
    const name = (qr ?? node.attr('data-od-field') ?? '').trim();
    if (!name || seen.has(name)) return;
    seen.add(name);
    const tag = (el as { tagName?: string }).tagName?.toLowerCase() ?? '';
    const type: SlotType = qr !== undefined ? 'qr' : tag === 'img' ? 'image' : tag === 'a' ? 'link' : 'text';
    out.push({ name, type, text: node.text().replace(/\s+/g, ' ').trim(), attrs: { ...(node.attr() ?? {}) } });
  });
  return out;
}

/** Proposed slots from the page's fields: type from the element, limits from the current words. */
export function inferSlots(html: string): Record<string, TemplateSlot> {
  const slots: Record<string, TemplateSlot> = {};
  for (const el of slotElements(html)) {
    const slot: TemplateSlot = { type: el.type, label: el.name.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) };
    if (el.type === 'text') slot.maxLength = Math.max(12, Math.ceil((el.text.length * 1.5) / 5) * 5);
    if (el.type === 'image') {
      const w = Number(el.attrs.width);
      const h = Number(el.attrs.height);
      if (w > 0 && h > 0) slot.aspect = Math.round((w / h) * 100) / 100;
    }
    slots[el.name] = slot;
  }
  return slots;
}

function describe($: CheerioAPI, el: unknown): string {
  const node = $(el as never);
  const tag = ((el as { tagName?: string }).tagName ?? '').toLowerCase();
  const id = node.attr('id');
  const odId = node.attr('data-od-id');
  const cls = (node.attr('class') ?? '').trim().split(/\s+/)[0];
  const label = node.attr('alt') ?? node.attr('aria-label');
  const text = node.text().replace(/\s+/g, ' ').trim().slice(0, 32);
  const name = tag + (id ? `#${id}` : cls ? `.${cls}` : '') + (odId ? ` [data-od-id="${odId}"]` : '');
  return name + (label ? ` "${label}"` : text && tag !== 'style' && tag !== 'script' ? ` "${text}"` : '');
}

/** The page with every slot's content taken out, as a list of element signatures in document order. */
function lockedSignature(html: string): { $: CheerioAPI; elements: unknown[]; sigs: string[] } {
  const $ = load(html);
  $('[data-od-qr-field]').each((_, el) => {
    $(el).empty().removeAttr('data-od-qr');
  });
  $('[data-od-field]').each((_, el) => {
    const tag = ((el as { tagName?: string }).tagName ?? '').toLowerCase();
    if (tag === 'img') $(el).removeAttr('src').removeAttr('srcset').removeAttr('loading');
    else if (tag === 'a') $(el).removeAttr('href');
    else $(el).empty();
  });
  const elements: unknown[] = [];
  const sigs: string[] = [];
  $('*').each((_, el) => {
    const node = el as { tagName?: string; attribs?: Record<string, string>; children?: Array<{ type?: string; data?: string }> };
    const attrs = Object.entries(node.attribs ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v.replace(/\s+/g, ' ').trim()}`)
      .join(' ');
    const own = (node.children ?? []).filter((c) => c.type === 'text').map((c) => (c.data ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ');
    elements.push(el);
    sigs.push(`${node.tagName}|${attrs}|${own}`);
  });
  return { $, elements, sigs };
}

/** Changes to a filled design outside its slots, against the template it was filled from. */
export function compareOutsideSlots(templateHtml: string, designHtml: string, max = 5): string[] {
  const t = lockedSignature(templateHtml);
  const d = lockedSignature(designHtml);
  let start = 0;
  while (start < t.sigs.length && start < d.sigs.length && t.sigs[start] === d.sigs[start]) start++;
  if (start === t.sigs.length && start === d.sigs.length) return [];
  let endT = t.sigs.length - 1;
  let endD = d.sigs.length - 1;
  while (endT >= start && endD >= start && t.sigs[endT] === d.sigs[endD]) {
    endT--;
    endD--;
  }
  const out: string[] = [];
  const pairs = Math.max(endT - start + 1, endD - start + 1);
  for (let i = 0; i < pairs && out.length < max; i++) {
    const te = start + i <= endT ? t.elements[start + i] : undefined;
    const de = start + i <= endD ? d.elements[start + i] : undefined;
    if (te && de) {
      // A change on an ancestor shows on every element up to the change; name the innermost one that differs.
      const tSig = t.sigs[start + i];
      const dSig = d.sigs[start + i];
      if (tSig === dSig) continue;
      const [tTag, tAttrs] = tSig.split('|');
      const [, dAttrs] = dSig.split('|');
      const what = tTag !== dSig.split('|')[0] ? 'was replaced' : tAttrs !== dAttrs ? `changed (${changedAttrs(tAttrs, dAttrs)})` : 'has different text';
      out.push(`${describe(d.$, de)} ${what}`);
    } else if (de) out.push(`${describe(d.$, de)} was added`);
    else if (te) out.push(`${describe(t.$, te)} was removed`);
  }
  return out;
}

function changedAttrs(a: string, b: string): string {
  const parse = (s: string) => new Map(s.split(' ').filter(Boolean).map((kv) => [kv.split('=')[0], kv] as const));
  const ma = parse(a);
  const mb = parse(b);
  const keys = new Set([...ma.keys(), ...mb.keys()]);
  return [...keys].filter((k) => ma.get(k) !== mb.get(k)).slice(0, 3).join(', ');
}

/** Each slot's value against its limits. */
export function slotValueFindings(html: string, slots: Record<string, TemplateSlot>): Finding[] {
  const findings: Finding[] = [];
  const present = new Map(slotElements(html).map((e) => [e.name, e]));
  for (const [name, slot] of Object.entries(slots)) {
    const el = present.get(name);
    const label = slot.label ? `"${slot.label}" (${name})` : `"${name}"`;
    if (!el) {
      findings.push({ check: 'template-lock', severity: 'error', message: `The slot ${label} is gone from the design.`, selector: `[data-od-field="${name}"]` });
      continue;
    }
    const value = el.type === 'image' ? (el.attrs.src ?? '') : el.type === 'link' ? (el.attrs.href ?? '') : el.type === 'qr' ? (el.attrs['data-od-qr'] ?? '') : el.text;
    if (!value.trim()) {
      if (slot.required !== false) findings.push({ check: 'slot-empty', severity: 'error', message: `The slot ${label} is empty.`, selector: `[data-od-field="${name}"]` });
      continue;
    }
    if (el.type !== 'text') continue;
    if (slot.maxLength !== undefined && value.length > slot.maxLength) findings.push({ check: 'slot-too-long', severity: 'error', message: `The slot ${label} has ${value.length} characters; the template allows ${slot.maxLength}. Shorten it.`, selector: `[data-od-field="${name}"]` });
    if (slot.minLength !== undefined && value.length < slot.minLength) findings.push({ check: 'slot-too-short', severity: 'warning', message: `The slot ${label} has ${value.length} characters; the template expects at least ${slot.minLength}.`, selector: `[data-od-field="${name}"]` });
  }
  return findings;
}

/** The check's template findings for a design filled from a template (none for others, or a detached one). */
export async function templateFindings(workspaceRoot: string, entryPath: string): Promise<Finding[]> {
  const art = await readArtifact({ workspaceRoot, entryPath });
  const from = art?.manifest ? readFromTemplate(art.manifest) : undefined;
  if (!art || !from || from.detached) return [];
  const snapshotPath = path.posix.join(path.posix.dirname(entryPath), from.snapshot);
  let templateHtml: string;
  try {
    templateHtml = await fs.readFile(path.join(workspaceRoot, snapshotPath), 'utf8');
  } catch {
    return [{ check: 'template-lock', severity: 'warning', message: `The copy of the template this design was filled from (${snapshotPath}) is missing, so its locks can't be checked. Refill it with fill_feima_design_template (refill), or detach it.` }];
  }
  const tmplArt = await readArtifact({ workspaceRoot, entryPath: from.templatePath }).catch(() => null);
  const slots = (tmplArt?.manifest ? readTemplateMeta(tmplArt.manifest)?.slots : undefined) ?? inferSlots(templateHtml);
  const format = getFormat(typeof meta(art.manifest).format === 'string' ? (meta(art.manifest).format as string) : undefined);
  const severity = format ? 'error' : 'warning';
  const findings: Finding[] = compareOutsideSlots(templateHtml, art.entryContent).map((change) => ({
    check: 'template-lock',
    severity,
    message: `${change}, outside the template's slots. Locked parts come from the template "${from.templateId}": undo the change, change the template itself, or detach this design (fill_feima_design_template with detach) if it should go its own way.`,
  }));
  findings.push(...slotValueFindings(art.entryContent, slots));
  if (tmplArt && templateVersion(tmplArt.entryContent) !== from.version) {
    findings.push({ check: 'template-outdated', severity: 'info', message: `The template "${from.templateId}" changed since this design was filled. fill_feima_design_template with refill brings the changes in and keeps this design's slot values.` });
  }
  return findings;
}

// ── Saving a template ──

export type SaveTemplateResult =
  | { ok: true; saved: boolean; template: TemplateMeta; unbound: string[]; text: string; designId?: string; title?: string }
  | { ok: false; error: string };

/**
 * Turns a registered design into a template. Without confirm it only
 * proposes slots (from the page's data-od-field elements, merged with the
 * given ones); with confirm it saves them.
 */
export async function saveTemplate(input: { workspaceRoot: string; entryPath: string; name?: string; slots?: Record<string, unknown>; confirm?: boolean; now?: Date }): Promise<SaveTemplateResult> {
  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath });
  if (!art) return { ok: false, error: `No design at ${input.entryPath}.` };
  if (!art.manifest) return { ok: false, error: `${input.entryPath} isn't registered. Call register_feima_design_artifact first.` };
  if (canvaStockMediaOf(art.manifest).length) return { ok: false, error: CANVA_STOCK_REFUSAL };
  // A design rebuilt from a file (openspec add-design-file-import): only the owner's work becomes a template.
  const fromFile = fileOriginOf(art.manifest);
  if (fromFile.fromFile && !fromFile.ownership) return { ok: false, error: FILE_OWNERSHIP_QUESTION };
  if (fromFile.ownership === 'not-mine') return { ok: false, error: FILE_NOT_OWNED_NOTE };
  if (readFromTemplate(art.manifest) && !readFromTemplate(art.manifest)?.detached) return { ok: false, error: 'This design was filled from a template. Save the template itself, or detach this design first.' };
  const inferred = inferSlots(art.entryContent);
  if (!Object.keys(inferred).length) return { ok: false, error: 'The design has no slots yet: mark each part that changes from one use to the next with data-od-field="<name>" (text, an img for a photo, an a for a link) or data-od-qr-field="<name>" for a QR code, then call again.' };
  const existing = readTemplateMeta(art.manifest);
  const slots: Record<string, TemplateSlot> = { ...inferred };
  for (const [name, slot] of Object.entries(existing?.slots ?? {})) if (slots[name]) slots[name] = { ...slot, type: slots[name].type };
  for (const [name, raw] of Object.entries(input.slots ?? {})) {
    if (!inferred[name]) return { ok: false, error: `No element has data-od-field="${name}" (or data-od-qr-field). Mark it first, or leave it out.` };
    const v = validateSlot({ type: inferred[name].type, ...(raw as object) });
    if (!v.ok) return { ok: false, error: `Slot "${name}": ${v.error}.` };
    slots[name] = { ...v.slot, type: inferred[name].type };
  }
  const name = input.name?.trim() || existing?.name || (typeof (art.manifest as { title?: unknown }).title === 'string' ? ((art.manifest as { title: string }).title) : path.basename(input.entryPath, '.html'));
  const template: TemplateMeta = { id: existing?.id ?? (slugifyName(name) || 'template'), name, version: templateVersion(art.entryContent), savedAt: (input.now ?? new Date()).toISOString(), slots };
  const lines = Object.entries(slots).map(([n, s]) => `- ${n} (${s.type}${s.label ? `, "${s.label}"` : ''}${s.maxLength !== undefined ? `, up to ${s.maxLength} characters` : ''}${s.minLength !== undefined ? `, at least ${s.minLength}` : ''}${s.aspect ? `, aspect ${s.aspect}` : ''}${s.required === false ? ', optional' : ''})`);
  if (!input.confirm) {
    return { ok: true, saved: false, template, unbound: [], text: [`Proposed slots for the template "${name}" (everything else is locked: layout, logo, colours, type and the slots' own styles):`, ...lines, 'Show these to the person. Adjust labels and limits with slots, then call again with confirm: true once they agree.'].join('\n') };
  }
  const manifest = art.manifest as Record<string, unknown>;
  await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, artifactManifest: { ...manifest, metadata: { ...meta(manifest), template } } });
  return { ok: true, saved: true, template, unbound: [], designId: typeof manifest.id === 'string' ? manifest.id : undefined, title: name, text: [`Saved "${name}" as a template (id ${template.id}, version ${template.version}) with ${lines.length} slot${lines.length === 1 ? '' : 's'}:`, ...lines, 'Make designs from it with fill_feima_design_template; each is checked against the template\'s locks.'].join('\n') };
}

// ── Filling ──

export interface FilledDesign {
  entryPath: string;
  id: string;
  title: string;
  values: Record<string, string>;
  findings: Finding[];
}

export type FillTemplateResult =
  | { ok: true; designs: FilledDesign[]; warnings: string[]; text: string }
  | { ok: false; error: string };

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

const SKIP_COPY = new Set(['exports', '.checks', 'versions', 'node_modules', '.git']);

async function copyFolder(from: string, to: string, skip: (name: string) => boolean): Promise<void> {
  await fs.mkdir(to, { recursive: true });
  for (const e of await fs.readdir(from, { withFileTypes: true })) {
    if (SKIP_COPY.has(e.name) || skip(e.name)) continue;
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) await copyFolder(a, b, () => false);
    else if (e.isFile()) await fs.copyFile(a, b);
  }
}

/** The template's HTML with the values in its slots (text escaped, line breaks kept). */
export async function fillHtml(templateHtml: string, values: Record<string, string>): Promise<string> {
  const $ = load(templateHtml);
  const qrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) if ($(`[data-od-qr-field="${k.replace(/"/g, '\\"')}"]`).length && v) qrs[k] = await qrSvg(v);
  $('[data-od-field]').each((_, el) => {
    const key = $(el).attr('data-od-field') ?? '';
    if (!Object.prototype.hasOwnProperty.call(values, key)) return;
    const value = values[key];
    const tag = ((el as { tagName?: string }).tagName ?? '').toLowerCase();
    if (tag === 'img') $(el).attr('src', value).removeAttr('srcset');
    else if (tag === 'a') $(el).attr('href', value);
    else {
      $(el).empty();
      value.split(/\r?\n/).forEach((line, i) => {
        if (i > 0) $(el).append('<br>');
        $(el).append($('<i></i>').text(line).html() ?? '');
      });
    }
  });
  $('[data-od-qr-field]').each((_, el) => {
    const key = $(el).attr('data-od-qr-field') ?? '';
    if (!qrs[key]) return;
    $(el).html(qrs[key]).attr('data-od-qr', values[key]);
  });
  return $.html();
}

/**
 * Makes designs from a template: one from values, or one per spreadsheet
 * row; or refills a design with its own values from the current template;
 * or detaches a design from its template.
 */
export async function fillTemplate(input: {
  workspaceRoot: string;
  templatePath?: string;
  values?: Record<string, unknown>;
  dataPath?: string;
  sheet?: string;
  nameField?: string;
  /** Where the design goes (one fill only). */
  entryPath?: string;
  /** A design made from a template: fill it again from the template's current version. */
  refill?: string;
  /** A design made from a template: stop applying the template's locks. */
  detach?: string;
  now?: Date;
}): Promise<FillTemplateResult> {
  const now = (input.now ?? new Date()).toISOString();
  if (input.detach) {
    const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.detach });
    const from = art?.manifest ? readFromTemplate(art.manifest) : undefined;
    if (!art || !from) return { ok: false, error: `${input.detach} wasn't made from a template.` };
    const manifest = art.manifest as Record<string, unknown>;
    await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: input.detach, artifactManifest: { ...manifest, metadata: { ...meta(manifest), fromTemplate: { ...from, detached: true } } } });
    return { ok: true, designs: [], warnings: [], text: `Detached ${input.detach} from the template "${from.templateId}": its locks no longer apply and refills skip it. Its other parts can now be edited freely.` };
  }
  let templatePath = input.templatePath;
  let refillValues: Record<string, string> | undefined;
  if (input.refill) {
    const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.refill });
    const from = art?.manifest ? readFromTemplate(art.manifest) : undefined;
    if (!art || !from) return { ok: false, error: `${input.refill} wasn't made from a template.` };
    if (from.detached) return { ok: false, error: `${input.refill} is detached from its template, so it isn't refilled.` };
    templatePath = from.templatePath;
    refillValues = from.values;
  }
  if (!templatePath) return { ok: false, error: 'Pass templatePath: the template\'s entry HTML file.' };
  const tmpl = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: templatePath });
  if (!tmpl) return { ok: false, error: `No template at ${templatePath}.` };
  const template = tmpl.manifest ? readTemplateMeta(tmpl.manifest) : undefined;
  if (!template) return { ok: false, error: `${templatePath} isn't a template yet: save it with save_feima_design_template first.` };
  const version = templateVersion(tmpl.entryContent);
  const warnings: string[] = [];
  if (template.version && template.version !== version) warnings.push(`The template's HTML changed since it was saved as a template; fills use the current HTML. Save it again (save_feima_design_template with confirm) if its slots changed.`);

  // The fills: [values, entryPath] pairs.
  const fills: Array<{ values: Record<string, string>; entryPath: string }> = [];
  const tmplDir = path.posix.dirname(templatePath);
  const base = path.posix.basename(templatePath);
  const place = (suffix: string) => path.posix.join(path.posix.dirname(tmplDir), `${template.id}-${suffix}`, base);
  if (refillValues && input.refill) fills.push({ values: refillValues, entryPath: input.refill });
  else if (input.dataPath) {
    let table;
    try {
      table = await loadDataTable(input.workspaceRoot, input.dataPath, input.sheet);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    const suffixes = rowFileSuffixes(table, input.nameField);
    table.rows.forEach((row, i) => fills.push({ values: Object.fromEntries(Object.keys(template.slots).filter((k) => k in row).map((k) => [k, row[k]])), entryPath: place(suffixes[i]) }));
    const missing = Object.keys(template.slots).filter((k) => !table.columns.includes(k));
    if (missing.length) warnings.push(`No column for slot(s) ${missing.join(', ')}: they keep the template's content.`);
  } else {
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(input.values ?? {})) {
      if (!template.slots[k]) return { ok: false, error: `The template has no slot "${k}". Its slots: ${Object.keys(template.slots).join(', ')}.` };
      if (typeof v !== 'string' && typeof v !== 'number') return { ok: false, error: `Slot "${k}": give the value as text.` };
      values[k] = String(v);
    }
    const nameValue = Object.entries(template.slots).find(([, s]) => s.type === 'text') ? values[Object.entries(template.slots).find(([, s]) => s.type === 'text')![0]] : undefined;
    fills.push({ values, entryPath: input.entryPath ?? place(slugifyName(nameValue ?? '') || now.slice(0, 10)) });
  }
  if (!fills.length) return { ok: false, error: `${input.dataPath} has no rows.` };

  const designs: FilledDesign[] = [];
  for (const fill of fills) {
    const missing = Object.entries(template.slots).filter(([k, s]) => s.required !== false && !(fill.values[k] ?? '').trim()).map(([k]) => k);
    if (missing.length && !refillValues) {
      const label = fills.length > 1 ? `Row ${designs.length + 1}: ` : '';
      if (fills.length === 1) return { ok: false, error: `${label}no value for the required slot(s) ${missing.join(', ')}.` };
      warnings.push(`${label}no value for ${missing.join(', ')}; that design keeps the template's content there.`);
    }
    const dirAbs = path.join(input.workspaceRoot, path.posix.dirname(fill.entryPath));
    const isNew = !(await exists(path.join(input.workspaceRoot, fill.entryPath)));
    if (isNew && path.posix.dirname(fill.entryPath) !== tmplDir) {
      const entryBase = path.posix.basename(fill.entryPath);
      await copyFolder(path.join(input.workspaceRoot, tmplDir), dirAbs, (n) => n === base || n === entryBase || n.endsWith('.artifact.json') || n.endsWith('.template.html'));
    }
    // Photos given as workspace files are copied in beside the design.
    const values = { ...fill.values };
    for (const [k, v] of Object.entries(values)) {
      const slot = template.slots[k];
      if (slot?.type !== 'image' || !v || /^(https?:|data:)/.test(v)) continue;
      const abs = path.resolve(input.workspaceRoot, v);
      if (!abs.startsWith(path.resolve(input.workspaceRoot)) || !(await exists(abs))) continue;
      const assets = path.join(dirAbs, 'assets');
      await fs.mkdir(assets, { recursive: true });
      const target = path.join(assets, path.basename(abs));
      if (path.resolve(target) !== abs) await fs.copyFile(abs, target);
      values[k] = `assets/${path.basename(abs)}`;
    }
    const html = await fillHtml(tmpl.entryContent, values);
    const entryBase = path.posix.basename(fill.entryPath).replace(/\.html?$/i, '');
    const snapshot = `.${entryBase}.template.html`;
    await fs.mkdir(dirAbs, { recursive: true });
    await fs.writeFile(path.join(dirAbs, path.posix.basename(fill.entryPath)), html);
    await fs.writeFile(path.join(dirAbs, snapshot), tmpl.entryContent);
    const tmplManifest = (tmpl.manifest ?? {}) as Record<string, unknown>;
    const old = isNew ? undefined : await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: fill.entryPath });
    const prior = (old?.manifest ?? {}) as Record<string, unknown>;
    const tmplMeta = { ...meta(tmplManifest) };
    delete tmplMeta.template;
    delete tmplMeta.proof;
    delete tmplMeta.rehearsal;
    const firstText = Object.entries(template.slots).find(([k, s]) => s.type === 'text' && values[k]);
    const title = typeof prior.title === 'string' ? prior.title : `${template.name}${firstText ? `: ${values[firstText[0]]}` : ''}`;
    const fromTemplate: FromTemplate = { templateId: template.id, templatePath, version, values: fill.values, snapshot, filledAt: now };
    const id = typeof prior.id === 'string' ? prior.id : newUlid();
    const manifest: Record<string, unknown> = { id, kind: tmplManifest.kind ?? 'html', renderer: tmplManifest.renderer ?? 'html', exports: tmplManifest.exports ?? ['html'], title, ...(tmplManifest.designSystemId ? { designSystemId: tmplManifest.designSystemId } : {}), ...(isNew ? {} : prior), metadata: { ...tmplMeta, ...(isNew ? {} : meta(prior)), fromTemplate } };
    delete (manifest.metadata as Record<string, unknown>).template;
    await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: fill.entryPath, artifactManifest: manifest });
    designs.push({ entryPath: fill.entryPath, id, title, values: fill.values, findings: slotValueFindings(html, template.slots) });
  }
  const verb = refillValues ? 'Refilled' : 'Made';
  const lines = [`${verb} ${designs.length} design${designs.length === 1 ? '' : 's'} from the template "${template.name}" (version ${version}):`];
  for (const d of designs) {
    lines.push(`- ${d.entryPath}${d.findings.length ? `: ${d.findings.map((f) => f.message).join(' ')}` : ''}`);
  }
  lines.push(...warnings);
  lines.push('Each records the template and version it came from. Check each with check_feima_design_artifact: it reports any change outside the slots (template-lock) and slot values against their limits.');
  return { ok: true, designs, warnings, text: lines.join('\n') };
}

/** Designs in the given manifests that were filled from a template, with whether they are on its current version. */
export async function templateUsage(workspaceRoot: string, templatePath: string, designs: string[]): Promise<{ current: string[]; outdated: string[]; detached: string[] }> {
  const tmpl = await readArtifact({ workspaceRoot, entryPath: templatePath });
  const version = tmpl ? templateVersion(tmpl.entryContent) : '';
  const out = { current: [] as string[], outdated: [] as string[], detached: [] as string[] };
  for (const d of designs) {
    const art = await readArtifact({ workspaceRoot, entryPath: d }).catch(() => null);
    const from = art?.manifest ? readFromTemplate(art.manifest) : undefined;
    if (!from || from.templatePath !== templatePath) continue;
    if (from.detached) out.detached.push(d);
    else if (from.version === version) out.current.push(d);
    else out.outdated.push(d);
  }
  return out;
}
