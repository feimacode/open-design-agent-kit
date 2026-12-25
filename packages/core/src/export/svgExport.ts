// SVG export (openspec add-svg-export): drawings in a design (charts, QR
// codes, logos, icons — anything that is one <svg>), whole diagrams, and SVG
// designs leave the kit as clean .svg files for a named target. The page is
// rendered in the kit's browser so the file carries exactly what the user
// saw: computed paint as presentation attributes, colours as sRGB hex, unique
// ids, a viewBox and a <title>, no scripts or outside references. Profiles
// decide what else happens (currentColor, text as outlines, layer names, size
// limits). Whole HTML pages are never converted: a PDF is their vector copy.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as cheerio from 'cheerio';
import type { Page } from 'puppeteer-core';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import { openArtifactPage, type ArtifactPageSession } from './artifactPage';
import { findBrowser } from './browserDiscovery';
import { loadPage, mergeExportRecords, type ExportArtifactResult } from './exportArtifact';
import { cleanSvgSource } from '../import/svgClean';
import { svgNaturalSize } from '../preview/svgStage';
import { collectSvgParts, fetchBase64, type SvgCharRun, type SvgCollectResult, type SvgFontFace, type SvgPart } from './svgPageScripts';
import { svgFileFindings } from './svgChecks';
import { formatPreflight, type Finding } from '../poster/preflight';

export type SvgProfileId = 'web' | 'office' | 'figma' | 'canva' | 'print';
export const SVG_PROFILE_IDS: readonly SvgProfileId[] = ['web', 'office', 'figma', 'canva', 'print'];

export interface SvgProfile {
  id: SvgProfileId;
  label: string;
  /** A one-colour part in the page's text colour keeps currentColor. */
  keepCurrentColor: boolean;
  /** live keeps <text>; outline turns it into paths with the page's font files. */
  text: 'live' | 'outline';
  /** Group ids from data-od-id / data-od-name / aria-label, which Figma shows as layer names. */
  nameGroups: boolean;
  svgVersion?: '1.1';
  /** Refused above this size. */
  maxBytes?: number;
  /** Features the target drops or changes, reported as svg-profile-paint. */
  drops: string[];
  /** What to tell the user about opening the file. */
  howTo: string;
}

export const SVG_PROFILES: Readonly<Record<SvgProfileId, SvgProfile>> = {
  web: { id: 'web', label: 'web', keepCurrentColor: true, text: 'live', nameGroups: false, drops: [], howTo: 'Use it in an <img> tag or inline in HTML; a one-colour mark follows the text colour (currentColor).' },
  office: {
    id: 'office',
    label: 'Office (PowerPoint, Word, Excel)',
    keepCurrentColor: false,
    text: 'live',
    nameGroups: false,
    drops: ['filters', 'masks'],
    howTo: 'In PowerPoint, Word or Excel: Insert > Pictures > This Device, then right-click > Convert to Shape to edit its parts.',
  },
  figma: { id: 'figma', label: 'Figma', keepCurrentColor: false, text: 'live', nameGroups: true, drops: ['filters'], howTo: 'Drag the file into Figma (or paste its contents): groups arrive as named layers, text stays editable.' },
  canva: {
    id: 'canva',
    label: 'Canva',
    keepCurrentColor: false,
    text: 'outline',
    nameGroups: false,
    svgVersion: '1.1',
    maxBytes: 3 * 1024 * 1024,
    drops: ['gradients', 'patterns', 'filters', 'masks'],
    howTo: 'In Canva: Uploads > Upload files. Canva takes SVG 1.1 under 3 MB and drops gradients and textures.',
  },
  print: { id: 'print', label: 'print', keepCurrentColor: false, text: 'outline', nameGroups: false, drops: ['filters'], howTo: 'Send it to the printer as vector artwork; text is outlined, so no fonts are needed.' },
};

export interface SvgExportOptions {
  workspaceRoot: string;
  entryPath: string;
  selector?: string;
  /** A data-od-id in the design. */
  part?: string;
  profile?: SvgProfileId;
  browserPath?: string;
  readyTimeoutMs?: number;
  settleMs?: number;
  /** Tests: font bytes by URL instead of fetching from the page. */
  fontLoader?: (url: string) => Promise<Buffer | undefined>;
}

