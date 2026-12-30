// HyperFrames interop (openspec refresh-hyperframes): film a HyperFrames composition on the kit's virtual clock,
// and write or read a HyperFrames project ZIP. Markup follows HyperFrames 0.10.70 (Apache-2.0, heygen-com/hyperframes):
// a root element with data-composition-id, data-width, data-height and data-duration in seconds; clips with
// class="clip", data-start, data-duration and data-track-index; paused GSAP timelines registered on
// window.__timelines; @hyperframes/shader-transitions scenes driven by the same timeline.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import JSZip from 'jszip';

/** The HyperFrames release the kit's markup and project files follow (recorded in NOTICE). */
export const HYPERFRAMES_RELEASE = '0.10.70';
const PROJECT_SCHEMA = 'https://hyperframes.heygen.com/schema/hyperframes.json';
/** Folder in an exported project ZIP that keeps the kit's own page, so a ZIP made here imports back exactly. */
export const KIT_SOURCE_DIR = 'feima';

/** A page built as a HyperFrames composition: a root with data-composition-id (its timelines are registered by its own script or by HyperShader.init). */
export function isHyperframesComposition(html: string): boolean {
  return /\bdata-composition-id\s*=/.test(html) && /__timelines|HyperShader\s*\.\s*init|gsap/i.test(html);
}

/** Whether the page uses HyperFrames shader transitions. */
export function usesShaderTransitions(html: string): boolean {
  return /HyperShader\s*\.\s*init|@hyperframes\/shader-transitions|hyper-shader/i.test(html);
}

/** Runs before the page's scripts: HyperShader shows no loading overlay while it captures scenes. */
export const HYPERFRAMES_PRELOAD_SCRIPT = `window.__HF_SHADER_LOADING = 'none';`;

/**
 * Installs window.__odHyperframes in the page: duration() in seconds (root data-duration, else the longest
 * registered timeline), seek(t) that moves every registered timeline to film time t and shows only the clips
 * live at t, and webgl() for the shader fallback check. Seeking (not playing) keeps frames identical across runs.
 */
export const HYPERFRAMES_DRIVER_SCRIPT = String.raw`(() => {
  const roots = () => Array.prototype.filter.call(document.querySelectorAll('[data-composition-id]'), (el) => !el.closest('template'));
  const root = () => roots()[0] || null;
  const timelines = () => { const t = window.__timelines || {}; return Object.keys(t).map((k) => t[k]).filter((tl) => tl && typeof tl.seek === 'function'); };
  const clipStart = (el) => { const n = Number(el.getAttribute('data-start')); return Number.isFinite(n) ? n : 0; };
  window.__odHyperframes = {
    duration() {
      const r = root();
      const own = r ? Number(r.getAttribute('data-duration')) : NaN;
      if (Number.isFinite(own) && own > 0) return own;
      let max = 0;
      for (const tl of timelines()) { try { const d = typeof tl.duration === 'function' ? tl.duration() : 0; if (d > max) max = d; } catch (e) {} }
      return max;
    },
    seek(t) {
      for (const tl of timelines()) { try { if (typeof tl.pause === 'function') tl.pause(); tl.seek(t, false); } catch (e) {} }
      const r = root();
      if (!r) return;
      for (const el of r.querySelectorAll('.clip[data-start]')) {
        const start = clipStart(el);
        const d = Number(el.getAttribute('data-duration'));
        const live = t >= start && (!Number.isFinite(d) || d <= 0 || t < start + d);
        el.style.visibility = live ? '' : 'hidden';
      }
    },
    unresolvedStarts() {
      const r = root();
      return r ? Array.prototype.filter.call(r.querySelectorAll('.clip[data-start]'), (el) => !Number.isFinite(Number(el.getAttribute('data-start')))).map((el) => el.id || el.getAttribute('data-start')) : [];
    },
    webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } },
  };
})()`;

