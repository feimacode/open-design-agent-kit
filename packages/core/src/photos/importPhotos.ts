// import_feima_design_photos and get_feima_design_photo_set (openspec
// add-photo-intake). The host brings the photos in (its own file access,
// connectors, or the hosted upload page) and the kit takes what it can reach:
// workspace files and folders, download links, a few small base64 photos, and
// uploads. Full-size photos never pass through the model.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { findBrowser, openHeadlessBrowser, type HeadlessBrowser } from '../export/browserDiscovery';
import { validateLiveUrls } from '../export/livePage';
import { imageSize, sniffImage, stripImageMetadata } from '../portfolio/images';
import { analyzePhoto } from './analyze';
import { SCREEN_DIR, screenCopyPath } from './screenCopies';
import { writeContactSheets, SHEETS_DIR, type ContactSheet } from './contactSheet';
import { hasHeifTransform, isHeic, orientationSwapsSides, readExif } from './exif';
import { decodeHeicToPng } from './heic';
import {
  assignDuplicateGroups,
  MAX_PHOTO_BYTES,
  MAX_SET_PHOTOS,
  newPhotoSet,
  photoDay,
  photoFlags,
  photosByDate,
  photoSetAbsDir,
  photoSetDir,
  photoSetSlug,
  readPhotoSet,
  SMALL_PHOTO_PX,
  uploadStagingDir,
  writePhotoSet,
  type PhotoRecord,
  type PhotoSet,
  type PhotoSourceKind,
} from './photoSet';

export const MAX_DATA_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_DATA_SOURCES = 10;
export const MAX_PHOTO_SOURCES = 200;
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);
const MAX_REDIRECTS = 5;

export interface ImportPhotosInput {
  workspaceRoot: string;
  outputDir: string;
  /** The set's name; made into a slug. */
  set: string;
  title?: string;
  /** Keep GPS positions in the set (for grouping by place); never in outputs. */
  allowPlace?: boolean;
  sources: unknown[];
  /** The hosted gateway: no folders of the user's, and an upload page instead. */
  hosted?: boolean;
  /** A signed upload page link for this set (hosted only). */
  uploadLink?: (set: string) => string;
  browserPath?: string;
  /** Hosts allowed despite resolving to private addresses (tests and evals on 127.0.0.1). */
  allowHostsForTesting?: string[];
  fetchImpl?: typeof fetch;
  resolveHost?: (host: string) => Promise<string[]>;
  /** Tests: skip the browser even when one is installed. */
  noBrowser?: boolean;
}

export interface ImportPhotosResult {
  ok: boolean;
  error?: string;
  set?: string;
  added: PhotoRecord[];
  skipped: Array<{ source: string; reason: string }>;
  failed: Array<{ source: string; error: string }>;
  notes: string[];
  uploadLink?: string;
  total: number;
  sheets?: ContactSheet[];
  sheetImages?: Array<{ data: Buffer; mime: string }>;
}

interface Raw {
  data: Buffer;
  name: string;
  source: { kind: PhotoSourceKind; ref: string };
  fileDate?: string;
}

class LazyBrowser {
  private handle?: HeadlessBrowser | null;
  constructor(private readonly explicit?: string, private readonly disabled = false) {}
  async get() {
    if (this.disabled) return undefined;
    if (this.handle === undefined) {
      try {
        if (process.env.OPEN_DESIGN_BROWSER_URL?.trim()) this.handle = await openHeadlessBrowser();
        else {
          const found = await findBrowser({ explicitPath: this.explicit });
          this.handle = found.ok ? await openHeadlessBrowser({ executablePath: found.executablePath }) : null;
        }
      } catch {
        this.handle = null;
      }
    }
    return this.handle?.browser;
  }
  async close() {
    await this.handle?.close().catch(() => undefined);
  }
}

function describe(source: unknown): string {
  const s = (source ?? {}) as Record<string, unknown>;
  const url = typeof s.url === 'string' ? safeRef(s.url) : undefined;
  return String(s.path ?? url ?? s.name ?? s.kind ?? 'source');
}

/** A link without its query or fragment (they often carry access tokens). */
export function safeRef(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return 'link';
  }
}

