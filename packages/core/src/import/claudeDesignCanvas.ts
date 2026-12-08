// Claude Design canvas import (openspec add-claude-design-import). A canvas is
// `project/canvas.json` (boards, order, sizes) plus one `<name>.dc.html` per
// artboard: HTML inside <x-dc data-props>, `{{hole}}` lookups filled by a
// `DCLogic` class's renderVals(), <sc-if>, <sc-for> and <dc-import> for
// children, uploads at /_blob/<id>. The agent reads the canvas with its own
// Artifact tool and saves the files in a folder; this turns each artboard into
// a plain HTML design under <outputDir>/imports/<canvas>/ (holes filled,
// conditionals, repeats and children expanded, uploads saved beside it,
// prototype links kept as relative links) and registers it with
// metadata.source. The format belongs to the Design type and can change: what
// can't be converted is still imported and named in `import-partial` findings,
// and a release this converter wasn't tested on gets `import-format-unknown`.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as vm from 'node:vm';
import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';
import type { Finding } from '../poster/preflight';
import type { Moment, MomentStep } from '../generation/moments';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import { artboardContentHash, readExportMark } from '../export/claudeDesignMark';
import type { JsonRecord } from '../vendored/artifactManifest';

export const IMPORTS_DIR = 'imports';
/** Releases of the Design type's canvas format this converter has been checked against (filled in by the probe, task 1.1). */
export const TESTED_CANVAS_RELEASES: readonly string[] = [];
const MAX_BOARDS = 40;
const MAX_IMPORT_DEPTH = 5;
const RENDER_TIMEOUT_MS = 1000;
const MAX_SUGGESTED_MOMENTS = 3;
const KNOWN_TAGS = new Set(['x-dc', 'sc-if', 'sc-else', 'sc-for', 'dc-import']);

export interface CanvasBoard {
  /** The artboard's name: its file is `<name>.dc.html`. */
  name: string;
  file: string;
  width?: number;
  height?: number;
  /** `expand: "fill"`: the artboard fills the window, so the design is a fluid page. */
  fluid: boolean;
  interactive: boolean;
}

export interface ParsedCanvas {
  title?: string;
  release?: string;
  boards: CanvasBoard[];
}

export interface CanvasImportInput {
  workspaceRoot: string;
  outputDir?: string;
  /** Workspace-relative folder holding canvas.json (or project/canvas.json), the artboard files and the saved uploads. */
  folder: string;
  /** The canvas's claude.ai link, recorded as the designs' source. */
  url: string;
  /** Folder name under imports/; from the canvas title when omitted. */
  name?: string;
  /** Run each artboard's renderVals() (default true). The hosted server passes false and imports with the defaults. */
  runLogic?: boolean;
  now?: Date;
}

export interface ImportedBoard {
  board: string;
  entryPath: string;
  status: 'new' | 'changed' | 'unchanged';
  fluid: boolean;
  findings: Finding[];
  /** The kit design this artboard was exported from (data-od-export), and whether it was edited on the canvas since. */
  exportedFrom?: { entryPath: string; editedOnCanvas: boolean };
}

export type CanvasImportResult =
  | {
      ok: true;
      canvas: string;
      dir: string;
      collectionId?: string;
      designs: ImportedBoard[];
      removed: string[];
      suggestedMoments: Array<{ entryPath: string; moments: Array<Pick<Moment, 'title' | 'viewport' | 'steps' | 'expect'>> }>;
      findings: Finding[];
    }
  | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : undefined);

export function slugifyCanvasPart(text: string, fallback = 'canvas'): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/, '') || fallback
  );
}