export interface SvgExportedFile {
  path: string;
  bytes: number;
  width: number;
  height: number;
  name: string;
}

export type SvgExportResult =
  | { ok: true; svg: true; profile: SvgProfileId; files: SvgExportedFile[]; findings: Finding[]; warnings: string[]; browserPath: string }
  | { ok: false; code: 'invalid-args' | 'not-found' | 'not-registered' | 'unsupported-kind' | 'unsupported-format' | 'no-browser' | 'selector-no-match' | 'svg-not-a-drawing' | 'over-budget' | 'capture-failed'; error: string };

const SVG_RENDERERS = new Set(['html', 'deck-html', 'mini-app', 'diagram', 'svg']);

/** The svgo preset: conservative, keeps viewBox, ids (already made unique) and groups that carry names. */
function optimizeSvg(svg: string, keepGroups: boolean): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { optimize } = require('svgo') as typeof import('svgo');
  const out = optimize(svg, {
    multipass: false,
    floatPrecision: 2,
    plugins: [
      {
        name: 'preset-default',
        params: {
          overrides: {
            cleanupIds: false,
            convertShapeToPath: false,
            mergePaths: false,
            moveGroupAttrsToElems: false,
            ...(keepGroups ? { collapseGroups: false } : {}),
            removeUnknownsAndDefaults: { keepRoleAttr: true },
          },
        },
      },
    ],
  });
  return out.data;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

// ---------- text outlining ----------

interface LoadedFont {
  face: SvgFontFace;
  font: import('opentype.js').Font;
}

const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system', 'blinkmacsystemfont']);

