// Kit designs to Claude Design (openspec add-claude-design-canvas-export).
//
// format "claude-design": a Design canvas folder, exports/claude-design/:
//   project/canvas.json      the index (v 3): boards in one row, 80 px apart
//   project/<Board>.dc.html  one artboard per page or screen
//   uploads.json + uploads/  pictures and font files for the agent to upload
//                            (upload_asset), each standing in the artboards
//                            as a placeholder until publish swaps in /_blob/
// format "claude-slides": a Slides deck folder, exports/claude-slides/:
//   project/deck.json, project/deck.css, project/slides/<id>.html
//   (one <section> per slide, 1920×1080, notes in a last <aside>)
//
// The canvas runs no outside scripts, CDNs, iframes, objects or embeds, so a
// page with scripts is taken from the browser's live DOM (what the scripts
// built stays) and canvas, iframe, object, embed and video elements become
// pictures (export-flattened). Each artboard root carries data-od-export
// (entry and content hash) so import_feima_design_canvas can tell which
// artboards were edited on the canvas.

import { createHash } from 'node:crypto';
import { artboardContentHash } from './claudeDesignMark';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as cheerio from 'cheerio';
import type { Finding } from '../poster/preflight';
import { readArtifact } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { findCollectionArtifacts } from '../workspace/collectionScan';
import { chooseFont, GOOGLE_FONT_FAMILIES, googleFontLinks, slugifyCanvaPart } from '../import/canvaDesign';
import { findBrowser } from './browserDiscovery';
import { openArtifactPage } from './artifactPage';
import { loadPage } from './exportArtifact';
import { captureDeckSlides, captureEditableDeck, countSlides } from './deck/captureDeck';
import type { EditableSlide, SceneColor, SceneRun, SceneText } from './deck/slideScene';

export { artboardContentHash, readExportMark } from './claudeDesignMark';

export const CLAUDE_DESIGN_FORMATS = ['claude-design', 'claude-slides'] as const;
export type ClaudeDesignFormat = (typeof CLAUDE_DESIGN_FORMATS)[number];
export const CANVAS_BOARD_GAP = 80;
/** Slides: a div holding more pinned children than this disappears; we stay well under. */
export const SLIDES_MAX_PINNED_PER_DIV = 20;
export const SLIDES_MAX_ELEMENTS = 190;
const UPLOAD_PLACEHOLDER = (n: number): string => `__od_upload_${n}__`;
const FLAT_ATTR = 'data-od-flat';

export function isClaudeDesignFormat(value: unknown): value is ClaudeDesignFormat {
  return typeof value === 'string' && (CLAUDE_DESIGN_FORMATS as readonly string[]).includes(value);
}

export interface ClaudeDesignUpload {
  placeholder: string;
  /** Path relative to the export folder (uploads/…). */
  file: string;
  mime: string;
  bytes: number;
  usedIn: string[];
}

export interface ClaudeDesignBoard {
  file: string;
  title: string;
  entryPath: string;
  width: number;
  height: number;
  fluid: boolean;
  hash: string;
}

export type ClaudeDesignExportResult =
  | {
      ok: true;
      format: ClaudeDesignFormat;
      /** Workspace-relative export folder. */
      dir: string;
      /** Files to publish, relative to dir (project/…). */
      files: string[];
      boards: ClaudeDesignBoard[];
      uploads: ClaudeDesignUpload[];
      findings: Finding[];
      /** Mainly interactive: a plain claude-artifact page keeps it working. */
      interactive: boolean;
      /** Slides only: slides exported as one picture. */
      pictureSlides?: number[];
    }
  | { ok: false; error: string };

export interface ClaudeDesignExportOptions {
  workspaceRoot: string;
  entryPath: string;
  format: ClaudeDesignFormat;
  outputDir?: string;
  browserPath?: string;
  now?: Date;
}

// ── Shared helpers ───────────────────────────────────────────────────────

const esc = (s: string): string => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
const escAttr = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};
const EXT_OF: Record<string, string> = Object.fromEntries(Object.entries(MIME).map(([e, m]) => [m, e]));

/** Collects uploads: local files and data: URIs become numbered placeholders. */
class UploadSet {
  readonly uploads: ClaudeDesignUpload[] = [];
  private byKey = new Map<string, ClaudeDesignUpload>();
  constructor(
    private readonly workspaceRoot: string,
    private readonly exportAbs: string,
    private readonly findings: Finding[],
  ) {}

  /** A buffer as an upload; returns its placeholder. */
  async addBuffer(data: Buffer, mime: string, name: string, board: string): Promise<string> {
    const key = createHash('sha256').update(data).digest('hex');
    const existing = this.byKey.get(key);
    if (existing) {
      if (!existing.usedIn.includes(board)) existing.usedIn.push(board);
      return existing.placeholder;
    }
    const n = this.uploads.length + 1;
    const ext = EXT_OF[mime] ?? (path.extname(name) || '.bin');
    const file = `uploads/${n}-${slugifyCanvaPart(path.basename(name, path.extname(name)), 'file')}${ext}`;
    await fs.mkdir(path.join(this.exportAbs, 'uploads'), { recursive: true });
    await fs.writeFile(path.join(this.exportAbs, file), data);
    const upload: ClaudeDesignUpload = { placeholder: UPLOAD_PLACEHOLDER(n), file, mime, bytes: data.length, usedIn: [board] };
    this.uploads.push(upload);
    this.byKey.set(key, upload);
    return upload.placeholder;
  }

