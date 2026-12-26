import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { runMenuExport } from './menuCommands';
import { ASSET_RESOLUTIONS, menuMetadata, readArtifact, ContentIndex, exportArtifact, formatExportResult, isMenu, isPhotoBook, PASTE_TARGETS, resolvePrintHouse, type AssetResolution, type ExportArtifactOptions, type ExportFormat, type PasteTarget } from '@feimacode/open-design-agent-kit-core';
import { TROUBLESHOOTING_URL } from './docsLinks';
import { getContentAssetsRoot } from './env';
import { runPhotoBookExport } from './photoCommands';

export interface ExportCliOptions {
  width?: string;
  height?: string;
  scale?: string;
  format?: string;
  quality?: string;
  selector?: string;
  /** --part: svg only, one drawing by its data-od-id. */
  part?: string;
  /** --svg-profile: svg only. */
  svgProfile?: string;
  maxBytes?: string;
  browser?: string;
  workspace?: string;
  deck?: boolean;
  /** Comma-separated 1-based slide numbers, e.g. "1,3". */
  slides?: string;
  /** Decks with --format pptx: native text, shapes and pictures instead of one picture per slide. */
  editable?: boolean;
  /** --badge / --no-badge (standalone and site only); undefined keeps the format default. */
  badge?: boolean;
  preset?: string;
  bleed?: string;
  cropMarks?: boolean;
  dpi?: string;
  printHouse?: string;
  check?: boolean;
  /** Relative to the current directory, like the entry path. */
  data?: string;
  sheet?: string;
  nameField?: string;
  split?: boolean;
  /** Comma-separated format ids. */
  presets?: string;
  shapeSheet?: boolean;
  /** paste: wechat, notion, newsletter or generic. */
  target?: string;
  /** site, email, paste: where the files will be hosted. */
  baseUrl?: string;
  /** standalone: embed the page's declared remote assets. */
  embedAssets?: boolean;
  /** With --embed-assets: 1k, 2k or 4k. */
  maxResolution?: string;
  campaignSheet?: boolean;
  transparent?: boolean;
  fps?: string;
  duration?: string;
  /** A frame number from 1 or a frame's data-od-id. */
  scene?: string;
  /** "start,end" in seconds. */
  range?: string;
  /** Film length cap in seconds (also OPEN_DESIGN_MAX_FILM_SECONDS). */
  maxFilmSeconds?: string;
  /** --loop / --no-loop (gif). */
  loop?: boolean;
  ffmpeg?: string;
  audio?: string;
  audioVolume?: string;
  captions?: string;
  /** --no-burn-captions sets false. */
  burnCaptions?: boolean;
  captionStyle?: string;
  captionPosition?: string;
  captionSize?: string;
  /** "en=en.vtt,es=es.vtt" */
  captionsByLanguage?: string;
}

export class ExportArgsError extends Error {}

function parseLanguageMap(value: string | undefined): Record<string, string> | undefined {
  if (value === undefined) return undefined;
  const out: Record<string, string> = {};
  for (const pair of value.split(',').map((s) => s.trim()).filter(Boolean)) {
    const at = pair.indexOf('=');
    if (at <= 0) throw new ExportArgsError(`--captions-by-language takes lang=file pairs, e.g. en=en.vtt,es=es.vtt; got "${pair}".`);
    out[pair.slice(0, at).trim()] = pair.slice(at + 1).trim();
  }
  return out;
}

function parseRange(value: string | undefined): [number, number] | undefined {
  if (value === undefined) return undefined;
  const parts = value.split(',').map((s) => Number(s.trim()));
  if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) throw new ExportArgsError(`--range takes "start,end" in seconds, e.g. 12,18; got "${value}".`);
  return [parts[0], parts[1]];
}

function parseIntFlag(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n)) throw new ExportArgsError(`--${name} must be an integer (got "${value}").`);
  return n;
}

function parseNumberFlag(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new ExportArgsError(`--${name} must be a number (got "${value}").`);
  return n;
}

function parseTarget(value: string | undefined): PasteTarget | undefined {
  if (value === undefined) return undefined;
  if (!(PASTE_TARGETS as readonly string[]).includes(value)) throw new ExportArgsError(`--target must be ${PASTE_TARGETS.join(', ')} (got "${value}").`);
  return value as PasteTarget;
}

function parseResolution(value: string | undefined): AssetResolution | undefined {
  if (value === undefined) return undefined;
  const r = value.toLowerCase();
  if (!(ASSET_RESOLUTIONS as readonly string[]).includes(r)) throw new ExportArgsError(`--max-resolution must be ${ASSET_RESOLUTIONS.join(', ')} (got "${value}").`);
  return r as AssetResolution;
}