function insideWorkspace(workspaceRoot: string, rel: string): string | undefined {
  const abs = path.resolve(workspaceRoot, rel);
  const within = path.relative(path.resolve(workspaceRoot), abs);
  return within.startsWith('..') || path.isAbsolute(within) ? undefined : abs;
}

function decodeBase64(data: string): Buffer | undefined {
  const compact = data.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length % 4 === 1) return undefined;
  return Buffer.from(compact, 'base64');
}

function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function listFolder(dir: string, depth = 2): Promise<string[]> {
  const out: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory() && depth > 0) out.push(...(await listFolder(full, depth - 1)));
    else if (e.isFile() && IMAGE_EXTENSIONS.has(path.extname(e.name).toLowerCase())) out.push(full);
  }
  return out;
}

async function readFileRaw(abs: string, rel: string, kind: PhotoSourceKind): Promise<Raw | { error: string }> {
  const stat = await fs.stat(abs).catch(() => undefined);
  if (!stat?.isFile()) return { error: 'no such file in the workspace.' };
  if (stat.size > MAX_PHOTO_BYTES) return { error: `it is ${(stat.size / 1048576).toFixed(1)} MB; the limit is ${MAX_PHOTO_BYTES / 1048576} MB per photo.` };
  return { data: await fs.readFile(abs), name: path.basename(abs), source: { kind, ref: rel }, fileDate: localDate(stat.mtime) };
}