/** Reads canvas.json tolerantly: `boards` as a list or a map, an optional `order`, sizes as w/h or width/height. */
export function parseCanvasJson(raw: unknown): ParsedCanvas | { error: string } {
  if (!isRecord(raw)) return { error: 'canvas.json is not an object.' };
  const list: Array<Record<string, unknown>> = Array.isArray(raw.boards)
    ? raw.boards.filter(isRecord)
    : isRecord(raw.boards)
      ? Object.entries(raw.boards).map(([key, v]) =>
          // The Design type keys boards by file ("Main.dc.html"); the board's own title names it.
          /\.dc\.html$/i.test(key)
            ? { name: isRecord(v) && typeof v.title === 'string' && v.title.trim() ? v.title : key.replace(/\.dc\.html$/i, ''), file: key, ...(isRecord(v) ? v : {}) }
            : { name: key, ...(isRecord(v) ? v : {}) },
        )
      : [];
  if (list.length === 0) return { error: 'canvas.json lists no boards.' };
  const boards: CanvasBoard[] = [];
  for (const b of list) {
    const file = typeof b.file === 'string' ? b.file : typeof b.src === 'string' ? b.src : undefined;
    const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim() : typeof b.id === 'string' ? b.id : file ? path.posix.basename(file).replace(/\.dc\.html$/i, '') : undefined;
    if (!name) continue;
    boards.push({
      name,
      file: file ?? `${name}.dc.html`,
      width: num(b.w) ?? num(b.width),
      height: num(b.h) ?? num(b.height),
      fluid: b.expand === 'fill',
      interactive: b.is_interactive === true || b.isInteractive === true || b.interactive === true,
    });
  }
  const order = Array.isArray(raw.order) ? raw.order.filter((x): x is string => typeof x === 'string') : [];
  if (order.length) {
    const rank = (b: CanvasBoard) => {
      const i = order.findIndex((o) => o === b.name || o === b.file || o === b.file.replace(/\.dc\.html$/i, ''));
      return i === -1 ? Number.MAX_SAFE_INTEGER : i;
    };
    boards.sort((a, b) => rank(a) - rank(b));
  }
  const title = typeof raw.title === 'string' ? raw.title : typeof raw.name === 'string' ? raw.name : undefined;
  const release = ['release', 'version', 'formatVersion', 'runtime'].map((k) => raw[k]).find((v) => typeof v === 'string' || typeof v === 'number');
  return { title, release: release === undefined ? undefined : String(release), boards };
}

/** Props from <x-dc data-props>: `{ name: value }` or `{ name: { default: value } }`. */
function propsOf(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, isRecord(v) && 'default' in v ? v.default : v]));
  } catch {
    return {};
  }
}

/**
 * Runs the artboard's DCLogic.renderVals(props) in a fresh context: no host objects
 * (a null-prototype global, props passed as JSON text, the result read back as a
 * string), no require, fetch or eval, microtasks inside the 1 s limit. Node's vm is
 * not a security boundary, so the hosted server doesn't run it at all (runLogic false).
 */
export function runRenderVals(source: string, props: Record<string, unknown>): { ok: true; vals: Record<string, unknown> } | { ok: false; error: string } {
  let out: unknown;
  try {
    const context = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false }, microtaskMode: 'afterEvaluate' });
    out = vm.runInContext(
      `${source}\n;(function(){ if (typeof DCLogic === 'undefined') return null; var p = JSON.parse(${JSON.stringify(JSON.stringify(props))}); var l = new DCLogic(p); var v = typeof l.renderVals === 'function' ? l.renderVals(p) : null; return v && typeof v === 'object' ? JSON.stringify(v) : null; })()`,
      context,
      { timeout: RENDER_TIMEOUT_MS },
    );
  } catch (err) {
    // Errors thrown inside the context come from its own realm, so they aren't `instanceof Error` here.
    const message = typeof (err as { message?: unknown })?.message === 'string' ? (err as { message: string }).message : String(err);
    return { ok: false, error: message.split('\n')[0] };
  }
  if (typeof out !== 'string') return { ok: true, vals: {} };
  try {
    const vals = JSON.parse(out) as unknown;
    return { ok: true, vals: isRecord(vals) ? vals : {} };
  } catch {
    return { ok: true, vals: {} };
  }
}

function lookup(scope: Record<string, unknown>, expr: string): unknown {
  const parts = expr.trim().split('.').filter(Boolean);
  let v: unknown = scope;
  for (const p of parts) {
    if (v === null || v === undefined) return undefined;
    v = (v as Record<string, unknown>)[p];
  }
  return v;
}