/** Turns a kit film (data-duration frames in ms) into HyperFrames composition markup, keeping the kit's CSS and scripts. */
export function kitPageToComposition(html: string, size: { width: number; height: number }, durationS: number): string {
  let start = 0;
  const withClips = html.replace(/<(section|div|article)\b([^>]*\bdata-duration\s*=\s*"(\d+(?:\.\d+)?)"[^>]*)>/gi, (_m, tag: string, attrs: string, ms: string) => {
    const s = Number(ms) / 1000;
    const cls = /\bclass\s*=\s*"([^"]*)"/i.exec(attrs);
    let a = attrs.replace(/\bdata-duration\s*=\s*"[^"]*"/i, `data-duration="${+s.toFixed(3)}" data-od-duration-ms="${ms}"`);
    a = cls ? a.replace(cls[0], `class="${cls[1]} clip"`) : `${a} class="clip"`;
    const out = `<${tag}${a} data-start="${+start.toFixed(3)}" data-track-index="0">`;
    start += s;
    return out;
  });
  const open = `<div id="root" data-composition-id="main" data-start="0" data-width="${size.width}" data-height="${size.height}" data-duration="${+durationS.toFixed(3)}">`;
  const register = `<script>window.__timelines = window.__timelines || {}; window.__timelines["main"] = window.__timelines["main"] || (window.gsap ? gsap.timeline({ paused: true }) : { seek() {}, pause() {}, duration() { return ${+durationS.toFixed(3)}; } });</script>`;
  if (/<body\b[^>]*>/i.test(withClips)) return withClips.replace(/(<body\b[^>]*>)/i, `$1\n${open}`).replace(/<\/body>/i, `</div>\n${register}\n</body>`);
  return `${open}\n${withClips}\n</div>\n${register}`;
}

/** The project files HyperFrames looks for beside index.html. */
export function projectFiles(name: string, createdAt = new Date().toISOString()): { 'meta.json': string; 'hyperframes.json': string } {
  return {
    'meta.json': JSON.stringify({ id: name, name, createdAt }, null, 2) + '\n',
    'hyperframes.json': JSON.stringify({ $schema: PROJECT_SCHEMA, paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true } }, null, 2) + '\n',
  };
}

const SKIP_DIRS = new Set(['exports', '.open-design', 'node_modules', '.git', '.preview']);

async function walk(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = [];
  for (const d of await fs.readdir(path.join(dir, rel), { withFileTypes: true }).catch(() => [])) {
    if (d.name.startsWith('.') && d.isDirectory()) continue;
    const r = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) {
      if (!SKIP_DIRS.has(d.name)) out.push(...(await walk(dir, r)));
    } else if (d.isFile() && !/\.artifact\.json$|\.comments\.json$/.test(d.name)) out.push(r);
  }
  return out;
}

/**
 * Writes a HyperFrames project ZIP for a design: index.html as a composition (as is when the page already is one),
 * the design folder's assets, meta.json, hyperframes.json, MOTION.md when present, and the kit page under feima/.
 */
export async function writeHyperframesProject(input: { workspaceRoot: string; entryPath: string; html: string; width: number; height: number; durationS: number; out: string }): Promise<{ bytes: number; contents: string[]; converted: boolean; notCarried: string[] }> {
  const zip = new JSZip();
  const entryDir = path.dirname(path.join(input.workspaceRoot, input.entryPath));
  const entryName = path.basename(input.entryPath);
  const name = entryName.replace(/\.html?$/i, '');
  const converted = !isHyperframesComposition(input.html);
  const notCarried: string[] = [];
  if (converted) {
    if (/@keyframes|\banimation\s*:|\btransition\s*:/i.test(input.html)) notCarried.push('CSS animations and transitions: HyperFrames seeks GSAP timelines, so move them into window.__timelines["main"] to see them in its studio (the kit page under feima/ keeps them).');
    if (/requestAnimationFrame|<canvas\b/i.test(input.html)) notCarried.push('Canvas or requestAnimationFrame drawing runs on HyperFrames\' own clock, not seeked frame by frame.');
    if (/<audio-cue\b|data-od-sound/i.test(input.html)) notCarried.push('Sound made in code (audio-cue): export a video-package for the WAV stems, or render the film with the kit.');
  }
  const contents: string[] = [];
  zip.file('index.html', converted ? kitPageToComposition(input.html, { width: input.width, height: input.height }, input.durationS) : input.html);
  contents.push('index.html');
  const files = projectFiles(name);
  for (const [k, v] of Object.entries(files)) {
    zip.file(k, v);
    contents.push(k);
  }
  for (const rel of await walk(entryDir)) {
    if (rel === entryName || rel === 'index.html' || rel === 'meta.json' || rel === 'hyperframes.json') continue;
    zip.file(rel, await fs.readFile(path.join(entryDir, rel)));
    contents.push(rel);
  }
  zip.file(`${KIT_SOURCE_DIR}/${entryName}`, input.html);
  contents.push(`${KIT_SOURCE_DIR}/${entryName}`);
  zip.file(
    'README.txt',
    [
      `HyperFrames project (markup of HyperFrames ${HYPERFRAMES_RELEASE}), made with Feima Design.`,
      '',
      `Open it: unzip, then run "npx hyperframes@${HYPERFRAMES_RELEASE} preview" in the folder, or "npx hyperframes@${HYPERFRAMES_RELEASE} render -o film.mp4". Check it with "npx hyperframes@${HYPERFRAMES_RELEASE} lint .".`,
      converted ? `The kit page was turned into a composition: each data-duration frame is a clip on track 0, one after another. The original page is in ${KIT_SOURCE_DIR}/; importing this ZIP into Feima Design restores it exactly.` : 'The page was already a HyperFrames composition and is included as is.',
      ...(notCarried.length ? ['', 'Not carried into HyperFrames:', ...notCarried.map((n) => `- ${n}`)] : []),
    ].join('\n') + '\n',
  );
  contents.push('README.txt');
  const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  await fs.mkdir(path.dirname(input.out), { recursive: true });
  await fs.writeFile(input.out, data);
  return { bytes: data.length, contents, converted, notCarried };
}