/** Downloads one image link, checking every redirect hop against private addresses. */
export async function downloadPhoto(url: string, opts: { fetchImpl?: typeof fetch; resolveHost?: (host: string) => Promise<string[]>; allowHosts?: string[] }): Promise<{ data: Buffer; name: string } | { error: string }> {
  const doFetch = opts.fetchImpl ?? fetch;
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const valid = await validateLiveUrls(current, [], opts.resolveHost, opts.allowHosts ?? []);
    if (!valid.ok) return { error: valid.error };
    let res: Response;
    try {
      res = await doFetch(current, { redirect: 'manual', headers: { accept: 'image/heic,image/heif,image/jpeg,image/png,image/webp,image/*;q=0.8' }, signal: AbortSignal.timeout(60_000) });
    } catch (err) {
      return { error: `couldn't download it: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location')!, current).toString();
      continue;
    }
    if (res.status === 401 || res.status === 403) return { error: 'this link needs sign-in. Download the photo through your connector or to a folder, or use the upload page, then import it from there.' };
    if (!res.ok) return { error: `the link answered ${res.status}.` };
    const type = (res.headers.get('content-type') ?? '').toLowerCase();
    if (type.startsWith('text/html')) return { error: 'this link needs sign-in (it returned a web page, not a photo). Use a direct download link, a folder, or the upload page.' };
    const length = Number(res.headers.get('content-length'));
    if (Number.isFinite(length) && length > MAX_PHOTO_BYTES) return { error: `it is ${(length / 1048576).toFixed(1)} MB; the limit is ${MAX_PHOTO_BYTES / 1048576} MB per photo.` };
    const chunks: Buffer[] = [];
    let size = 0;
    if (res.body) {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_PHOTO_BYTES) {
          await reader.cancel().catch(() => undefined);
          return { error: `it is over the ${MAX_PHOTO_BYTES / 1048576} MB limit per photo.` };
        }
        chunks.push(Buffer.from(value));
      }
    }
    const disposition = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers.get('content-disposition') ?? '');
    const name = disposition ? decodeURIComponent(disposition[1]) : decodeURIComponent(path.posix.basename(new URL(current).pathname)) || 'photo';
    return { data: Buffer.concat(chunks), name };
  }
  return { error: 'too many redirects.' };
}

function sha256(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

async function storePhoto(
  input: ImportPhotosInput,
  set: PhotoSet,
  raw: Raw,
  browser: Awaited<ReturnType<LazyBrowser['get']>>,
  seen: Set<string>,
): Promise<{ record: Omit<PhotoRecord, 'n' | 'file' | 'thumb' | 'screen'>; stored: Buffer; ext: string; thumb?: Buffer; screen?: Buffer } | { skip: string } | { error: string }> {
  if (raw.data.length > MAX_PHOTO_BYTES) return { error: `it is ${(raw.data.length / 1048576).toFixed(1)} MB; the limit is ${MAX_PHOTO_BYTES / 1048576} MB per photo.` };
  const heic = isHeic(raw.data);
  const mime = heic ? 'image/heic' : sniffImage(raw.data);
  if (!mime || mime === 'image/gif') return { error: 'it is not a JPEG, PNG, WebP or HEIC photo.' };
  const exif = readExif(raw.data);
  const heifTurned = heic ? hasHeifTransform(raw.data) : false;
  const stripped = heic ? raw.data : stripImageMetadata(raw.data).data;
  let stored = stripped;
  let storedMime: string = mime;
  let width: number | undefined;
  let height: number | undefined;
  let thumb: Buffer | undefined;
  let screen: Buffer | undefined;
  const measured: Partial<PhotoRecord> & { clipLow?: number; clipHigh?: number } = {};
  if (browser) {
    try {
      const px = await analyzePhoto(browser, raw.data, mime, exif.orientation, heifTurned);
      width = px.width;
      height = px.height;
      if (px.upright) {
        stored = px.upright;
        storedMime = 'image/jpeg';
      }
      thumb = px.thumb;
      screen = px.screen;
      Object.assign(measured, { hash: px.hash, sharpness: px.sharpness, brightness: px.brightness, clipLow: px.clipLow, clipHigh: px.clipHigh });
    } catch (err) {
      const detail = err instanceof Error ? err.message.split('\n')[0] : String(err);
      return { error: heic ? `it is a HEIC photo that couldn't be read (${detail}).` : `the browser couldn't read it as an image (${detail}).` };
    }
  } else if (heic) {
    try {
      const decoded = await decodeHeicToPng(raw.data);
      stored = decoded.png;
      storedMime = 'image/png';
      const swap = !heifTurned && orientationSwapsSides(exif.orientation);
      width = swap ? decoded.height : decoded.width;
      height = swap ? decoded.width : decoded.height;
    } catch (err) {
      const detail = err instanceof Error ? err.message.split('\n')[0] : String(err);
      return { error: `it is a HEIC photo that couldn't be read (${detail}).` };
    }
  } else {
    const size = imageSize(stripped);
    if (!size) return { error: 'its size couldn\'t be read.' };
    const swap = orientationSwapsSides(exif.orientation);
    width = swap ? size.height : size.width;
    height = swap ? size.width : size.height;
  }
  const digest = sha256(stored);
  const existing = set.photos.find((p) => p.sha256 === digest);
  if (existing) return { skip: `already in the set as #${existing.n}` };
  if (seen.has(digest)) return { skip: 'the same photo came twice in this import' };
  seen.add(digest);
  const flags = photoFlags({ width: width!, height: height!, sharpness: measured.sharpness, brightness: measured.brightness, clipLow: measured.clipLow, clipHigh: measured.clipHigh });
  const takenAt = exif.takenAt ?? raw.fileDate;
  const record: Omit<PhotoRecord, 'n' | 'file' | 'thumb' | 'screen'> = {
    mime: storedMime,
    width: width!,
    height: height!,
    bytes: stored.length,
    sha256: digest,
    name: raw.name.slice(0, 120),
    takenAt,
    dateSource: exif.takenAt ? 'exif' : raw.fileDate ? 'file' : 'none',
    camera: exif.camera,
    place: input.allowPlace && exif.gps ? exif.gps : undefined,
    source: raw.source,
    hash: measured.hash,
    sharpness: measured.sharpness,
    brightness: measured.brightness,
    flags,
    maybePreview: raw.source.kind === 'url' && Math.max(width!, height!) < SMALL_PHOTO_PX ? true : undefined,
    addedAt: new Date().toISOString(),
  };
  if (!browser && exif.orientation && exif.orientation > 1) {
    // Without a browser the pixels can't be turned; record what the photo should look like.
    record.flags = [...record.flags];
  }
  const ext = storedMime === 'image/png' ? '.png' : storedMime === 'image/webp' ? '.webp' : '.jpg';
  return { record, stored, ext, thumb, screen };
}