const HOLE = /\{\{\s*([A-Za-z_$][\w$]*(?:\.[\w$]+)*)\s*\}\}/g;

interface ConvertContext {
  folder: string;
  boardName: string;
  findings: Finding[];
  unresolved: Set<string>;
  depth: number;
  runLogic: boolean;
}

function fill(text: string, scope: Record<string, unknown>, ctx: ConvertContext): string {
  return text.replace(HOLE, (_m, expr: string) => {
    const v = lookup(scope, expr);
    if (v === undefined || v === null) {
      ctx.unresolved.add(expr);
      return '';
    }
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
  });
}

function truthy(v: unknown): boolean {
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
}

async function readBoardSource(folder: string, file: string): Promise<string | undefined> {
  // Artboards sit side by side in project/: a name never reaches outside the folder.
  const base = path.basename(file.replace(/\\/g, '/'));
  if (!base || base === '.' || base === '..') return undefined;
  for (const candidate of [base, `${base.replace(/\.dc\.html$/i, '')}.dc.html`]) {
    const text = await fs.readFile(path.join(folder, candidate), 'utf8').catch(() => undefined);
    if (text !== undefined) return text;
  }
  return undefined;
}

/** Expands a node's children in place: holes, <sc-if>, <sc-for>, <dc-import>. */
async function expand($: cheerio.CheerioAPI, parent: AnyNode, scope: Record<string, unknown>, ctx: ConvertContext): Promise<void> {
  const children = [...((parent as Element).children ?? [])];
  for (const child of children) {
    if (child.type === 'text') {
      const t = child as unknown as { data: string };
      t.data = fill(t.data, scope, ctx);
      continue;
    }
    if (child.type !== 'tag' && child.type !== 'script' && child.type !== 'style') continue;
    const el = child as Element;
    const tag = el.tagName.toLowerCase();
    const $el = $(el);
    if (tag === 'sc-if') {
      const raw = $el.attr('test') ?? $el.attr('if') ?? $el.attr('when') ?? $el.attr('cond') ?? $el.attr('value') ?? '';
      const negate = raw.trim().startsWith('!');
      const expr = raw.replace(/^\s*!/, '').replace(/^\{\{|\}\}$/g, '').trim();
      const show = expr ? truthy(lookup(scope, expr)) !== negate : false;
      const elseEl = $el.children('sc-else').first();
      const keep = show ? $el.contents().filter((_, n) => !(n.type === 'tag' && (n as Element).tagName.toLowerCase() === 'sc-else')) : elseEl.contents();
      const holder = $('<div></div>');
      holder.append(keep);
      await expand($, holder[0], scope, ctx);
      $el.replaceWith(holder.contents());
      continue;
    }
    if (tag === 'sc-for') {
      const expr = ($el.attr('each') ?? $el.attr('in') ?? $el.attr('items') ?? $el.attr('of') ?? '').replace(/^\{\{|\}\}$/g, '').trim();
      const as = ($el.attr('as') ?? $el.attr('item') ?? 'item').trim() || 'item';
      const list = lookup(scope, expr);
      const template = $el.html() ?? '';
      const out: string[] = [];
      if (Array.isArray(list)) {
        for (const [i, item] of list.slice(0, 200).entries()) {
          const holder = $('<div></div>').html(template);
          await expand($, holder[0], { ...scope, [as]: item, index: i }, ctx);
          out.push(holder.html() ?? '');
        }
      } else if (expr) {
        ctx.findings.push({ check: 'import-partial', severity: 'warning', message: `Artboard "${ctx.boardName}": <sc-for> over "${expr}" found no list, so it was left empty.` });
      }
      $el.replaceWith(out.join(''));
      continue;
    }
    if (tag === 'dc-import') {
      const src = $el.attr('src') ?? $el.attr('name') ?? $el.attr('component') ?? '';
      const file = src.endsWith('.dc.html') ? src : `${src}.dc.html`;
      const source = src && ctx.depth < MAX_IMPORT_DEPTH ? await readBoardSource(ctx.folder, file) : undefined;
      if (!source) {
        ctx.findings.push({ check: 'import-partial', severity: 'warning', message: `Artboard "${ctx.boardName}": the component ${src || '(unnamed)'} wasn't in the folder${ctx.depth >= MAX_IMPORT_DEPTH ? ' (nested too deep)' : ''}, so it was left out. Read ${file} with the Artifact tool and import again.` });
        $el.remove();
        continue;
      }
      const attrs: Record<string, unknown> = { ...propsOf($el.attr('data-props')) };
      for (const [k, v] of Object.entries(el.attribs)) {
        if (['src', 'name', 'component', 'data-props'].includes(k)) continue;
        const whole = /^\s*\{\{\s*([\w$.]+)\s*\}\}\s*$/.exec(v);
        attrs[k] = whole ? lookup(scope, whole[1]) : fill(v, scope, ctx);
      }
      const inner = await convertFragment(source, attrs, { ...ctx, depth: ctx.depth + 1 });
      $el.replaceWith(inner);
      continue;
    }
    if (tag.includes('-') && (tag.startsWith('sc-') || tag.startsWith('dc-') || tag.startsWith('x-')) && !KNOWN_TAGS.has(tag)) {
      ctx.findings.push({ check: 'import-partial', severity: 'warning', message: `Artboard "${ctx.boardName}": <${tag}> is a canvas element the importer doesn't know; its contents were kept without it.` });
      await expand($, el, scope, ctx);
      $el.replaceWith($el.contents());
      continue;
    }
    for (const [k, v] of Object.entries(el.attribs)) if (v.includes('{{')) el.attribs[k] = fill(v, scope, ctx);
    if (tag !== 'script' && tag !== 'style') await expand($, el, scope, ctx);
  }
}