export interface HyperframesProjectRead {
  /** The page to make the design from. */
  html: string;
  /** Where it came from: the kit page kept under feima/, or the project's own composition. */
  origin: 'kit' | 'hyperframes';
  /** Other files to place beside the page, relative to it. */
  assets: Array<{ path: string; data: Buffer }>;
  motionDoc?: string;
  /** Parts the import could not carry, for the result. */
  notCarried: string[];
  /** The project's name from meta.json, if any. */
  name?: string;
}

/** True when the ZIP's file list is a HyperFrames project (index.html plus a project file), as HyperFrames itself decides. */
export function isHyperframesProject(fileNames: string[]): boolean {
  const names = new Set(fileNames);
  return names.has('index.html') && ['hyperframes.json', 'meta.json', 'project.json'].some((n) => names.has(n));
}

/** Reads a HyperFrames project ZIP (one made here, by HyperFrames or by OpenMotion). */
export async function readHyperframesProject(data: Buffer): Promise<HyperframesProjectRead | { error: string }> {
  const zip = await JSZip.loadAsync(data);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir && !n.startsWith('__MACOSX/'));
  // A ZIP of a folder: strip the one top folder.
  const top = names[0]?.split('/')[0];
  const prefix = top && names.every((n) => n.startsWith(`${top}/`)) ? `${top}/` : '';
  const rel = (n: string) => n.slice(prefix.length);
  if (!isHyperframesProject(names.map(rel))) return { error: 'The ZIP is not a HyperFrames project: it needs index.html and hyperframes.json, meta.json or project.json at its top.' };
  const read = (r: string) => zip.file(prefix + r);
  let name: string | undefined;
  try {
    const meta = JSON.parse((await read('meta.json')?.async('string')) ?? '{}') as { name?: unknown };
    if (typeof meta.name === 'string') name = meta.name;
  } catch {
    /* no usable meta.json */
  }
  const kitPage = names.map(rel).find((r) => r.startsWith(`${KIT_SOURCE_DIR}/`) && /\.html?$/i.test(r) && !r.slice(KIT_SOURCE_DIR.length + 1).includes('/'));
  const html = await read(kitPage ?? 'index.html')!.async('string');
  const notCarried: string[] = [];
  if (!kitPage) {
    if (/data-composition-src\s*=/.test(html)) notCarried.push('Sub-compositions (data-composition-src) are kept as files and loaded by the page; the kit films the page as the browser shows it.');
    if (/data-start\s*=\s*"[^"\d.-]/.test(html)) notCarried.push('Clip starts given as references ("intro + 2") are not resolved by the kit; give them in seconds.');
    if (/\.hfx|data-hf-avatar|heygen/i.test(html)) notCarried.push('HeyGen avatars and hosted media need HyperFrames\' own renderer.');
  }
  const assets: Array<{ path: string; data: Buffer }> = [];
  let motionDoc: string | undefined;
  for (const n of names) {
    const r = rel(n);
    if (r === 'index.html' || r === kitPage || r === 'meta.json' || r === 'hyperframes.json' || r === 'project.json' || r === 'package.json' || r === 'README.txt' || r.startsWith(`${KIT_SOURCE_DIR}/`) || r.startsWith('node_modules/') || r.includes('..')) continue;
    if (r === 'MOTION.md') {
      motionDoc = await zip.file(n)!.async('string');
      continue;
    }
    assets.push({ path: r, data: await zip.file(n)!.async('nodebuffer') });
  }
  return { html, origin: kitPage ? 'kit' : 'hyperframes', assets, ...(motionDoc !== undefined ? { motionDoc } : {}), notCarried, ...(name ? { name } : {}) };
}