/** Brings photos into a set; see the module comment. */
export async function importPhotos(input: ImportPhotosInput): Promise<ImportPhotosResult> {
  const result: ImportPhotosResult = { ok: false, added: [], skipped: [], failed: [], notes: [], total: 0 };
  const slug = photoSetSlug(String(input.set ?? ''));
  if (!slug) {
    result.error = 'set is required: a short name for the album\'s photos, e.g. "japan-2026".';
    return result;
  }
  result.set = slug;
  if (!Array.isArray(input.sources) || input.sources.length === 0) {
    result.error = 'sources is required: a list of { kind: "file" | "folder" | "url" | "data" | "upload", ... }.';
    return result;
  }
  if (input.sources.length > MAX_PHOTO_SOURCES) {
    result.error = `At most ${MAX_PHOTO_SOURCES} sources per call (got ${input.sources.length}); pass a folder, or import the rest in another call.`;
    return result;
  }
  const dataSources = input.sources.filter((s) => (s as { kind?: unknown } | null)?.kind === 'data');
  if (dataSources.length > MAX_DATA_SOURCES) {
    result.error = `At most ${MAX_DATA_SOURCES} base64 photos per call (got ${dataSources.length}). Full-size photos should come as files, a folder, links or the upload page, not base64.`;
    return result;
  }
  const set = (await readPhotoSet(input.workspaceRoot, input.outputDir, slug)) ?? newPhotoSet(slug, input.title?.trim() || undefined, input.allowPlace === true);
  if (input.title?.trim()) set.title = input.title.trim();
  if (input.allowPlace !== undefined) set.allowPlace = input.allowPlace === true;
  if (!set.allowPlace) for (const p of set.photos) delete p.place;

  const raws: Array<Raw | { failed: { source: string; error: string } }> = [];
  let uploadsStaged: string[] = [];
  for (const source of input.sources) {
    const label = describe(source);
    const s = (source ?? {}) as Record<string, unknown>;
    const fail = (error: string) => raws.push({ failed: { source: label, error } });
    switch (s.kind) {
      case 'file': {
        if (typeof s.path !== 'string' || !s.path.trim()) {
          fail('path is required for a file source.');
          break;
        }
        const abs = insideWorkspace(input.workspaceRoot, s.path.trim());
        if (!abs) {
          fail('the path is outside the workspace.');
          break;
        }
        const raw = await readFileRaw(abs, s.path.trim(), 'file');
        if ('error' in raw) fail(raw.error);
        else raws.push(raw);
        break;
      }
      case 'folder': {
        if (input.hosted) {
          fail('the hosted server can\'t read folders on the user\'s computer. Use { kind: "upload" } for the upload page, or links.');
          break;
        }
        if (typeof s.path !== 'string' || !s.path.trim()) {
          fail('path is required for a folder source.');
          break;
        }
        const abs = insideWorkspace(input.workspaceRoot, s.path.trim());
        const stat = abs ? await fs.stat(abs).catch(() => undefined) : undefined;
        if (!abs || !stat?.isDirectory()) {
          fail(abs ? 'no such folder in the workspace.' : 'the path is outside the workspace.');
          break;
        }
        const files = await listFolder(abs);
        if (!files.length) fail('the folder holds no JPEG, PNG, WebP or HEIC photos.');
        for (const file of files) {
          const rel = path.relative(input.workspaceRoot, file).split(path.sep).join('/');
          const raw = await readFileRaw(file, rel, 'folder');
          if ('error' in raw) raws.push({ failed: { source: rel, error: raw.error } });
          else raws.push(raw);
        }
        break;
      }
      case 'url': {
        if (typeof s.url !== 'string' || !s.url.trim()) {
          fail('url is required for a url source.');
          break;
        }
        const got = await downloadPhoto(s.url.trim(), { fetchImpl: input.fetchImpl, resolveHost: input.resolveHost, allowHosts: input.allowHostsForTesting });
        if ('error' in got) fail(got.error);
        else raws.push({ data: got.data, name: typeof s.name === 'string' && s.name.trim() ? s.name.trim() : got.name, source: { kind: 'url', ref: safeRef(s.url.trim()) } });
        break;
      }
      case 'data': {
        const name = typeof s.name === 'string' && s.name.trim() ? s.name.trim() : 'photo';
        const data = typeof s.data === 'string' ? decodeBase64(s.data) : undefined;
        if (!data) {
          fail('data must be the photo as base64.');
          break;
        }
        if (data.length > MAX_DATA_PHOTO_BYTES) {
          fail(`it is ${(data.length / 1048576).toFixed(1)} MB as base64 data; the limit for data is ${MAX_DATA_PHOTO_BYTES / 1048576} MB. Send larger photos as a file, a folder, a link or through the upload page.`);
          break;
        }
        raws.push({ data, name, source: { kind: 'data', ref: name } });
        break;
      }
      case 'upload': {
        const staging = uploadStagingDir(input.workspaceRoot, slug);
        const files = await fs
          .readdir(staging, { withFileTypes: true })
          .then((es) => es.filter((e) => e.isFile() && !e.name.endsWith('.part')).map((e) => e.name).sort())
          .catch(() => [] as string[]);
        for (const name of files) {
          const abs = path.join(staging, name);
          const raw = await readFileRaw(abs, name, 'upload');
          if ('error' in raw) raws.push({ failed: { source: name, error: raw.error } });
          else raws.push({ ...raw, fileDate: undefined });
        }
        uploadsStaged = files.map((f) => path.join(staging, f));
        if (input.uploadLink) result.uploadLink = input.uploadLink(slug);
        else if (!files.length) fail('there is no upload page here: on your own computer, pass the folder or files instead.');
        break;
      }
      default:
        fail('kind must be file, folder, url, data or upload.');
    }
  }

  const browser = new LazyBrowser(input.browserPath, input.noBrowser);
  const dir = photoSetAbsDir(input.workspaceRoot, input.outputDir, slug);
  try {
    const pending: Array<{ record: Omit<PhotoRecord, 'n' | 'file' | 'thumb' | 'screen'>; stored: Buffer; ext: string; thumb?: Buffer; screen?: Buffer }> = [];
    const seen = new Set<string>();
    const room = () => MAX_SET_PHOTOS - set.photos.length - pending.length;
    for (const raw of raws) {
      if ('failed' in raw) {
        result.failed.push(raw.failed);
        continue;
      }
      if (room() <= 0) {
        result.failed.push({ source: raw.source.ref, error: `the set is full (${MAX_SET_PHOTOS} photos).` });
        continue;
      }
      const stored = await storePhoto(input, set, raw, await browser.get(), seen);
      if ('error' in stored) result.failed.push({ source: raw.source.ref, error: stored.error });
      else if ('skip' in stored) result.skipped.push({ source: raw.source.ref, reason: stored.skip });
      else pending.push(stored);
    }
    // New photos are numbered in capture order, after the photos already in the set.
    pending.sort((a, b) => (a.record.takenAt ?? '9999').localeCompare(b.record.takenAt ?? '9999'));
    await fs.mkdir(path.join(dir, 'originals'), { recursive: true });
    for (const p of pending) {
      const n = set.nextNumber++;
      const file = `originals/${String(n).padStart(3, '0')}${p.ext}`;
      await fs.writeFile(path.join(dir, file), p.stored);
      let thumb: string | undefined;
      if (p.thumb) {
        await fs.mkdir(path.join(dir, 'thumbs'), { recursive: true });
        thumb = `thumbs/${String(n).padStart(3, '0')}.jpg`;
        await fs.writeFile(path.join(dir, thumb), p.thumb);
      }
      let screen: string | undefined;
      if (p.screen) {
        await fs.mkdir(path.join(dir, SCREEN_DIR), { recursive: true });
        screen = screenCopyPath(n);
        await fs.writeFile(path.join(dir, screen), p.screen);
      }
      const record: PhotoRecord = { n, file, ...(thumb ? { thumb } : {}), ...(screen ? { screen } : {}), ...p.record };
      set.photos.push(record);
      result.added.push(record);
    }
    assignDuplicateGroups(set.photos);
    await writePhotoSet(input.workspaceRoot, input.outputDir, set);
    for (const f of uploadsStaged) await fs.rm(f, { force: true });
    result.total = set.photos.length;
    if (result.added.some((p) => p.maybePreview)) {
      result.notes.push('Some photos from links are small enough to be previews, not the originals. Ask the connector for the original file (for example a download or "full size" link) and import it again.');
    }
    if (result.added.length && !(await browser.get())) {
      result.notes.push('No browser was found, so there are no thumbnails, contact sheets, duplicate groups or quality flags, and photos the camera marked as turned are stored unturned. Install Chrome, Edge or Chromium (or set OPEN_DESIGN_BROWSER_PATH) and import again for those.');
    }
    const b = await browser.get();
    if (b && set.photos.length && (result.added.length || !(await sheetsExist(dir)))) {
      result.sheets = await writeContactSheets(b, input.workspaceRoot, input.outputDir, set);
      result.sheetImages = [];
      for (const sheet of result.sheets.slice(0, 2)) result.sheetImages.push({ data: await fs.readFile(path.join(dir, sheet.file)), mime: 'image/jpeg' });
    }
    result.ok = true;
    return result;
  } finally {
    await browser.close();
  }
}