/** Maps CLI string flags onto exportArtifact options (range checks happen in core). */
export function parseExportFlags(flags: ExportCliOptions): Omit<ExportArtifactOptions, 'workspaceRoot' | 'entryPath'> {
  let format: ExportFormat | undefined;
  if (flags.format !== undefined) {
    const f = flags.format.toLowerCase();
    if (f === 'png' || f === 'pdf' || f === 'pptx' || f === 'standalone' || f === 'site' || f === 'email' || f === 'paste' || f === 'mp4' || f === 'webm' || f === 'gif' || f === 'mov' || f === 'video-package' || f === 'hyperframes' || f === 'svg') format = f;
    else if (f === 'jpeg' || f === 'jpg') format = 'jpeg';
    else throw new ExportArgsError(`--format must be png, jpeg, pdf, pptx, standalone, site, email, paste, mp4, webm, gif, mov, video-package, hyperframes or svg (got "${flags.format}").`);
  }
  let slides: number[] | undefined;
  if (flags.slides !== undefined) {
    slides = flags.slides.split(',').map((part) => {
      const n = Number(part.trim());
      if (!Number.isInteger(n) || n < 1) throw new ExportArgsError(`--slides must be comma-separated slide numbers like 1,3 (got "${flags.slides}").`);
      return n;
    });
  }
  return {
    width: parseIntFlag('width', flags.width),
    height: parseIntFlag('height', flags.height),
    scale: parseNumberFlag('scale', flags.scale),
    quality: parseIntFlag('quality', flags.quality),
    maxBytes: parseIntFlag('max-bytes', flags.maxBytes),
    format,
    selector: flags.selector,
    part: flags.part,
    svgProfile: flags.svgProfile as ExportArtifactOptions['svgProfile'],
    browserPath: flags.browser,
    deck: flags.deck,
    slides,
    editable: flags.editable,
    badge: flags.badge,
    preset: flags.preset,
    bleed: parseNumberFlag('bleed', flags.bleed),
    cropMarks: flags.cropMarks,
    dpi: parseIntFlag('dpi', flags.dpi),
    checkOnly: flags.check,
    data: flags.data,
    sheet: flags.sheet,
    nameField: flags.nameField,
    split: flags.split,
    presets: flags.presets === undefined ? undefined : flags.presets.split(',').map((id) => id.trim()).filter(Boolean),
    shapeSheet: flags.shapeSheet,
    target: parseTarget(flags.target),
    baseUrl: flags.baseUrl,
    embedAssets: flags.embedAssets,
    maxResolution: parseResolution(flags.maxResolution),
    campaignSheet: flags.campaignSheet,
    transparent: flags.transparent,
    fps: parseIntFlag('fps', flags.fps),
    duration: parseNumberFlag('duration', flags.duration),
    scene: flags.scene === undefined ? undefined : /^\d+$/.test(flags.scene.trim()) ? Number(flags.scene.trim()) : flags.scene.trim(),
    range: parseRange(flags.range),
    maxFilmSeconds: parseNumberFlag('max-film-seconds', flags.maxFilmSeconds),
    loop: flags.loop,
    ffmpegPath: flags.ffmpeg,
    audio: flags.audio,
    audioVolume: parseNumberFlag('audio-volume', flags.audioVolume),
    captions: flags.captions,
    burnCaptions: flags.burnCaptions === false ? false : undefined,
    captionStyle: flags.captionStyle as ExportArtifactOptions['captionStyle'],
    captionPosition: flags.captionPosition as ExportArtifactOptions['captionPosition'],
    captionSize: flags.captionSize as ExportArtifactOptions['captionSize'],
    captionsByLanguage: parseLanguageMap(flags.captionsByLanguage),
  };
}

async function isDirectory(p: string): Promise<boolean> {
  try {
    return (await fs.stat(p)).isDirectory();
  } catch {
    return false;
  }
}

/** The visible designs folder Claude Desktop saves into (openspec desktop-visible-design-folder). */
const VISIBLE_DESIGNS_DIR = 'Open Design';

/**
 * The workspace an artifact belongs to: an explicit --workspace, else the
 * nearest ancestor of the entry file that contains an `.open-design/`
 * directory, else the nearest `Open Design/` folder Claude Desktop saved it
 * in (its parent when that holds `.open-design/`), else the current directory.
 */