export type HyperframesExportResult =
  | { ok: true; hyperframes: true; files: Array<{ path: string; bytes: number; width: number; height: number }>; contents: string[]; converted: boolean; notCarried: string[]; warnings: string[]; findings: never[] }
  | { ok: false; code: 'not-found' | 'not-registered' | 'invalid-args'; error: string };

/** Sum of a kit page's data-duration frames in seconds (0 when it has none). */
export function kitFilmSeconds(html: string): number {
  let ms = 0;
  for (const m of html.matchAll(/<(?!audio|video)[a-z][a-z0-9-]*\b[^>]*\bdata-duration\s*=\s*"(\d+(?:\.\d+)?)"[^>]*>/gi)) {
    if (/data-od-caption/.test(m[0])) continue;
    ms += Number(m[1]);
  }
  return ms / 1000;
}

/** format "hyperframes": exports/<name>-hyperframes.zip, a HyperFrames project of the design. */
export async function exportHyperframes(input: { workspaceRoot: string; entryPath: string; width?: number; height?: number; duration?: number; readArtifact: (o: { workspaceRoot: string; entryPath: string }) => Promise<{ entryContent: string; manifest?: Record<string, unknown> | null } | null> }): Promise<HyperframesExportResult> {
  const artifact = await input.readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  if (!artifact) return { ok: false, code: 'not-found', error: `No artifact entry file found at ${input.entryPath}.` };
  if (!artifact.manifest) return { ok: false, code: 'not-registered', error: `${input.entryPath} exists but isn't registered. Call register_feima_design_artifact first.` };
  const html = artifact.entryContent;
  const meta = (artifact.manifest.metadata ?? {}) as { size?: { width?: number; height?: number } };
  const root = /data-composition-id[^>]*data-width="(\d+)"[^>]*data-height="(\d+)"/.exec(html);
  const width = input.width ?? (root ? Number(root[1]) : meta.size?.width) ?? 1920;
  const height = input.height ?? (root ? Number(root[2]) : meta.size?.height) ?? 1080;
  const durationS = input.duration ?? (kitFilmSeconds(html) || 5);
  const warnings: string[] = [];
  if (!isHyperframesComposition(html) && kitFilmSeconds(html) === 0 && input.duration === undefined) warnings.push('The page has no data-duration frames, so the composition runs 5 s; pass duration to set it.');
  const entryRel = input.entryPath.split(path.sep).join('/');
  const outRel = path.posix.join(path.posix.dirname(entryRel), 'exports', `${path.posix.basename(entryRel).replace(/\.html?$/i, '')}-hyperframes.zip`);
  const written = await writeHyperframesProject({ workspaceRoot: input.workspaceRoot, entryPath: entryRel, html, width, height, durationS, out: path.join(input.workspaceRoot, outRel) });
  return { ok: true, hyperframes: true, files: [{ path: outRel, bytes: written.bytes, width, height }], contents: written.contents, converted: written.converted, notCarried: written.notCarried, warnings, findings: [] };
}

export function formatHyperframesExportResult(result: HyperframesExportResult): string {
  if (!result.ok) return `Export failed (${result.code}): ${result.error}`;
  const f = result.files[0];
  return [
    `HyperFrames project: ${f.path} (${(f.bytes / 1024).toFixed(0)} KB, ${f.width}×${f.height}) with ${result.contents.join(', ')}.`,
    result.converted ? 'The kit page was turned into a HyperFrames composition (each frame a clip); the original page rides along under feima/ so importing the ZIP back restores it.' : 'The page is already a HyperFrames composition and went in as is.',
    `Open it with npx hyperframes@${HYPERFRAMES_RELEASE} preview in the unzipped folder.`,
    ...result.notCarried.map((n) => `Not carried: ${n}`),
    ...result.warnings,
  ].join('\n');
}