  /** A reference from the page (relative to baseDir): the placeholder, or the reference unchanged when it stays (http, #, blob). */
  async ref(ref: string, baseDirAbs: string, board: string): Promise<string> {
    const r = ref.trim();
    if (!r || r.startsWith('#') || r.startsWith('__od_upload_') || r.startsWith('/_blob/')) return ref;
    if (/^data:/i.test(r)) {
      const m = /^data:([^;,]+)?(;base64)?,(.*)$/is.exec(r);
      if (!m) return ref;
      const mime = (m[1] ?? 'application/octet-stream').toLowerCase();
      const data = m[2] ? Buffer.from(m[3]!, 'base64') : Buffer.from(decodeURIComponent(m[3]!), 'utf8');
      return this.addBuffer(data, mime, `inline${EXT_OF[mime] ?? ''}`, board);
    }
    if (/^(https?:)?\/\//i.test(r)) {
      if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r)) return ref;
      this.findings.push({ check: 'export-external', severity: 'warning', message: `${board}: ${r.slice(0, 120)} is on another site, which the canvas may block. Save it in the design's assets/ and export again to carry it as an upload.` });
      return ref;
    }
    if (/^(mailto:|tel:|javascript:|blob:|about:)/i.test(r)) return ref;
    const clean = decodeURIComponent(r.replace(/[?#].*$/, ''));
    const abs = path.resolve(clean.startsWith('/') ? this.workspaceRoot : baseDirAbs, clean.replace(/^\/+/, ''));
    const rel = path.relative(this.workspaceRoot, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return ref;
    const data = await fs.readFile(abs).catch(() => undefined);
    if (!data) {
      this.findings.push({ check: 'broken-asset', severity: 'warning', message: `${board}: ${r} isn't in the workspace, so it was left out.` });
      return '';
    }
    const mime = MIME[path.extname(abs).toLowerCase()] ?? 'application/octet-stream';
    return this.addBuffer(data, mime, path.basename(abs), board);
  }
}

/** Rewrites every url(...) in CSS through the upload set. */
async function rewriteCssUrls(css: string, baseDirAbs: string, uploads: UploadSet, board: string): Promise<string> {
  const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
  const parts: string[] = [];
  let last = 0;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    parts.push(css.slice(last, m.index));
    const next = await uploads.ref(m[2]!, baseDirAbs, board);
    parts.push(next ? `url("${next}")` : 'none');
    last = m.index + m[0].length;
  }
  parts.push(css.slice(last));
  return parts.join('');
}

const GENERIC_OR_SYSTEM = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', 'inherit', 'initial', 'unset', 'revert',
  '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'segoe ui emoji', 'segoe ui symbol', 'apple color emoji', 'noto color emoji', 'helvetica', 'helvetica neue', 'arial', 'georgia', 'times', 'times new roman', 'courier', 'courier new', 'menlo', 'monaco', 'consolas', 'sf mono', 'sf pro', 'sf pro text', 'sf pro display', 'verdana', 'tahoma', 'trebuchet ms', 'impact', 'roboto', 'ubuntu', 'cantarell', 'liberation mono', 'dejavu sans', 'var',
]);