function familyList(value: string): string[] {
  return value
    .split(',')
    .map((f) => f.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

function weightDistance(faceWeight: string, want: number): number {
  const range = faceWeight.split(/\s+/).map(Number).filter(Number.isFinite);
  if (range.length === 2) return want >= range[0]! && want <= range[1]! ? 0 : Math.min(Math.abs(want - range[0]!), Math.abs(want - range[1]!));
  const w = faceWeight === 'bold' ? 700 : faceWeight === 'normal' ? 400 : Number(faceWeight) || 400;
  return Math.abs(w - want);
}

/** The face for a character: first listed family the page declared, closest weight, matching style. */
export function pickFace(faces: SvgFontFace[], family: string, weight: number, style: string): SvgFontFace | undefined {
  for (const fam of familyList(family)) {
    if (GENERIC.has(fam.toLowerCase())) continue;
    const candidates = faces.filter((f) => f.family.toLowerCase() === fam.toLowerCase());
    if (!candidates.length) continue;
    const styled = candidates.filter((f) => (style === 'normal' ? f.style === 'normal' : f.style !== 'normal'));
    const pool = styled.length ? styled : candidates;
    // Prefer formats opentype.js reads (TTF, OTF, WOFF) over WOFF2.
    return [...pool].sort((a, b) => weightDistance(a.weight, weight) - weightDistance(b.weight, weight) || Number(/\.woff2(\?|$)/i.test(a.url)) - Number(/\.woff2(\?|$)/i.test(b.url)))[0];
  }
  return undefined;
}

/** A Google Fonts TrueType URL for a family, weight and style (the CSS API serves TTF to clients that don't ask for WOFF2). */
export function googleTtfCssUrl(family: string, weight: number, style: string): string {
  const fam = family.trim().replace(/ /g, '+');
  return `https://fonts.googleapis.com/css2?family=${fam}:ital,wght@${style === 'normal' ? 0 : 1},${Math.round(weight / 100) * 100 || 400}`;
}

export interface OutlineReport {
  outlined: number;
  live: number;
  liveFamilies: string[];
  reasons: string[];
}

/**
 * Replace each measured <text> with paths drawn from its fonts. A text whose font can't be read (or that the browser
 * rotated per character) stays live and is reported.
 */
export async function outlineTexts(svg: string, texts: SvgCharRun[], loadFont: (face: SvgFontFace, family: string, weight: number, style: string) => Promise<LoadedFont | undefined>): Promise<{ svg: string; report: OutlineReport }> {
  const $ = cheerio.load(svg, { xml: true });
  const report: OutlineReport = { outlined: 0, live: 0, liveFamilies: [], reasons: [] };
  const live = new Set<string>();
  for (const run of texts) {
    const el = $(`text[data-od-t="${run.index}"]`).first();
    if (!el.length) continue;
    if (!run.chars.length) {
      el.remove();
      continue;
    }
    if (run.chars.some((c) => Math.abs(c.rotate) > 0.01)) {
      report.live += 1;
      report.reasons.push('rotated characters');
      continue;
    }
    // Group consecutive characters by fill, one path each.
    const groups: Array<{ fill: string; d: string[] }> = [];
    let failed: string | undefined;
    for (const c of run.chars) {
      const fonts = await loadFont(undefined as unknown as SvgFontFace, c.family, c.weight, c.style);
      if (!fonts) {
        failed = familyList(c.family)[0] ?? c.family;
        break;
      }
      const glyph = fonts.font.charToGlyph(c.ch);
      if (!glyph || glyph.index === 0) {
        failed = `${familyList(c.family)[0]} (no glyph for "${c.ch}")`;
        break;
      }
      const d = glyph.getPath(c.x, c.y, c.size).toPathData(2);
      const fill = c.fill ?? '#000000';
      const last = groups[groups.length - 1];
      if (last && last.fill === fill) last.d.push(d);
      else groups.push({ fill, d: [d] });
    }
    if (failed) {
      report.live += 1;
      live.add(failed);
      continue;
    }
    const keep = ['transform', 'opacity', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'clip-path', 'mask', 'filter'];
    const attrs = keep
      .map((a) => [a, el.attr(a)] as const)
      .filter(([, v]) => v !== undefined)
      .map(([a, v]) => `${a}="${String(v).replace(/"/g, '&quot;')}"`)
      .join(' ');
    const label = el.text().replace(/\s+/g, ' ').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const paths = groups.map((g) => `<path fill="${g.fill}" d="${g.d.join('')}"/>`).join('');
    el.replaceWith(`<g${attrs ? ` ${attrs}` : ''} aria-label="${label}">${paths}</g>`);
    report.outlined += 1;
  }
  $('[data-od-t]').removeAttr('data-od-t');
  report.liveFamilies = [...live];
  return { svg: $.xml(), report };
}

// ---------- the export ----------

function partFindings(part: Extract<SvgPart, { ok: true }>, profile: SvgProfile, fileName: string): Finding[] {
  const out: Finding[] = [];
  const dropped = part.features.filter((f) => profile.drops.includes(f));
  if (dropped.length) out.push({ check: 'svg-profile-paint', severity: 'warning', message: `${fileName}: ${profile.label} drops or flattens ${dropped.join(', ')}. Use flat colours for this target, or export PNG.` });
  if (part.features.includes('foreignObject')) out.push({ check: 'svg-unsafe', severity: 'info', message: `${fileName}: HTML inside the SVG (foreignObject) was removed; no other tool reads it.` });
  const skipped = part.features.find((f) => f.startsWith('skipped '));
  if (skipped) out.push({ check: 'svg-picture-skipped', severity: 'warning', message: `${fileName}: ${skipped} in the diagram (pictures in HTML boxes aren't drawn in SVG). Use inline SVG icons in nodes, or export PNG.` });
  if (part.pictures > 0) out.push({ check: 'svg-raster-embedded', severity: 'info', message: `${fileName}: ${part.pictures} embedded picture(s) went into the file; they don't scale like the rest.` });
  return out;
}

/** A plain HTTPS fetch from Node (no browser user agent), for Google's TrueType files; undefined on any failure. */
async function nodeFetch(url: string, as: 'text' | 'bytes'): Promise<string | Buffer | undefined> {
  if (!/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url)) return undefined;
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'feima-design-svg-export' }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return undefined;
    return as === 'text' ? await res.text() : Buffer.from(await res.arrayBuffer());
  } catch {
    return undefined;
  }
}

