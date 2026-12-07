// Photo sets (openspec add-photo-intake): the photos one album draws from,
// kept under <outputDir>/photos/<set>/ with one set.json. Photo numbers are
// stable once given, because album plans refer to photos by number.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

export const PHOTOS_DIR = 'photos';
export const PHOTO_SET_FILE = 'set.json';
export const MAX_SET_PHOTOS = 500;
export const MAX_PHOTO_BYTES = 40 * 1024 * 1024;
/** Long side under this is flagged `small`: at 300 dpi it prints under about 127 mm. */
export const SMALL_PHOTO_PX = 1500;

export type PhotoSourceKind = 'file' | 'folder' | 'url' | 'data' | 'upload';
export type PhotoFlag = 'small' | 'blurry' | 'dark' | 'blown';
export const PHOTO_FLAGS: readonly PhotoFlag[] = ['small', 'blurry', 'dark', 'blown'];

export interface PhotoRecord {
  /** The photo's number in the set, from 1; never reused. */
  n: number;
  /** Set-relative path of the stored original (metadata stripped, pixels upright). */
  file: string;
  /** Set-relative path of a 256 px thumbnail, when a browser made one. */
  thumb?: string;
  /** Set-relative path of a WebP screen copy (1,600 px long side) that previews show; prints use `file`. */
  screen?: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  /** SHA-256 of the stored bytes, to skip exact repeats. */
  sha256: string;
  /** The file name it came with, for the person's reference. */
  name: string;
  /** Local capture time "YYYY-MM-DDTHH:MM:SS" from EXIF, else the file's date when it had one. */
  takenAt?: string;
  dateSource: 'exif' | 'file' | 'none';
  camera?: string;
  /** Only kept when the set allows grouping by place; never written into a design or export. */
  place?: { lat: number; lon: number };
  source: { kind: PhotoSourceKind; ref: string };
  /** 64-bit difference hash, hex, when a browser read the pixels. */
  hash?: string;
  /** Near-duplicate group: photos sharing a number look almost the same. */
  dupGroup?: number;
  /** Laplacian variance of a small grey copy: lower is softer. */
  sharpness?: number;
  /** Mean brightness 0–1. */
  brightness?: number;
  flags: PhotoFlag[];
  /** True when the source was a link and the photo is small enough to be a preview, not the original. */
  maybePreview?: boolean;
  addedAt: string;
}

export interface PhotoSet {
  version: 1;
  id: string;
  title?: string;
  /** Group by place: keeps GPS positions in this file (never in outputs). */
  allowPlace: boolean;
  nextNumber: number;
  photos: PhotoRecord[];
  createdAt: string;
  updatedAt: string;
}

export function photoSetSlug(input: string): string | undefined {
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return slug || undefined;
}

/** Workspace-relative folder of a set. */
export function photoSetDir(outputDir: string, set: string): string {
  return path.posix.join(outputDir.split(path.sep).join('/'), PHOTOS_DIR, set);
}

export function photoSetAbsDir(workspaceRoot: string, outputDir: string, set: string): string {
  return path.join(workspaceRoot, photoSetDir(outputDir, set));
}

/** Where the hosted upload page drops files for a set before the next import takes them in. */
export const UPLOAD_STAGING_DIR = '.photo-uploads';
export function uploadStagingDir(workspaceRoot: string, set: string): string {
  return path.join(workspaceRoot, UPLOAD_STAGING_DIR, set);
}

export async function readPhotoSet(workspaceRoot: string, outputDir: string, set: string): Promise<PhotoSet | undefined> {
  try {
    const raw = JSON.parse(await fs.readFile(path.join(photoSetAbsDir(workspaceRoot, outputDir, set), PHOTO_SET_FILE), 'utf8')) as PhotoSet;
    if (raw && raw.version === 1 && Array.isArray(raw.photos)) return raw;
  } catch {
    // Missing or unreadable: no set.
  }
  return undefined;
}

export async function writePhotoSet(workspaceRoot: string, outputDir: string, set: PhotoSet): Promise<void> {
  const dir = photoSetAbsDir(workspaceRoot, outputDir, set.id);
  await fs.mkdir(dir, { recursive: true });
  set.updatedAt = new Date().toISOString();
  const tmp = path.join(dir, `${PHOTO_SET_FILE}.tmp`);
  await fs.writeFile(tmp, `${JSON.stringify(set, null, 2)}\n`);
  await fs.rename(tmp, path.join(dir, PHOTO_SET_FILE));
}