const familiesIn = (value: string): string[] =>
  value
    .split(',')
    .map((f) => f.trim().replace(/^['"]|['"]$/g, '').trim())
    .filter((f) => f && !f.startsWith('var('));

/**
 * Fonts: families declared by a local @font-face stay (their files are
 * uploads), Google families get a link, any other gets a Google stand-in
 * placed right after it in every font-family list.
 */
function planFonts(cssTexts: string[], declared: Set<string>, linked: ReadonlySet<string> = new Set()): { google: Set<string>; standIns: Map<string, string> } {
  const google = new Set<string>();
  // A family the page already loads from Google Fonts is on Google Fonts, listed here or not.
  const linkedKeys = new Map([...linked].map((f) => [f.toLowerCase(), f] as const));
  const standIns = new Map<string, string>();
  for (const css of cssTexts) {
    for (const m of css.matchAll(/font-family\s*:\s*([^;}"']*(?:(["'])[^"']*\2[^;}"']*)*)/gi)) {
      for (const fam of familiesIn(m[1]!)) {
        const key = fam.toLowerCase();
        if (GENERIC_OR_SYSTEM.has(key) || declared.has(key)) continue;
        if (GOOGLE_FONT_FAMILIES.has(key)) google.add(fam);
        else if (linkedKeys.has(key)) google.add(linkedKeys.get(key)!);
        else if (!standIns.has(fam)) {
          const choice = chooseFont(fam);
          if (choice.family.toLowerCase() !== key) {
            standIns.set(fam, choice.family);
            google.add(choice.family);
          }
        }
      }
    }
  }
  return { google, standIns };
}

function applyStandIns(css: string, standIns: Map<string, string>): string {
  if (!standIns.size) return css;
  return css.replace(/(font-family\s*:\s*)([^;}]+)/gi, (_all, head: string, value: string) => {
    const out: string[] = [];
    for (const raw of value.split(',')) {
      out.push(raw);
      const fam = raw.trim().replace(/^['"]|['"]$/g, '').trim();
      const standIn = standIns.get(fam);
      if (standIn && !value.includes(standIn)) out.push(` "${standIn}"`);
    }
    return head + out.join(',');
  });
}

/** `{{` would be read as a lookup by the canvas: a zero-width space keeps it as text. */
const escapeHoles = (html: string): string => html.replace(/\{\{/g, '{\u200b{').replace(/\}\}/g, '}\u200b}');

// ── Sizes ───────────────────────────────────────────────────────────────

function fixedSizeOf(manifest: JsonRecord | undefined, $: cheerio.CheerioAPI): { width: number; height: number } | undefined {
  const meta = isRecord(manifest?.metadata) ? (manifest!.metadata as Record<string, unknown>) : undefined;
  const size = isRecord(meta?.size) ? meta!.size : undefined;
  if (size && Number(size.width) > 0 && Number(size.height) > 0) return { width: Number(size.width), height: Number(size.height) };
  const card = $('[data-od-card]').first();
  const style = card.attr('style') ?? '';
  const w = /(?:^|;)\s*width\s*:\s*([\d.]+)px/i.exec(style)?.[1];
  const h = /(?:^|;)\s*(?:min-)?height\s*:\s*([\d.]+)px/i.exec(style)?.[1];
  if (w && h) return { width: Number(w), height: Number(h) };
  return undefined;
}

// ── Live DOM (pages with scripts) ───────────────────────────────────────

interface LiveCapture {
  html: string;
  shots: Map<string, { png: Buffer; width: number; height: number }>;
}

async function captureLive(workspaceRoot: string, entryPath: string, viewport: { width: number; height: number }, browserPath: string | undefined, warnings: string[]): Promise<LiveCapture | string> {
  const browser = await findBrowser({ explicitPath: browserPath });
  if (!browser.ok) return 'no browser was found';
  const session = await openArtifactPage({ workspaceRoot, relEntry: entryPath, executablePath: browser.executablePath });
  try {
    const { page } = session;
    await page.setViewport({ width: Math.ceil(viewport.width), height: Math.ceil(viewport.height), deviceScaleFactor: 2 });
    await loadPage(page, session.url, 15000, 500, warnings);
    const count = (await page.evaluate(`(() => {
      let n = 0;
      for (const el of document.querySelectorAll('canvas, iframe, object, embed, video')) {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        el.setAttribute('${FLAT_ATTR}', String(n++));
      }
      return n;
    })()`)) as number;
    const shots = new Map<string, { png: Buffer; width: number; height: number }>();
    for (let i = 0; i < count; i++) {
      const handle = await page.$(`[${FLAT_ATTR}="${i}"]`);
      const box = await handle?.boundingBox();
      if (!handle || !box) continue;
      shots.set(String(i), { png: Buffer.from(await handle.screenshot({ type: 'png', captureBeyondViewport: true })), width: box.width, height: box.height });
    }
    const html = (await page.evaluate('"<!doctype html>\\n" + document.documentElement.outerHTML')) as string;
    return { html, shots };
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  } finally {
    await session.close();
  }
}

// ── Canvas ──────────────────────────────────────────────────────────────

interface SourcePage {
  entryPath: string;
  title: string;
  manifest?: JsonRecord;
}

async function canvasPages(options: ClaudeDesignExportOptions, manifest: JsonRecord): Promise<SourcePage[]> {
  const collectionId = typeof manifest.collectionId === 'string' ? manifest.collectionId : undefined;
  if (!collectionId) return [{ entryPath: options.entryPath, title: typeof manifest.title === 'string' ? manifest.title : path.posix.basename(options.entryPath, '.html'), manifest }];
  const screens = await findCollectionArtifacts(options.workspaceRoot, options.outputDir ?? '.open-design', collectionId);
  const out: SourcePage[] = [];
  for (const s of screens.slice(0, 24)) {
    const a = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: s.entryPath }).catch(() => null);
    out.push({ entryPath: s.entryPath, title: s.title, manifest: a?.manifest ?? undefined });
  }
  return out.length ? out : [{ entryPath: options.entryPath, title: String(manifest.title ?? 'Design'), manifest }];
}

function boardFileNames(pages: SourcePage[]): string[] {
  if (pages.length === 1) return ['Main.dc.html'];
  const used = new Set<string>();
  return pages.map((p, i) => {
    let base = slugifyCanvaPart(p.title || path.posix.basename(p.entryPath, '.html'), `screen-${i + 1}`);
    while (used.has(base)) base = `${base}-${i + 1}`;
    used.add(base);
    return `${base}.dc.html`;
  });
}

async function exportCanvas(options: ClaudeDesignExportOptions, manifest: JsonRecord, exportRel: string): Promise<ClaudeDesignExportResult> {
  const root = options.workspaceRoot;
  const exportAbs = path.join(root, exportRel);
  await fs.rm(exportAbs, { recursive: true, force: true });
  await fs.mkdir(path.join(exportAbs, 'project'), { recursive: true });
  const findings: Finding[] = [];
  const uploads = new UploadSet(root, exportAbs, findings);
  const pages = await canvasPages(options, manifest);
  const names = boardFileNames(pages);
  const fileOf = new Map(pages.map((p, i) => [path.posix.normalize(p.entryPath), names[i]!]));
  const boards: ClaudeDesignBoard[] = [];
  let interactive = false;
  const warnings: string[] = [];

  for (const [i, src] of pages.entries()) {
    const board = names[i]!;
    const entryAbs = path.join(root, src.entryPath);
    const baseDirAbs = path.dirname(entryAbs);
    let html = await fs.readFile(entryAbs, 'utf8').catch(() => undefined);
    if (html === undefined) {
      findings.push({ check: 'export-partial', severity: 'error', message: `${src.entryPath} is missing, so it has no artboard.` });
      continue;
    }
    let $ = cheerio.load(html);
    const fixed = fixedSizeOf(src.manifest, $);
    const scripts = $('script').filter((_, s) => !/json|x-dc|importmap/i.test($(s).attr('type') ?? ''));
    let shots = new Map<string, { png: Buffer; width: number; height: number }>();
    if (scripts.length) {
      const code = scripts.map((_, s) => $(s).html() ?? '').get().join('\n');
      if (/addEventListener|onclick|onsubmit|\.on\(|useState|setInterval/.test(code) || $('[onclick],[onchange],[oninput],form').length > 0) interactive = true;
      const live = await captureLive(root, src.entryPath, fixed ?? { width: 1440, height: 900 }, options.browserPath, warnings);
      if (typeof live === 'string') {
        findings.push({ check: 'export-flattened', severity: 'warning', message: `${board}: the page's scripts were left out and it couldn't be rendered (${live}), so anything they draw is missing. Export again where a browser is available.` });
      } else {
        html = live.html;
        shots = live.shots;
        $ = cheerio.load(html);
        findings.push({ check: 'export-flattened', severity: 'info', message: `${board}: taken as the browser shows it; the page's ${scripts.length} script${scripts.length === 1 ? '' : 's'} don't run on the canvas.` });
      }
    }

    // Styles: Google Fonts links stay, local stylesheets are inlined, others dropped.
    const cssTexts: string[] = [];
    const fontFaceFamilies = new Set<string>();
    // Families named by Google Fonts links: never written into the artboard's CSS (bare
    // declarations there would swallow the first rule after them).
    const linkedGoogle = new Set<string>();
    for (const el of $('link[rel~="stylesheet"]').toArray()) {
      const href = $(el).attr('href') ?? '';
      $(el).remove();
      if (/^https:\/\/fonts\.googleapis\.com\//.test(href)) {
        for (const m of href.matchAll(/family=([^:&]+)/g)) linkedGoogle.add(decodeURIComponent(m[1]!.replace(/\+/g, ' ')).trim());
        continue;
      }
      if (/^(https?:)?\/\//i.test(href)) {
        findings.push({ check: 'export-flattened', severity: 'warning', message: `${board}: the stylesheet ${href.slice(0, 100)} is on another site, which the canvas doesn't load; it was left out.` });
        continue;
      }
      const cssAbs = path.resolve(baseDirAbs, href.replace(/[?#].*$/, ''));
      const css = await fs.readFile(cssAbs, 'utf8').catch(() => undefined);
      if (css === undefined) continue;
      cssTexts.push(await rewriteCssUrls(css, path.dirname(cssAbs), uploads, board));
    }
    for (const el of $('style').toArray()) {
      cssTexts.push(await rewriteCssUrls($(el).html() ?? '', baseDirAbs, uploads, board));
      $(el).remove();
    }
    for (const css of cssTexts) for (const m of css.matchAll(/@font-face\s*{[^}]*font-family\s*:\s*['"]?([^;'"}]+)/gi)) fontFaceFamilies.add(m[1]!.trim().toLowerCase());
    const inlineStyles = $('[style]').map((_, el) => $(el).attr('style') ?? '').get();
    const fonts = planFonts([...cssTexts, ...inlineStyles, ...[...linkedGoogle].map((f) => `font-family:"${f}"`)], fontFaceFamilies, linkedGoogle);
    if (fonts.standIns.size) findings.push({ check: 'export-font-substitute', severity: 'info', message: `${board}: fonts that aren't on Google Fonts get a stand-in after them: ${[...fonts.standIns].map(([a, b]) => `${a} → ${b}`).join(', ')}.` });

    // Scripts and embedded pages.
    $('script').remove();
    $('noscript').remove();
    for (const el of $('canvas, iframe, object, embed, video').toArray()) {
      const $el = $(el);
      const shot = shots.get($el.attr(FLAT_ATTR) ?? '');
      const tag = el.tagName.toLowerCase();
      const label = $el.attr('aria-label') || $el.attr('title') || $el.attr('id') || tag;
      const style = $el.attr('style') ?? '';
      if (shot) {
        const ph = await uploads.addBuffer(shot.png, 'image/png', `${tag}-${label}.png`, board);
        $el.replaceWith(`<img src="${ph}" alt="${escAttr(label)}" style="${escAttr(`${style}${style && !style.trim().endsWith(';') ? ';' : ''}display:block;width:${Math.round(shot.width)}px;height:${Math.round(shot.height)}px`)}" class="${escAttr($el.attr('class') ?? '')}">`);
        findings.push({ check: 'export-flattened', severity: 'info', message: `${board}: the ${tag} "${label}" is a picture on the canvas.` });
      } else {
        const w = $el.attr('width');
        const h = $el.attr('height');
        $el.replaceWith(`<div role="img" aria-label="${escAttr(label)}" style="${escAttr(`${style};${w ? `width:${w}px;` : ''}${h ? `height:${h}px;` : ''}background:#eee;display:flex;align-items:center;justify-content:center;color:#777;font:14px sans-serif`)}">${esc(label)}</div>`);
        findings.push({ check: 'export-flattened', severity: 'warning', message: `${board}: the ${tag} "${label}" can't go on the canvas and couldn't be captured, so it is a labelled placeholder.` });
      }
    }
    $(`[${FLAT_ATTR}]`).removeAttr(FLAT_ATTR);

    // Pictures and other references.
    for (const el of $('img[src], video[poster], image[href], image[xlink\\:href], use[href]').toArray()) {
      const $el = $(el);
      for (const attr of ['src', 'poster', 'href', 'xlink:href']) {
        const v = $el.attr(attr);
        if (v === undefined || (el.tagName.toLowerCase() === 'use' && v.startsWith('#'))) continue;
        $el.attr(attr, await uploads.ref(v, baseDirAbs, board));
      }
      $el.removeAttr('srcset');
    }
    $('picture source').remove();
    for (const el of $('[style*="url("]').toArray()) $(el).attr('style', await rewriteCssUrls($(el).attr('style') ?? '', baseDirAbs, uploads, board));
    if (fonts.standIns.size) for (const el of $('[style*="font-family"]').toArray()) $(el).attr('style', applyStandIns($(el).attr('style') ?? '', fonts.standIns));

    // Links between artboards.
    for (const el of $('a[href]').toArray()) {
      const href = $(el).attr('href') ?? '';
      if (/^([a-z]+:|#|\/\/)/i.test(href)) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(src.entryPath), href.replace(/[?#].*$/, '')));
      const to = fileOf.get(target);
      if (to) $(el).attr('href', to);
    }

    // The artboard.
    const body = $('body');
    const bodyClass = body.attr('class');
    const bodyStyle = body.attr('style');
    const lang = $('html').attr('lang') ?? 'en';
    const title = $('title').first().text() || src.title;
    const size = fixed ?? { width: 1440, height: 900 };
    const rootStyle = fixed ? `position:relative;width:${size.width}px;height:${size.height}px;overflow:hidden` : 'position:relative;min-height:100vh';
    const css = applyStandIns(cssTexts.join('\n'), fonts.standIns);
    const helmet = [googleFontLinks(fonts.google).trim(), css.trim() ? `<style>\n${css.trim()}\n</style>` : ''].filter(Boolean).join('\n');
    const inner = escapeHoles((body.html() ?? '').trim());
    const rootOpen = (mark: string) =>
      `<div${mark}${bodyClass ? ` class="${escAttr(bodyClass)}"` : ''} style="${escAttr(`${rootStyle}${bodyStyle ? `;${bodyStyle}` : ''}`)}">`;
    const doc = (mark: string) => `<!doctype html>
<html lang="${escAttr(lang)}">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${helmet}
</helmet>
${rootOpen(mark)}
${inner}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify({ $preview: { width: Math.round(size.width), height: Math.round(size.height) } })}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
    const hash = artboardContentHash(doc(''));
    await fs.writeFile(path.join(exportAbs, 'project', board), doc(` data-od-export="${escAttr(`${src.entryPath}#${hash}`)}"`));
    boards.push({ file: board, title: src.title, entryPath: src.entryPath, width: Math.round(size.width), height: Math.round(size.height), fluid: !fixed, hash });
  }
  if (!boards.length) return { ok: false, error: 'No page could be exported.' };
  for (const w of warnings) if (w.startsWith('Failed to load: ')) findings.push({ check: 'broken-asset', severity: 'warning', message: w.slice('Failed to load: '.length) });

  // The index.
  const now = (options.now ?? new Date()).toISOString();
  let x = 0;
  const boardsIndex: Record<string, unknown> = {};
  for (const b of boards) {
    boardsIndex[b.file] = { x, y: 0, w: b.width, h: b.height, title: b.title, ...(b.fluid ? { expand: 'fill' } : {}) };
    x += b.width + CANVAS_BOARD_GAP;
  }
  const meta = isRecord(manifest.metadata) ? (manifest.metadata as Record<string, unknown>) : {};
  const origin = isRecord(meta.origin) ? meta.origin : undefined;
  const originText = origin?.kind === 'canva' ? ` It was imported from Canva${typeof origin.designId === 'string' ? ` (design ${origin.designId})` : ''}.` : '';
  const title = String(manifest.title ?? boards[0]!.title);
  const canvas = {
    v: 3,
    createdOnFiles: { v: 1, at: now },
    title,
    launch: { view: 'canvas' },
    pages: [],
    boards: boardsIndex,
    order: boards.map((b) => b.file),
    notes: {
      'od-export': {
        x,
        y: 0,
        w: 520,
        text: `Exported from Feima Design: ${boards.map((b) => `${b.file} ← ${b.entryPath} (${b.hash})`).join('; ')}.${originText} Import this canvas back with import_feima_design_canvas: artboards changed here are named.`,
        fill: 'yellow',
      },
    },
    designSystems: [],
  };
  await fs.writeFile(path.join(exportAbs, 'project', 'canvas.json'), `${JSON.stringify(canvas, null, 2)}\n`);
  await fs.writeFile(path.join(exportAbs, 'uploads.json'), `${JSON.stringify(uploads.uploads, null, 2)}\n`);
  return {
    ok: true,
    format: 'claude-design',
    dir: exportRel,
    files: ['project/canvas.json', ...boards.map((b) => `project/${b.file}`)],
    boards,
    uploads: uploads.uploads,
    findings,
    interactive,
  };
}

// ── Slides ──────────────────────────────────────────────────────────────

const colorCss = (c: SceneColor | undefined): string | undefined => (c && c.alpha > 0 ? (c.alpha >= 1 ? `#${c.hex}` : `rgba(${parseInt(c.hex.slice(0, 2), 16)},${parseInt(c.hex.slice(2, 4), 16)},${parseInt(c.hex.slice(4, 6), 16)},${c.alpha.toFixed(3)})`) : undefined);

function runHtml(run: SceneRun, k: number, fontName: (f: string) => string): string {
  const style = [
    `font-family:${fontName(run.font)}`,
    `font-size:${(run.size * k).toFixed(1)}px`,
    `font-weight:${run.weight}`,
    run.italic ? 'font-style:italic' : '',
    run.underline || run.strike ? `text-decoration:${[run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ')}` : '',
    `color:${colorCss(run.color) ?? 'inherit'}`,
    run.letterSpacing ? `letter-spacing:${(run.letterSpacing * k).toFixed(2)}px` : '',
  ].filter(Boolean).join(';');
  return `${run.breakBefore ? '<br>' : ''}<span style="${escAttr(style)}">${esc(run.text)}</span>`;
}

function textHtml(t: SceneText, k: number, fontName: (f: string) => string): string {
  const r = t.rect;
  const bullet = t.bullet ? (t.bullet.kind === 'char' ? `${t.bullet.char} ` : `${t.bullet.start}. `) : '';
  const style = `position:absolute;left:${(r.x * k).toFixed(1)}px;top:${(r.y * k).toFixed(1)}px;width:${(r.w * k + 2).toFixed(1)}px;margin:0;line-height:${(t.lineHeight * k).toFixed(1)}px;text-align:${t.align}`;
  return `<p style="${escAttr(style)}">${bullet ? esc(bullet) : ''}${t.runs.map((run) => runHtml(run, k, fontName)).join('')}</p>`;
}

async function exportSlides(options: ClaudeDesignExportOptions, manifest: JsonRecord, exportRel: string): Promise<ClaudeDesignExportResult> {
  const root = options.workspaceRoot;
  const exportAbs = path.join(root, exportRel);
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return { ok: false, error: `The claude-slides export reads each slide in a browser. ${browser.message}` };
  await fs.rm(exportAbs, { recursive: true, force: true });
  await fs.mkdir(path.join(exportAbs, 'project', 'slides'), { recursive: true });
  const findings: Finding[] = [];
  const warnings: string[] = [];
  const uploads = new UploadSet(root, exportAbs, findings);
  const session = await openArtifactPage({ workspaceRoot: root, relEntry: options.entryPath, executablePath: browser.executablePath });
  let slides: EditableSlide[];
  let stage: { w: number; h: number };
  let pictures = new Map<number, Buffer>();
  try {
    const { page } = session;
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await loadPage(page, session.url, 15000, 500, warnings);
    const slideCount = await countSlides(page);
    if (slideCount < 1) return { ok: false, error: 'No slides were found in this deck.' };
    const captured = await captureEditableDeck(page, { slideCount, scale: 2 });
    slides = captured.slides;
    stage = captured.stage;
    warnings.push(...captured.warnings);
    // Slides the Slides format can't hold faithfully: one picture each.
    const k = 1920 / stage.w;
    const tooMuch = slides.filter((s) => s.scene.uncovered.length > 0 || s.scene.boxes.length + s.scene.pictures.length + s.scene.texts.reduce((n, t) => n + 1 + t.runs.length, 0) > SLIDES_MAX_ELEMENTS).map((s) => s.number);
    if (tooMuch.length) {
      await page.goto(session.url, { waitUntil: 'networkidle0', timeout: 15000 }).catch(() => undefined);
      const flat = await captureDeckSlides(page, { slideCount, slides: tooMuch, scale: Math.max(1, k), format: 'jpeg', quality: 90 });
      pictures = new Map(flat.slides.map((s) => [s.number, s.buffer]));
    }
  } finally {
    await session.close();
  }

  const fourThree = Math.abs(stage.w / stage.h - 4 / 3) < 0.02;
  const W = fourThree ? 1440 : 1920;
  const k = W / stage.w;
  const faces = new Map<string, string>();
  const fontName = (f: string): string => {
    const key = f.toLowerCase();
    let family = f;
    if (!GENERIC_OR_SYSTEM.has(key) && !GOOGLE_FONT_FAMILIES.has(key)) family = chooseFont(f).family;
    if (GOOGLE_FONT_FAMILIES.has(family.toLowerCase()) && faces.size < 4) faces.set(family, family);
    return `'${family.replace(/'/g, '')}', sans-serif`;
  };
  const ids: string[] = [];
  const pictureSlides: number[] = [];
  for (const s of slides) {
    const id = `s${s.number}`;
    ids.push(id);
    const notes = s.notes ? `\n<aside>${esc(s.notes.slice(0, 4000))}</aside>` : '';
    const bg = colorCss(s.scene.background) ?? '#ffffff';
    const flat = pictures.get(s.number);
    let inner: string;
    if (flat) {
      const ph = await uploads.addBuffer(flat, 'image/jpeg', `slide-${s.number}.jpg`, id);
      inner = `<img src="${ph}" alt="Slide ${s.number}" style="position:absolute;left:0;top:0;width:${W}px;height:1080px;object-fit:cover">`;
      pictureSlides.push(s.number);
    } else {
      const pinned: Array<{ z: number; html: string }> = [];
      for (const b of s.scene.boxes) {
        const fill = colorCss(b.fill);
        const line = b.line ? `border:${(b.line.width * k).toFixed(1)}px ${b.line.dash === 'solid' ? 'solid' : b.line.dash === 'dot' ? 'dotted' : 'dashed'} ${colorCss(b.line.color) ?? 'transparent'};box-sizing:border-box;` : '';
        pinned.push({ z: b.z, html: `<div style="${escAttr(`position:absolute;left:${(b.rect.x * k).toFixed(1)}px;top:${(b.rect.y * k).toFixed(1)}px;width:${(b.rect.w * k).toFixed(1)}px;height:${(b.rect.h * k).toFixed(1)}px;${fill ? `background:${fill};` : ''}${b.radius ? `border-radius:${(b.radius * k).toFixed(1)}px;` : ''}${line}`)}"></div>` });
      }
      for (const [i, p] of s.scene.pictures.entries()) {
        const m = /^data:([^;]+);base64,(.*)$/s.exec(p.data);
        if (!m) continue;
        const ph = await uploads.addBuffer(Buffer.from(m[2]!, 'base64'), m[1]!, `slide-${s.number}-picture-${i + 1}`, id);
        pinned.push({ z: p.z, html: `<img src="${ph}" alt="" style="${escAttr(`position:absolute;left:${(p.rect.x * k).toFixed(1)}px;top:${(p.rect.y * k).toFixed(1)}px;width:${(p.rect.w * k).toFixed(1)}px;height:${(p.rect.h * k).toFixed(1)}px;object-fit:fill`)}">` });
      }
      pinned.sort((a, b) => a.z - b.z);
      const texts = s.scene.texts.map((t) => textHtml(t, k, fontName));
      const all = [...pinned.map((p) => p.html), ...texts];
      const layers: string[] = [];
      for (let i = 0; i < all.length; i += SLIDES_MAX_PINNED_PER_DIV) layers.push(`<div style="position:absolute;left:0;top:0;width:${W}px;height:1080px">\n${all.slice(i, i + SLIDES_MAX_PINNED_PER_DIV).join('\n')}\n</div>`);
      const plate = s.plate ? `<img src="${await uploads.addBuffer(s.plate.buffer, s.plate.jpeg ? 'image/jpeg' : 'image/png', `slide-${s.number}-background${s.plate.jpeg ? '.jpg' : '.png'}`, id)}" alt="" style="position:absolute;left:0;top:0;width:${W}px;height:1080px">\n` : '';
      inner = `${plate}${layers.join('\n')}`;
      const flattened = s.scene.flattened.length;
      if (flattened) findings.push({ check: 'export-flattened', severity: 'info', message: `Slide ${s.number}: ${flattened} part${flattened === 1 ? '' : 's'} (${[...new Set(s.scene.flattened.map((f) => f.reason))].join(', ')}) ${flattened === 1 ? 'is' : 'are'} in the slide's background picture.` });
    }
    await fs.writeFile(path.join(exportAbs, 'project', 'slides', `${id}.html`), `<section id="${id}" class="od-slide" style="background:${bg}">\n${escapeHoles(inner)}${notes}\n</section>\n`);
  }
  if (pictureSlides.length) findings.push({ check: 'export-flattened', severity: 'warning', message: `Slide${pictureSlides.length === 1 ? '' : 's'} ${pictureSlides.join(', ')}: more than the Slides format holds faithfully (too many elements, or text it couldn't place), so ${pictureSlides.length === 1 ? 'it is' : 'they are'} one picture each; text there isn't editable.` });
  for (const w of warnings) findings.push({ check: 'export-warning', severity: 'info', message: w });

  const now = (options.now ?? new Date()).toISOString();
  const facesIndex = Object.fromEntries(
    [...faces.keys()].map((f) => [f.toLowerCase().replace(/\s+/g, '-'), { family: f, href: `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;700&display=swap` }]),
  );
  const title = String(manifest.title ?? path.posix.basename(options.entryPath, '.html'));
  const deck = {
    v: 5,
    createdOnFiles: { v: 1, at: now },
    lists: 'css',
    format: { v: 1, shared: ['project/deck.css'] },
    title,
    order: ids,
    sections: { s1: { description: title, start: ids[0] } },
    cover: ids[0],
    faces: facesIndex,
    designSystems: [],
    ...(fourThree ? { size: '4:3' } : {}),
  };
  await fs.writeFile(path.join(exportAbs, 'project', 'deck.json'), `${JSON.stringify(deck, null, 2)}\n`);
  await fs.writeFile(path.join(exportAbs, 'project', 'deck.css'), '.od-slide { position: relative; overflow: hidden; padding: 0; }\n.od-slide p { margin: 0; }\n');
  await fs.writeFile(path.join(exportAbs, 'uploads.json'), `${JSON.stringify(uploads.uploads, null, 2)}\n`);
  return {
    ok: true,
    format: 'claude-slides',
    dir: exportRel,
    files: ['project/deck.json', 'project/deck.css', ...ids.map((id) => `project/slides/${id}.html`)],
    boards: [],
    uploads: uploads.uploads,
    findings,
    interactive: false,
    pictureSlides,
  };
}

// ── Entry points ─────────────────────────────────────────────────────────

export function claudeDesignExportDir(entryPath: string, format: ClaudeDesignFormat): string {
  return path.posix.join(path.posix.dirname(entryPath.split(path.sep).join('/')), 'exports', format);
}

export async function exportClaudeDesign(options: ClaudeDesignExportOptions): Promise<ClaudeDesignExportResult> {
  const art = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: options.entryPath }).catch(() => null);
  if (!art) return { ok: false, error: `No artifact entry file found at ${options.entryPath}.` };
  if (!art.manifest) return { ok: false, error: `${options.entryPath} isn't registered (no .artifact.json sidecar). Call register_feima_design_artifact first.` };
  const isDeck = art.manifest.kind === 'deck';
  if (options.format === 'claude-design' && isDeck) return { ok: false, error: 'This is a deck: export it with format "claude-slides" (a Claude Slides deck) instead.' };
  if (options.format === 'claude-slides' && !isDeck) return { ok: false, error: 'format "claude-slides" is for decks; export this design with format "claude-design" (a Design canvas).' };
  const dir = claudeDesignExportDir(options.entryPath, options.format);
  return options.format === 'claude-slides' ? exportSlides(options, art.manifest, dir) : exportCanvas(options, art.manifest, dir);
}

/** Swaps placeholders for the /_blob/ URLs upload_asset returned, in every file to publish. */
export async function applyClaudeDesignUploads(workspaceRoot: string, dir: string, files: string[], urls: Record<string, string>): Promise<{ ok: true; missing: string[] } | { ok: false; error: string }> {
  for (const [ph, url] of Object.entries(urls)) {
    if (!/^__od_upload_\d+__$/.test(ph)) return { ok: false, error: `uploads key "${ph}" isn't a placeholder from uploads.json.` };
    if (!/^\/_blob\/[A-Za-z0-9_.-]+$/.test(url) && !/^https:\/\/[^\s"'<>]+$/.test(url)) return { ok: false, error: `uploads["${ph}"] must be the /_blob/<id> URL upload_asset returned (got "${url}").` };
  }
  const missing = new Set<string>();
  for (const f of files) {
    const abs = path.join(workspaceRoot, dir, f);
    let text = await fs.readFile(abs, 'utf8');
    text = text.replace(/__od_upload_\d+__/g, (ph) => {
      const url = urls[ph];
      if (!url) {
        missing.add(ph);
        return ph;
      }
      return url;
    });
    await fs.writeFile(abs, text);
  }
  return { ok: true, missing: [...missing] };
}

export function formatClaudeDesignExport(result: ClaudeDesignExportResult): string {
  if (!result.ok) return `Not exported: ${result.error}`;
  const lines =
    result.format === 'claude-design'
      ? [
          `Exported a Claude Design canvas at ${result.dir}/: project/canvas.json and ${result.boards.length} artboard${result.boards.length === 1 ? '' : 's'} (${result.boards.map((b) => `${b.file} ${b.width}×${b.height}${b.fluid ? ' fills the window' : ''}`).join(', ')}).`,
        ]
      : [`Exported a Claude Slides deck at ${result.dir}/: project/deck.json, project/deck.css and ${result.files.length - 2} slides.`];
  lines.push(
    result.uploads.length
      ? `${result.uploads.length} file${result.uploads.length === 1 ? '' : 's'} to upload, listed in ${result.dir}/uploads.json (each stands in the files as a placeholder until publish).`
      : 'No files to upload.',
  );
  for (const f of result.findings) lines.push(`${f.severity.toUpperCase()} [${f.check}] ${f.message}`);
  if (result.interactive) lines.push('This design is mainly interactive and its scripts don\'t run on the canvas: publish it with provider "claude-artifact" (a plain page) to keep it working, or use the canvas for its look only.');
  lines.push('To put it in Claude Design, call publish_feima_design_artifact with provider "claude-design" and follow its steps (it uploads the files and publishes the folder with your Artifact tool).');
  return lines.join('\n');
}