async function makeFontLoader(page: Page, faces: SvgFontFace[], override?: (url: string) => Promise<Buffer | undefined>) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const opentype = require('opentype.js') as typeof import('opentype.js');
  const cache = new Map<string, Promise<LoadedFont | undefined>>();
  const bytes = async (url: string): Promise<Buffer | undefined> => {
    if (override) return override(url);
    const b64 = (await page.evaluate(fetchBase64, url)) as string | null;
    return b64 ? Buffer.from(b64, 'base64') : undefined;
  };
  const parse = (face: SvgFontFace, buf: Buffer | undefined): LoadedFont | undefined => {
    if (!buf || buf.length < 12) return undefined;
    // WOFF2 (wOF2) isn't read by opentype.js.
    if (buf.subarray(0, 4).toString('latin1') === 'wOF2') return undefined;
    try {
      return { face, font: opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)) };
    } catch {
      return undefined;
    }
  };
  return async (_face: SvgFontFace, family: string, weight: number, style: string): Promise<LoadedFont | undefined> => {
    const face = pickFace(faces, family, weight, style);
    const fam = face?.family ?? familyList(family).find((f) => !GENERIC.has(f.toLowerCase()));
    const key = face ? face.url : `google:${fam}:${weight}:${style}`;
    if (!cache.has(key)) {
      cache.set(
        key,
        (async () => {
          if (face && !/\.woff2(\?|$)/i.test(face.url)) {
            const loaded = parse(face, await bytes(face.url));
            if (loaded) return loaded;
          }
          // A kit-built font (openspec add-display-fonts) ships its OTF beside the WOFF2: read that.
          if (face && /\.woff2(\?|$)/i.test(face.url)) {
            const loaded = parse(face, await bytes(face.url.replace(/\.woff2(\?|$)/i, '.otf$1')));
            if (loaded) return loaded;
          }
          // A Google family (or one served only as WOFF2 from Google): ask the CSS API for TrueType.
          if (!fam || (face && !/fonts\.gstatic\.com|fonts\.googleapis\.com/.test(face.url) && !override)) return undefined;
          if (override) return parse(face ?? { family: fam, weight: String(weight), style, url: '' }, await override(googleTtfCssUrl(fam, weight, style)));
          // The CSS API picks the format from the user agent: the browser's gets WOFF2, a plain client gets TrueType.
          const css = await nodeFetch(googleTtfCssUrl(fam, weight, style), 'text');
          const ttf = typeof css === 'string' ? /url\((https:[^)]+\.ttf)\)/.exec(css)?.[1] : undefined;
          if (!ttf) return undefined;
          const buf = await nodeFetch(ttf, 'bytes');
          return parse({ family: fam, weight: String(weight), style, url: ttf }, Buffer.isBuffer(buf) ? buf : await bytes(ttf));
        })(),
      );
    }
    return cache.get(key)!;
  };
}