/** A child component's converted <x-dc> contents. */
async function convertFragment(source: string, props: Record<string, unknown>, ctx: ConvertContext): Promise<string> {
  const $ = cheerio.load(source);
  const logic = takeLogic($);
  const root = $('x-dc').first();
  const base = { ...propsOf(root.attr('data-props')), ...props };
  const scope = logic ? { ...base, ...renderValsOrFinding(logic, base, ctx) } : base;
  const target = root.length ? root : $('body');
  await expand($, target[0], scope, ctx);
  return target.html() ?? '';
}

function takeLogic($: cheerio.CheerioAPI): string | undefined {
  let logic: string | undefined;
  $('script').each((_, s) => {
    const text = $(s).html() ?? '';
    if (/\bclass\s+DCLogic\b/.test(text)) {
      logic = text;
      $(s).remove();
    }
  });
  return logic;
}

function renderValsOrFinding(logic: string, props: Record<string, unknown>, ctx: ConvertContext): Record<string, unknown> {
  if (!ctx.runLogic) {
    ctx.findings.push({ check: 'import-partial', severity: 'warning', message: `Artboard "${ctx.boardName}": its renderVals() wasn't run on this server, so values it computes are left at their defaults or empty.` });
    return {};
  }
  const r = runRenderVals(logic, props);
  if (r.ok) return r.vals;
  ctx.findings.push({ check: 'import-partial', severity: 'warning', message: `Artboard "${ctx.boardName}": its renderVals() failed (${r.error}), so it was imported with its default values.` });
  return {};
}

const BLOB = /\/_blob\/([A-Za-z0-9_-]+)/g;

async function findUploads(folder: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > 4) return;
    for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await walk(p, depth + 1);
      else if (e.isFile() && !/\.(dc\.html|json)$/i.test(e.name)) out.set(e.name.replace(/\.[^.]+$/, ''), p);
    }
  };
  await walk(folder, 0);
  return out;
}