export async function resolveWorkspaceRoot(entryPath: string, explicit: string | undefined, cwd: string): Promise<string> {
  return (await resolveWorkspace(entryPath, explicit, cwd)).root;
}

/** The workspace and, for a visible `Open Design/` folder, its designs folder relative to it. */
export async function resolveWorkspace(entryPath: string, explicit: string | undefined, cwd: string): Promise<{ root: string; visible: boolean; designsDir?: string }> {
  if (explicit) return { root: path.resolve(cwd, explicit), visible: false };
  let dir = path.dirname(path.resolve(cwd, entryPath));
  for (;;) {
    if (await isDirectory(path.join(dir, '.open-design'))) return { root: dir, visible: false };
    const parent = path.dirname(dir);
    if (path.basename(dir) === VISIBLE_DESIGNS_DIR) {
      return (await isDirectory(path.join(parent, '.open-design'))) ? { root: parent, visible: true, designsDir: VISIBLE_DESIGNS_DIR } : { root: dir, visible: true, designsDir: '.' };
    }
    if (parent === dir) return { root: cwd, visible: false };
    dir = parent;
  }
}

export async function runExport(entryArg: string, flags: ExportCliOptions, cwd = process.cwd()): Promise<number> {
  const { root: workspaceRoot, visible, designsDir } = await resolveWorkspace(entryArg, flags.workspace, cwd);
  const entryPath = path.relative(workspaceRoot, path.resolve(cwd, entryArg));
  if ((flags.format === undefined || flags.format === 'pdf') && (await isMenu(workspaceRoot, entryPath)) && (await menuKind(workspaceRoot, entryPath)) === 'print') {
    return runMenuExport(workspaceRoot, visible ? (designsDir ?? '.') : '.open-design', entryPath, { cropMarks: flags.cropMarks, browser: flags.browser });
  }
  if (flags.format === 'photo-order' || (await isPhotoBook(workspaceRoot, entryPath))) {
    return runPhotoBookExport(workspaceRoot, visible ? (designsDir ?? '.') : '.open-design', entryPath, flags.format, { cropMarks: flags.cropMarks, browser: flags.browser });
  }
  const options = parseExportFlags(flags);
  if (options.data !== undefined) options.data = path.relative(workspaceRoot, path.resolve(cwd, options.data));
  const contentIndex = new ContentIndex(getContentAssetsRoot());
  if (flags.printHouse !== undefined) {
    const house = await resolvePrintHouse(contentIndex, flags.printHouse);
    if (!house.ok) {
      console.error(house.error.replace('list_feima_design_print_houses shows their sizes', 'the print guide lists their sizes'));
      return 1;
    }
    options.printHouse = house.printHouse;
  }

  const result = await exportArtifact({
    ...options,
    workspaceRoot,
    entryPath,
    // Saved by Claude Desktop in a visible folder: images, PDFs and slides go beside the design, as there.
    ...(visible ? { layout: 'visible' as const, outputDir: designsDir } : {}),
    remixSource: (id) => contentIndex.getRemixSource(id),
    lookupAspectHint: async (id) => (await contentIndex.getSkill(id))?.aspectHint,
  });
  if (!result.ok) {
    console.error(formatExportResult(result));
    console.error(`See ${TROUBLESHOOTING_URL}`);
    return 1;
  }
  // stdout: one path per line, for scripts (the folder, for a site bundle); details to stderr.
  if ('output' in result) console.log(path.join(workspaceRoot, result.output));
  else for (const file of result.files) console.log(path.join(workspaceRoot, file.path));
  console.error(formatExportResult(result));
  return 0;
}

/** The exact argv `render-video` runs; exported for tests. */
export function buildRenderVideoArgs(compositionDir: string, output: string, quality: string | undefined): string[] {
  return ['--yes', 'hyperframes', 'render', compositionDir, '--quality', quality ?? 'high', '--output', output];
}

export async function runRenderVideo(compositionDir: string, flags: { output: string; quality?: string }): Promise<number> {
  const args = buildRenderVideoArgs(compositionDir, flags.output, flags.quality);
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  console.error(`$ ${npx} ${args.join(' ')}`);
  await fs.mkdir(path.dirname(path.resolve(flags.output)), { recursive: true });
  return new Promise<number>((resolve) => {
    const child = spawn(npx, args, { stdio: 'inherit', shell: process.platform === 'win32' });
    child.on('error', (err) => {
      console.error(`Failed to start npx: ${err.message}`);
      resolve(1);
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

async function menuKind(workspaceRoot: string, entryPath: string): Promise<string | undefined> {
  const art = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  return menuMetadata(art?.manifest)?.kind;
}