async function sheetsExist(dir: string): Promise<boolean> {
  return fs
    .readdir(path.join(dir, SHEETS_DIR))
    .then((f) => f.length > 0)
    .catch(() => false);
}

function photoLine(p: PhotoRecord): string {
  const when = p.takenAt ? `${p.takenAt.slice(0, 10)} ${p.takenAt.slice(11, 16)}${p.dateSource === 'file' ? ' (file date)' : ''}` : 'no date';
  const shape = p.width > p.height * 1.05 ? 'landscape' : p.height > p.width * 1.05 ? 'portrait' : 'square';
  const extras = [p.dupGroup ? `twin ${p.dupGroup}` : '', ...p.flags, p.maybePreview ? 'maybe a preview' : '', p.place ? `at ${p.place.lat.toFixed(3)},${p.place.lon.toFixed(3)}` : ''].filter(Boolean);
  return `#${p.n} · ${when} · ${p.width}×${p.height} ${shape}${extras.length ? ` · ${extras.join(', ')}` : ''}`;
}

export function formatImportPhotosResult(r: ImportPhotosResult): string {
  if (!r.ok) return `Nothing was imported: ${r.error}`;
  const lines: string[] = [];
  lines.push(`Photo set "${r.set}": ${r.added.length} photo${r.added.length === 1 ? '' : 's'} added, ${r.total} in the set.`);
  if (r.uploadLink) {
    lines.push('', `Upload page for this set (valid for 30 minutes): ${r.uploadLink}`, 'Give the user this link: they open it, drop in their photos or a whole folder, and come back to the chat when it says done. Then call import_feima_design_photos again with { kind: "upload" } to take them in.');
  }
  if (r.added.length) {
    lines.push('', 'Added:');
    const shown = r.added.slice(0, 40);
    for (const p of shown) lines.push(`- ${photoLine(p)}`);
    if (r.added.length > shown.length) lines.push(`- … and ${r.added.length - shown.length} more (get_feima_design_photo_set lists them all).`);
  }
  if (r.skipped.length) {
    lines.push('', `Skipped ${r.skipped.length}:`);
    for (const s of r.skipped.slice(0, 20)) lines.push(`- ${s.source}: ${s.reason}`);
  }
  if (r.failed.length) {
    lines.push('', `Failed ${r.failed.length}:`);
    for (const f of r.failed.slice(0, 30)) lines.push(`- ${f.source}: ${f.error}`);
    if (r.failed.length > 30) lines.push(`- … and ${r.failed.length - 30} more.`);
  }
  if (r.sheets?.length) {
    lines.push('', `Contact sheets: ${r.sheets.length} (${r.sheets.map((s, i) => `${i + 1}: ${s.days}`).join('; ')}). ${r.sheets.length === 1 ? 'It is attached.' : r.sheets.length === 2 ? 'Both are attached.' : `The first 2 are attached; get_feima_design_photo_set with sheets: [3${r.sheets.length > 3 ? ', 4' : ''}] shows ${r.sheets.length > 3 ? 'the next ones' : 'the last one'}.`}`);
  }
  if (r.notes.length) lines.push('', ...r.notes);
  lines.push('', 'Camera and location data was removed from every stored copy. Refer to photos by number (#12) in the album plan.');
  return lines.join('\n');
}