function placeholder(id: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"><rect width="100%" height="100%" fill="#e9e7e2"/><text x="50%" y="50%" font-family="sans-serif" font-size="16" fill="#555" text-anchor="middle">Missing upload ${id}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** The board's own ids (file stem) to the imported design's file name. */
function boardFileName(name: string): string {
  return `${slugifyCanvasPart(name, 'artboard')}.html`;
}

export async function importClaudeDesignCanvas(input: CanvasImportInput): Promise<CanvasImportResult> {
  const outputDir = input.outputDir ?? '.open-design';
  const rootAbs = path.resolve(input.workspaceRoot);
  const folderAbs = path.resolve(rootAbs, input.folder);
  if (folderAbs !== rootAbs && !folderAbs.startsWith(rootAbs + path.sep)) return { ok: false, error: 'folder must be inside the workspace.' };
  if (!/^https:\/\/claude\.ai\//.test(input.url.trim())) return { ok: false, error: 'url must be the canvas\'s claude.ai link (https://claude.ai/...).' };
  let projectAbs = folderAbs;
  let canvasRaw: string | undefined;
  for (const dir of [folderAbs, path.join(folderAbs, 'project')]) {
    canvasRaw = await fs.readFile(path.join(dir, 'canvas.json'), 'utf8').catch(() => undefined);
    if (canvasRaw !== undefined) {
      projectAbs = dir;
      break;
    }
  }
  if (canvasRaw === undefined) return { ok: false, error: `No canvas.json in ${input.folder} or ${input.folder}/project. Read the canvas with your Artifact tool (its project/canvas.json and each artboard's .dc.html) and save the files there first.` };
  let parsed: ParsedCanvas | { error: string };
  try {
    parsed = parseCanvasJson(JSON.parse(canvasRaw));
  } catch {
    return { ok: false, error: 'canvas.json is not valid JSON.' };
  }
  if ('error' in parsed) return { ok: false, error: parsed.error };
  if (parsed.boards.length > MAX_BOARDS) return { ok: false, error: `The canvas has ${parsed.boards.length} artboards; at most ${MAX_BOARDS} are imported at once.` };

  const canvasName = slugifyCanvasPart(input.name?.trim() || parsed.title || new URL(input.url).pathname.split('/').filter(Boolean).pop() || 'canvas');
  const dirRel = path.posix.join(outputDir, IMPORTS_DIR, canvasName);
  const dirAbs = path.join(rootAbs, dirRel);
  await fs.mkdir(path.join(dirAbs, 'uploads'), { recursive: true });
  const findings: Finding[] = [];
  const now = (input.now ?? new Date()).toISOString();

  const uploads = await findUploads(folderAbs);
  const boardIds = new Map<string, string>();
  for (const b of parsed.boards) {
    const stem = boardFileName(b.name).replace(/\.html$/, '');
    for (const key of [b.name, b.file, b.file.replace(/\.dc\.html$/i, ''), path.posix.basename(b.file).replace(/\.dc\.html$/i, '')]) boardIds.set(key.toLowerCase(), stem);
  }
  const boardIdFor = (ref: string): string | undefined => boardIds.get(ref.trim().replace(/^\.\//, '').replace(/[?#].*$/, '').replace(/\.dc\.html$/i, '').toLowerCase()) ?? boardIds.get(path.posix.basename(ref).replace(/\.dc\.html$/i, '').toLowerCase());

  const release = parsed.release;
  const missingUploads = new Set<string>();
  const designs: ImportedBoard[] = [];
  const links = new Map<string, Array<{ to: string; label: string; selector: string }>>();
  const collectionId = parsed.boards.length > 1 ? `canvas-${canvasName}`.slice(0, 64) : undefined;
  let detectedRelease = release;

  for (const [index, board] of parsed.boards.entries()) {
    const source = await readBoardSource(projectAbs, board.file);
    const entryPath = path.posix.join(dirRel, boardFileName(board.name));
    const boardFindings: Finding[] = [];
    if (source === undefined) {
      findings.push({ check: 'import-partial', severity: 'error', message: `Artboard "${board.name}": ${board.file} isn't in the folder, so it wasn't imported. Read it with the Artifact tool and import again.` });
      continue;
    }
    const mark = readExportMark(source);
    const exportedFrom = mark ? { entryPath: mark.entry, editedOnCanvas: artboardContentHash(source) !== mark.hash } : undefined;
    const ctx: ConvertContext = { folder: projectAbs, boardName: board.name, findings: boardFindings, unresolved: new Set(), depth: 0, runLogic: input.runLogic !== false };
    const $ = cheerio.load(source);
    $('script[src]').each((_, s) => {
      const src = $(s).attr('src') ?? '';
      if (/support\.js|dc-runtime|x-dc/i.test(src)) {
        detectedRelease ??= /[?&]v=([\w.-]+)/.exec(src)?.[1] ?? /\/(\d+(?:\.\d+)+)\//.exec(src)?.[1];
        $(s).remove();
      }
    });
    const logic = takeLogic($);
    const root = $('x-dc').first();
    const props = propsOf(root.attr('data-props'));
    const scope = logic ? { ...props, ...renderValsOrFinding(logic, props, ctx) } : props;
    await expand($, (root.length ? root : $('body'))[0], scope, ctx);
    if (root.length) root.replaceWith(root.contents());
    if (ctx.unresolved.size) boardFindings.push({ check: 'import-partial', severity: 'warning', message: `Artboard "${board.name}": no value for ${[...ctx.unresolved].slice(0, 8).map((h) => `{{${h}}}`).join(', ')}; left empty.` });

    // Uploads: saved files beside the design; a missing one becomes a labelled placeholder.
    const rewriteBlob = (value: string): string =>
      value.replace(BLOB, (_m, id: string) => {
        const file = uploads.get(id);
        if (!file) {
          missingUploads.add(id);
          return placeholder(id);
        }
        return `uploads/${id}${path.extname(file)}`;
      });
    $('*').each((_, el) => {
      for (const [k, v] of Object.entries((el as Element).attribs ?? {})) if (v.includes('/_blob/')) (el as Element).attribs[k] = rewriteBlob(v);
    });
    $('style').each((_, s) => {
      const css = $(s).html() ?? '';
      if (css.includes('/_blob/')) $(s).text(rewriteBlob(css));
    });

    // Prototype links between artboards stay links, as relative ones.
    const out: Array<{ to: string; label: string; selector: string }> = [];
    $('[href], [data-dc-goto], [data-goto], [data-link], [data-dc-link]').each((i, el) => {
      const $el = $(el);
      const ref = $el.attr('data-dc-goto') ?? $el.attr('data-goto') ?? $el.attr('data-link') ?? $el.attr('data-dc-link') ?? $el.attr('href') ?? '';
      if (/^(https?:|mailto:|tel:|#|javascript:)/i.test(ref)) return;
      const to = boardIdFor(ref);
      if (!to) return;
      const href = `${to}.html`;
      for (const a of ['data-dc-goto', 'data-goto', 'data-link', 'data-dc-link']) $el.removeAttr(a);
      if ((el as Element).tagName.toLowerCase() === 'a') $el.attr('href', href);
      else {
        $el.removeAttr('href');
        $el.attr('onclick', `location.href='${href}'`);
        if (!$el.attr('role') && (el as Element).tagName.toLowerCase() !== 'button') $el.attr('role', 'link');
      }
      $el.attr('data-od-goto', to);
      const label = $el.text().replace(/\s+/g, ' ').trim() || $el.attr('aria-label') || '';
      out.push({ to, label, selector: `[data-od-goto="${to}"]` });
    });
    links.set(boardFileName(board.name).replace(/\.html$/, ''), out);

    // A plain page: charset, viewport, title, and the artboard's size unless it fills the window.
    if (!$('head meta[charset]').length) $('head').prepend('<meta charset="utf-8">');
    if (!$('head meta[name="viewport"]').length) $('head').append('<meta name="viewport" content="width=device-width, initial-scale=1">');
    if (!$('head title').length) $('head').append(`<title>${board.name.replace(/</g, '&lt;')}</title>`);
    if (!board.fluid && board.width) $('head').append(`<style data-od-canvas-size>html,body{margin:0}body{width:${board.width}px;${board.height ? `min-height:${board.height}px;` : ''}}</style>`);
    $('body').attr('data-od-source', 'claude-design');
    const html = `<!doctype html>\n${$.html().replace(/^<!doctype html>\s*/i, '')}`;
    const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);

    const previous = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
    const prevMeta = isRecord(previous?.manifest?.metadata) ? (previous!.manifest!.metadata as JsonRecord) : {};
    const prevSource = isRecord(prevMeta.source) ? prevMeta.source : undefined;
    const status: ImportedBoard['status'] = !previous ? 'new' : prevSource?.hash === hash ? 'unchanged' : 'changed';
    await fs.writeFile(path.join(rootAbs, entryPath), html);
    await writeArtifactManifest({
      workspaceRoot: input.workspaceRoot,
      entryPath,
      artifactManifest: {
        kind: 'html',
        renderer: 'html',
        exports: ['png', 'pdf', 'html'],
        title: board.name,
        supportingFiles: ['uploads'],
        ...(collectionId ? { collectionId, collectionName: parsed.title ?? canvasName, screenIndex: index } : {}),
        metadata: {
          ...prevMeta,
          source: { kind: 'claude-design', url: input.url.trim(), board: board.name, hash, importedAt: now, ...(detectedRelease ? { release: detectedRelease } : {}), ...(board.width ? { width: board.width, height: board.height } : {}), fluid: board.fluid },
        },
      },
    });
    designs.push({ board: board.name, entryPath, status, fluid: board.fluid, findings: boardFindings, ...(exportedFrom ? { exportedFrom } : {}) });
  }

  // Copy the uploads the designs use.
  for (const [id, file] of uploads) {
    const dest = path.join(dirAbs, 'uploads', `${id}${path.extname(file)}`);
    await fs.copyFile(file, dest).catch(() => undefined);
  }
  if (missingUploads.size) {
    findings.push({ check: 'import-upload-missing', severity: 'warning', message: `Not in the folder, so shown as labelled placeholders: ${[...missingUploads].map((id) => `/_blob/${id}`).join(', ')}. Read each with the Artifact tool (its asset id), save it in the folder and import again.` });
  }
  if (!detectedRelease || !TESTED_CANVAS_RELEASES.includes(detectedRelease)) {
    findings.push({ check: 'import-format-unknown', severity: 'warning', message: `This canvas's format${detectedRelease ? ` (release ${detectedRelease})` : ''} hasn't been checked with the importer yet. Compare the imported designs with the canvas before showing them.` });
  }

  // Designs from an earlier import of this canvas whose artboard is gone.
  const removed: string[] = [];
  for (const f of await fs.readdir(dirAbs).catch(() => [])) {
    if (!f.endsWith('.html') || designs.some((d) => path.posix.basename(d.entryPath) === f)) continue;
    const a = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: path.posix.join(dirRel, f) }).catch(() => null);
    const src = isRecord(a?.manifest?.metadata) && isRecord((a!.manifest!.metadata as JsonRecord).source) ? ((a!.manifest!.metadata as JsonRecord).source as JsonRecord) : undefined;
    if (src?.kind === 'claude-design') removed.push(path.posix.join(dirRel, f));
  }

  return { ok: true, canvas: parsed.title ?? canvasName, dir: dirRel, ...(collectionId ? { collectionId } : {}), designs, removed, suggestedMoments: suggestMoments(parsed.boards, designs, links), findings };
}

/** One moment per flow: from an interactive artboard (or one nothing links to) along its first links. */
function suggestMoments(
  boards: CanvasBoard[],
  designs: ImportedBoard[],
  links: Map<string, Array<{ to: string; label: string; selector: string }>>,
): Array<{ entryPath: string; moments: Array<Pick<Moment, 'title' | 'viewport' | 'steps' | 'expect'>> }> {
  const idOf = (b: CanvasBoard) => boardFileName(b.name).replace(/\.html$/, '');
  const imported = new Map(designs.map((d) => [path.posix.basename(d.entryPath, '.html'), d]));
  const titleOf = new Map(boards.map((b) => [idOf(b), b.name]));
  const linkedTo = new Set([...links.values()].flat().map((l) => l.to));
  const starts = boards.filter((b) => imported.has(idOf(b)) && (links.get(idOf(b))?.length ?? 0) > 0 && (b.interactive || !linkedTo.has(idOf(b))));
  const out: Array<{ entryPath: string; moments: Array<Pick<Moment, 'title' | 'viewport' | 'steps' | 'expect'>> }> = [];
  for (const start of starts.slice(0, MAX_SUGGESTED_MOMENTS)) {
    const steps: MomentStep[] = [];
    const seen = new Set([idOf(start)]);
    let at = idOf(start);
    while (steps.length < 12) {
      const next = (links.get(at) ?? []).find((l) => !seen.has(l.to) && imported.has(l.to));
      if (!next) break;
      steps.push({ action: 'click', target: next.label ? `text=${next.label}` : next.selector });
      seen.add(next.to);
      at = next.to;
    }
    if (steps.length === 0) continue;
    const viewport = start.width !== undefined && start.width <= 500 ? 'phone' : 'desktop';
    out.push({
      entryPath: imported.get(idOf(start))!.entryPath,
      moments: [{ title: `${start.name} to ${titleOf.get(at) ?? at}`.slice(0, 80), viewport, steps, expect: { url: `${at}.html` } }],
    });
  }
  return out;
}

export function formatCanvasImportResult(result: CanvasImportResult): string {
  if (!result.ok) return `Canvas not imported: ${result.error}`;
  const counts = (s: ImportedBoard['status']) => result.designs.filter((d) => d.status === s).length;
  const lines = [
    `Imported "${result.canvas}": ${result.designs.length} artboard${result.designs.length === 1 ? '' : 's'} as designs under ${result.dir} (${counts('new')} new, ${counts('changed')} changed, ${counts('unchanged')} unchanged)${result.collectionId ? `, one collection "${result.collectionId}" so links between them work in the preview, checks and exports` : ''}.`,
    ...result.designs.map((d) => `- ${d.board}: ${d.entryPath}, ${d.status}${d.fluid ? ', fills the window' : ''}${d.findings.length ? `\n${d.findings.map((f) => `  - ${f.severity.toUpperCase()} [${f.check}] ${f.message}`).join('\n')}` : ''}`),
  ];
  const fromKit = result.designs.filter((d) => d.exportedFrom);
  if (fromKit.length) {
    const edited = fromKit.filter((d) => d.exportedFrom!.editedOnCanvas);
    lines.push(
      edited.length
        ? `Exported from the kit and edited on the canvas since: ${edited.map((d) => `${d.board} (from ${d.exportedFrom!.entryPath})`).join(', ')}. Compare each with its kit design (compare_feima_design_before_after) and carry the person's edits over to it; the other ${fromKit.length - edited.length} artboard${fromKit.length - edited.length === 1 ? ' is' : 's are'} as exported.`
        : `All ${fromKit.length} kit artboard${fromKit.length === 1 ? ' is' : 's are'} as exported: nothing was edited on the canvas.`,
    );
  }
  if (result.removed.length) lines.push(`No longer on the canvas (kept, not deleted): ${result.removed.join(', ')}.`);
  for (const f of result.findings) lines.push(`${f.severity.toUpperCase()} [${f.check}] ${f.message}`);
  if (result.suggestedMoments.length) {
    lines.push(
      'Suggested moments from the canvas\'s prototype links: register each design with these (register_feima_design_artifact, moments), then check it:',
      ...result.suggestedMoments.map((s) => `- ${s.entryPath}: ${JSON.stringify(s.moments)}`),
    );
  }
  lines.push('Next: check each design (check_feima_design_artifact). To show them to people, build a showcase (showcase_feima_design' + (result.collectionId ? ` with collectionId "${result.collectionId}"` : '') + '). The canvas itself is never changed; to point its viewers at the showcase, add a link card on the canvas through the Design type\'s own flow.');
  return lines.join('\n');
}