/** Export drawings from a registered design as .svg files. */
export async function exportSvg(options: SvgExportOptions): Promise<SvgExportResult> {
  const profileId = options.profile ?? 'web';
  const profile = SVG_PROFILES[profileId];
  if (!profile) return { ok: false, code: 'invalid-args', error: `svgProfile must be one of ${SVG_PROFILE_IDS.join(', ')}.` };
  if (options.selector !== undefined && options.part !== undefined) return { ok: false, code: 'invalid-args', error: 'Give selector or part, not both.' };
  let artifact;
  try {
    artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: options.entryPath });
  } catch (err) {
    return { ok: false, code: 'invalid-args', error: err instanceof Error ? err.message : String(err) };
  }
  if (!artifact) return { ok: false, code: 'not-found', error: `No artifact entry file found at ${options.entryPath}.` };
  if (!artifact.manifest) return { ok: false, code: 'not-registered', error: `${options.entryPath} exists but isn't registered (no .artifact.json sidecar). Call register_feima_design_artifact first.` };
  const manifest = artifact.manifest;
  const renderer = typeof manifest.renderer === 'string' ? manifest.renderer : 'html';
  const kind = typeof manifest.kind === 'string' ? manifest.kind : 'html';
  if (!SVG_RENDERERS.has(renderer)) return { ok: false, code: 'unsupported-kind', error: `Artifacts rendered as "${renderer}" can't be exported as SVG.` };
  const isSvgFile = /\.svg$/i.test(options.entryPath) || renderer === 'svg';
  const isDiagram = renderer === 'diagram' || kind === 'diagram';
  const selector = options.part !== undefined ? `[data-od-id="${options.part.replace(/"/g, '\\"')}"]` : options.selector;

  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return { ok: false, code: 'no-browser', error: browser.message };
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
  const entryDir = path.posix.dirname(relEntry);
  const base = path.posix.basename(relEntry, path.posix.extname(relEntry));
  const warnings: string[] = [];
  const findings: Finding[] = [];
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { page } = session;
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await loadPage(page, session.url, options.readyTimeoutMs ?? 15000, options.settleMs ?? 300, warnings);
    const mode = selector ? { selector } : isSvgFile ? { root: true } : isDiagram ? { diagram: true } : undefined;
    if (!mode) {
      const found = ((await page.evaluate(collectSvgParts, { keepCurrentColor: false, nameGroups: false, idPrefix: 'x' })) as SvgCollectResult).found;
      const list = found.length ? found.slice(0, 12).map((f) => `${f.name} (${f.selector})`).join(', ') : 'none';
      return {
        ok: false,
        code: 'invalid-args',
        error: `SVG export takes parts of a page: pass part (a data-od-id) or selector. Drawings found: ${list}. For the whole page as vectors, export "pdf".`,
      };
    }
    const collected = (await page.evaluate(collectSvgParts, { ...mode, keepCurrentColor: profile.keepCurrentColor, nameGroups: profile.nameGroups, idPrefix: `${slug(base) || 'od'}-` })) as SvgCollectResult;
    if (collected.matched === 0) {
      if (selector) return { ok: false, code: 'selector-no-match', error: `No element matches ${options.part !== undefined ? `part "${options.part}"` : `selector "${selector}"`}.` };
      return { ok: false, code: 'svg-not-a-drawing', error: isSvgFile ? 'The file has no root <svg> element.' : 'The diagram has no [data-od-diagram] element.' };
    }
    const good = collected.parts.filter((p): p is Extract<SvgPart, { ok: true }> => p.ok);
    const bad = collected.parts.filter((p): p is Extract<SvgPart, { ok: false }> => !p.ok);
    for (const b of bad) findings.push({ check: 'svg-not-a-drawing', severity: 'error', message: `${b.name}: not exported, ${b.detail}. Export it as PNG or PDF instead.` });
    if (!good.length) {
      return { ok: false, code: 'svg-not-a-drawing', error: `${bad.map((b) => `${b.name}: ${b.detail}`).join('; ')}. SVG export takes drawings (an <svg>, or an element holding only one <svg>); export text and photos as PNG or PDF.` };
    }
    const loadFont = profile.text === 'outline' ? await makeFontLoader(page, collected.fonts, options.fontLoader) : undefined;
    const exportedAt = new Date().toISOString();
    const written: SvgExportedFile[] = [];
    const usedNames = new Set<string>();
    for (let i = 0; i < good.length; i++) {
      const part = good[i]!;
      let fileBase: string;
      if (isSvgFile || (isDiagram && !selector && good.length === 1)) fileBase = base;
      else if (options.part !== undefined) fileBase = `${base}-${slug(options.part) || 'part'}`;
      else fileBase = good.length === 1 ? base : `${base}-${String(i + 1).padStart(2, '0')}`;
      while (usedNames.has(fileBase)) fileBase += '-x';
      usedNames.add(fileBase);
      const rel = path.posix.join(entryDir, 'exports', `${fileBase}${profileId === 'web' ? '' : `.${profileId}`}.svg`);
      let svg = part.svg;
      if (loadFont && part.texts.length) {
        const out = await outlineTexts(svg, part.texts, loadFont);
        svg = out.svg;
        if (out.report.live) {
          findings.push({
            check: 'svg-text-live',
            severity: 'warning',
            message: `${path.posix.basename(rel)}: ${out.report.live} text element(s) kept as live text (${[...out.report.liveFamilies, ...new Set(out.report.reasons)].join(', ') || 'font not readable'}): the kit couldn't read the font file. ${profile.label} needs outlined text, so the receiving app may swap the font.`,
          });
        }
      } else {
        svg = svg.replace(/\sdata-od-t="\d+"/g, '');
      }
      svg = optimizeSvg(svg, profile.nameGroups);
      if (profile.svgVersion) svg = svg.replace(/^<svg\b/, `<svg version="${profile.svgVersion}"`);
      const bytes = Buffer.byteLength(svg, 'utf8');
      if (profile.maxBytes && bytes > profile.maxBytes) {
        findings.push({ check: 'svg-size', severity: 'error', message: `${path.posix.basename(rel)} is ${(bytes / 1048576).toFixed(1)} MB; ${profile.label} takes files under ${(profile.maxBytes / 1048576).toFixed(0)} MB. Not written: simplify the drawing or export PNG.` });
        continue;
      }
      findings.push(...partFindings(part, profile, path.posix.basename(rel)));
      const liveReported = findings.some((f) => f.check === 'svg-text-live' && f.message.startsWith(path.posix.basename(rel)));
      findings.push(...svgFileFindings(svg, { profile: profileId, file: path.posix.basename(rel) }).filter((f) => f.check !== 'svg-unsafe' && !(liveReported && f.check === 'svg-profile-text')));
      const abs = path.join(options.workspaceRoot, rel);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, svg, 'utf8');
      written.push({ path: rel, bytes, width: Math.round(part.width), height: Math.round(part.height), name: part.name });
    }
    if (!written.length) return { ok: false, code: 'over-budget', error: findings.filter((f) => f.severity === 'error').map((f) => f.message).join(' ') };
    try {
      await writeArtifactManifest({
        workspaceRoot: options.workspaceRoot,
        entryPath: options.entryPath,
        artifactManifest: { ...manifest, metadata: mergeExportRecords(manifest.metadata, written.map((f) => ({ path: f.path, format: 'svg', profile: profileId, exportedAt }))) },
      });
    } catch (err) {
      warnings.push(`Exported, but couldn't record the export in the manifest: ${err instanceof Error ? err.message : String(err)}`);
    }
    return { ok: true, svg: true, profile: profileId, files: written, findings, warnings, browserPath: browser.browserURL ?? browser.executablePath };
  } catch (err) {
    return { ok: false, code: 'capture-failed', error: `SVG export failed using ${browser.browserURL ?? browser.executablePath}: ${err instanceof Error ? err.message : String(err)}` };
  } finally {
    await session?.close();
  }
}