export interface GetPhotoSetInput {
  workspaceRoot: string;
  outputDir: string;
  set?: string;
  /** 1-based contact sheet numbers to return as images (default the first two). */
  sheets?: number[];
  browserPath?: string;
  noBrowser?: boolean;
}

export interface GetPhotoSetResult {
  text: string;
  images: Array<{ data: Buffer; mime: string }>;
}

/** The facts of every photo in a set, and contact sheet images. */
export async function getPhotoSet(input: GetPhotoSetInput): Promise<GetPhotoSetResult> {
  const slug = input.set ? photoSetSlug(input.set) : undefined;
  if (!slug) {
    const { listPhotoSets } = await import('./photoSet');
    const sets = await listPhotoSets(input.workspaceRoot, input.outputDir);
    if (!sets.length) return { text: 'There are no photo sets yet. Import photos with import_feima_design_photos.', images: [] };
    return { text: ['Photo sets:', ...sets.map((s) => `- ${s.id}${s.title ? ` (${s.title})` : ''}: ${s.photos.length} photos`), '', 'Pass set to see one in full.'].join('\n'), images: [] };
  }
  const set = await readPhotoSet(input.workspaceRoot, input.outputDir, slug);
  if (!set) return { text: `There is no photo set "${slug}". Import photos into it with import_feima_design_photos first.`, images: [] };
  const dir = photoSetAbsDir(input.workspaceRoot, input.outputDir, slug);
  let sheets = await fs
    .readdir(path.join(dir, SHEETS_DIR))
    .then((f) => f.filter((n) => n.endsWith('.jpg')).sort())
    .catch(() => [] as string[]);
  if (!sheets.length && set.photos.some((p) => p.thumb) && !input.noBrowser) {
    const found = await findBrowser({ explicitPath: input.browserPath });
    if (found.ok || process.env.OPEN_DESIGN_BROWSER_URL?.trim()) {
      const handle = await openHeadlessBrowser(found.ok ? { executablePath: found.executablePath } : {});
      try {
        sheets = (await writeContactSheets(handle.browser, input.workspaceRoot, input.outputDir, set)).map((s) => path.posix.basename(s.file));
      } finally {
        await handle.close();
      }
    }
  }
  const wanted = (input.sheets?.length ? input.sheets : [1, 2]).filter((n) => Number.isInteger(n) && n >= 1 && n <= sheets.length);
  const images: GetPhotoSetResult['images'] = [];
  for (const n of wanted.slice(0, 4)) images.push({ data: await fs.readFile(path.join(dir, SHEETS_DIR, sheets[n - 1])), mime: 'image/jpeg' });
  const photos = photosByDate(set);
  const days = new Map<string, number>();
  for (const p of photos) days.set(photoDay(p.takenAt), (days.get(photoDay(p.takenAt)) ?? 0) + 1);
  const dupGroups = new Set(photos.filter((p) => p.dupGroup).map((p) => p.dupGroup)).size;
  const flagged = photos.filter((p) => p.flags.length).length;
  const lines = [
    `Photo set "${set.id}"${set.title ? ` (${set.title})` : ''}: ${photos.length} photos in ${photoSetDir(input.outputDir, set.id)}/.`,
    `Days: ${[...days.entries()].map(([d, c]) => `${d} (${c})`).join(', ')}.`,
    `${dupGroups} near-duplicate group${dupGroups === 1 ? '' : 's'}; ${flagged} photo${flagged === 1 ? '' : 's'} flagged (small, blurry, dark or blown out).`,
    sheets.length ? `Contact sheets: ${sheets.length}; attached: ${wanted.slice(0, 4).join(', ') || 'none'}.` : 'No contact sheets (no browser).',
    '',
    'Photos in capture order:',
    ...photos.map((p) => `- ${photoLine(p)}`),
  ];
  return { text: lines.join('\n'), images };
}