export function newPhotoSet(id: string, title?: string, allowPlace = false): PhotoSet {
  const now = new Date().toISOString();
  return { version: 1, id, title, allowPlace, nextNumber: 1, photos: [], createdAt: now, updatedAt: now };
}

/** Photos in capture order (undated last, by number). */
export function photosByDate(set: PhotoSet): PhotoRecord[] {
  return [...set.photos].sort((a, b) => {
    if (a.takenAt && b.takenAt) return a.takenAt < b.takenAt ? -1 : a.takenAt > b.takenAt ? 1 : a.n - b.n;
    if (a.takenAt) return -1;
    if (b.takenAt) return 1;
    return a.n - b.n;
  });
}

export function getPhoto(set: PhotoSet, n: number): PhotoRecord | undefined {
  return set.photos.find((p) => p.n === n);
}

/** Set-relative path → workspace-relative path. */
export function photoPath(outputDir: string, set: string, rel: string): string {
  return path.posix.join(photoSetDir(outputDir, set), rel);
}

/** Lists the sets in a workspace. */
export async function listPhotoSets(workspaceRoot: string, outputDir: string): Promise<PhotoSet[]> {
  const dir = path.join(workspaceRoot, outputDir, PHOTOS_DIR);
  let names: string[] = [];
  try {
    names = (await fs.readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
  const sets: PhotoSet[] = [];
  for (const name of names.sort()) {
    const set = await readPhotoSet(workspaceRoot, outputDir, name);
    if (set) sets.push(set);
  }
  return sets;
}

/**
 * Groups near-duplicates by difference hash: photos whose hashes differ in at
 * most `maxBits` of 64 share a group. Groups are numbered from 1 in photo
 * order; photos with no near twin get none.
 */
export function assignDuplicateGroups(photos: PhotoRecord[], maxBits = 6): void {
  const hashed = photos.filter((p) => p.hash).sort((a, b) => a.n - b.n);
  const parent = new Map<number, number>();
  const find = (n: number): number => {
    let r = n;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(n, r);
    return r;
  };
  for (const p of hashed) parent.set(p.n, p.n);
  for (let i = 0; i < hashed.length; i++) {
    for (let j = i + 1; j < hashed.length; j++) {
      if (hammingHex(hashed[i].hash!, hashed[j].hash!) <= maxBits) {
        const a = find(hashed[i].n);
        const b = find(hashed[j].n);
        if (a !== b) parent.set(Math.max(a, b), Math.min(a, b));
      }
    }
  }
  const members = new Map<number, number[]>();
  for (const p of hashed) {
    const root = find(p.n);
    members.set(root, [...(members.get(root) ?? []), p.n]);
  }
  for (const p of photos) delete p.dupGroup;
  let group = 0;
  const byRoot = new Map<number, number>();
  for (const p of hashed) {
    const root = find(p.n);
    if ((members.get(root)?.length ?? 0) < 2) continue;
    if (!byRoot.has(root)) byRoot.set(root, ++group);
    p.dupGroup = byRoot.get(root);
  }
}

export function hammingHex(a: string, b: string): number {
  if (a.length !== b.length) return 64;
  let bits = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      bits += x & 1;
      x >>= 1;
    }
  }
  return bits;
}

/** Quality flags from the measured values and size. */
export function photoFlags(p: Pick<PhotoRecord, 'width' | 'height' | 'sharpness' | 'brightness'> & { clipLow?: number; clipHigh?: number }): PhotoFlag[] {
  const flags: PhotoFlag[] = [];
  if (Math.max(p.width, p.height) < SMALL_PHOTO_PX) flags.push('small');
  if (p.sharpness !== undefined && p.sharpness < BLUR_THRESHOLD) flags.push('blurry');
  if (p.brightness !== undefined && (p.brightness < 0.16 || (p.clipLow ?? 0) > 0.35)) flags.push('dark');
  if ((p.clipHigh ?? 0) > 0.25 || (p.brightness !== undefined && p.brightness > 0.9)) flags.push('blown');
  return flags;
}

/** Laplacian variance (0–255 grey, 256 px long side) under which a photo reads as soft. */
export const BLUR_THRESHOLD = 40;

/** "3 Apr 2026" for a takenAt, or "no date". */
export function photoDay(takenAt: string | undefined): string {
  if (!takenAt) return 'no date';
  const [y, m, d] = takenAt.slice(0, 10).split('-').map(Number);
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] ?? '?';
  return `${d} ${month} ${y}`;
}