export function formatSvgExportResult(result: SvgExportResult): string {
  if (!result.ok) return `Export failed (${result.code}): ${result.error}`;
  const profile = SVG_PROFILES[result.profile];
  const lines = [`Exported ${result.files.length} SVG file(s) for ${profile.label}:`, ...result.files.map((f) => `- ${f.path} — ${f.width}×${f.height}, ${(f.bytes / 1024).toFixed(1)} KB (${f.name})`)];
  if (result.findings.length) lines.push(...formatPreflight(result.findings, 'export again'));
  lines.push(profile.howTo);
  const warnings = result.warnings.filter((w) => !w.startsWith('Failed to load: '));
  if (warnings.length) lines.push('Warnings:', ...warnings.map((w) => `- ${w}`));
  return lines.join('\n');
}

/**
 * An SVG design as a PNG or JPEG at an exact size (favicons, app icons, PNG logos): width alone keeps the
 * drawing's aspect, width and height fit it inside that box, neither gives its own size times scale.
 * PNGs keep a transparent background. Written to exports/<name>-<width>[x<height>].<ext>.
 */
export async function exportSvgPicture(options: { workspaceRoot: string; entryPath: string; format: 'png' | 'jpeg'; width?: number; height?: number; scale?: number; browserPath?: string }): Promise<ExportArtifactResult> {
  const bad = (error: string): ExportArtifactResult => ({ ok: false, code: 'invalid-args', error });
  const dim = (v: number | undefined, name: string) => (v !== undefined && !(Number.isInteger(v) && v >= 8 && v <= 8192) ? `${name} must be a whole number of px between 8 and 8192.` : undefined);
  const invalid = dim(options.width, 'width') ?? dim(options.height, 'height') ?? (options.scale !== undefined && !(options.scale > 0 && options.scale <= 8) ? 'scale must be between 0 and 8.' : undefined);
  if (invalid) return bad(invalid);
  let artifact;
  try {
    artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: options.entryPath });
  } catch (err) {
    return bad(err instanceof Error ? err.message : String(err));
  }
  if (!artifact) return { ok: false, code: 'not-found', error: `No artifact entry file found at ${options.entryPath}.` };
  if (!artifact.manifest) return { ok: false, code: 'not-registered', error: `${options.entryPath} exists but isn't registered (no .artifact.json sidecar). Call register_feima_design_artifact first.` };
  let svg: string;
  try {
    svg = cleanSvgSource(artifact.entryContent).svg;
  } catch {
    return { ok: false, code: 'capture-failed', error: 'The file has no <svg> element.' };
  }
  const natural = svgNaturalSize(svg);
  const aspect = natural.width / natural.height;
  let width: number;
  let height: number;
  if (options.width !== undefined && options.height !== undefined) {
    width = options.width;
    height = options.height;
  } else if (options.width !== undefined) {
    width = options.width;
    height = Math.max(1, Math.round(width / aspect));
  } else if (options.height !== undefined) {
    height = options.height;
    width = Math.max(1, Math.round(height * aspect));
  } else {
    width = Math.max(1, Math.round(natural.width * (options.scale ?? 1)));
    height = Math.max(1, Math.round(natural.height * (options.scale ?? 1)));
  }
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return { ok: false, code: 'no-browser', error: browser.message };
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
  const base = path.posix.basename(relEntry, path.posix.extname(relEntry));
  const ext = options.format === 'png' ? 'png' : 'jpg';
  const square = width === height || (options.height === undefined && options.width !== undefined) || (options.width === undefined && options.height !== undefined);
  const rel = path.posix.join(path.posix.dirname(relEntry), 'exports', `${base}-${square ? width : `${width}x${height}`}.${ext}`);
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { page } = session;
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    const src = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
    const ground = options.format === 'png' ? 'transparent' : '#ffffff';
    await page.setContent(
      `<!doctype html><html><body style="margin:0;background:${ground}"><img src="${src}" alt="" style="display:block;width:${width}px;height:${height}px;object-fit:contain"></body></html>`,
      { waitUntil: 'load' },
    );
    await page.evaluate('document.images[0].decode()');
    const data = Buffer.from(
      await page.screenshot(options.format === 'png' ? { type: 'png', omitBackground: true, clip: { x: 0, y: 0, width, height } } : { type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width, height } }),
    );
    await fs.mkdir(path.dirname(path.join(options.workspaceRoot, rel)), { recursive: true });
    await fs.writeFile(path.join(options.workspaceRoot, rel), data);
    const exportedAt = new Date().toISOString();
    await writeArtifactManifest({
      workspaceRoot: options.workspaceRoot,
      entryPath: relEntry,
      artifactManifest: { ...artifact.manifest, metadata: mergeExportRecords(artifact.manifest.metadata, [{ path: rel, format: options.format, width, height, exportedAt }]) },
    });
    return {
      ok: true,
      mode: 'image',
      files: [{ path: rel, width, height, bytes: data.length, format: options.format }],
      viewport: { width, height },
      scale: 1,
      sizeSource: options.width !== undefined || options.height !== undefined ? 'explicit' : 'default',
      sizeDetail: `the SVG drawn at ${width}×${height} px`,
      warnings: [],
      browserPath: browser.browserURL ?? browser.executablePath,
    };
  } catch (err) {
    return { ok: false, code: 'capture-failed', error: `Export failed using ${browser.executablePath}: ${err instanceof Error ? err.message : String(err)}` };
  } finally {
    await session?.close();
  }
}
