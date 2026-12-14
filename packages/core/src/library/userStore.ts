// The per-user store (openspec add-artifact-library, add-library-lifecycle):
// the libraries a person uses (one default, optional autoLink), the folders the
// kit has written designs in, and the one-time import offer. It lives in the
// kit's config folder (~/.config/open-design) and is the only place, with the
// known homes and the folders a host reports, the kit looks for libraries: it
// never crawls the disk.
import * as path from 'node:path';
import { isDirectory, readJson, writeJson } from './fsUtil';
import { readMarker, type FoundLibrary } from './marker';

export const LIBRARIES_FILE = 'libraries.json';
export const SEEN_FILE = 'seen.json';
export const INDEX_CACHE_DIR = 'library-index';

export interface LibraryListEntry {
  id: string;
  name: string;
  /** The designs folder holding the marker. */
  path: string;
  /** The workspace root designs are registered from (the parent of `.open-design/` or `Open Design/`). */
  workspaceRoot?: string;
  addedAt: string;
  lastUsedAt?: string;
}

export interface LibrariesFile {
  version: 1;
  default?: string;
  /** "Always add new designs to this library" (add-library-lifecycle). */
  autoLink?: string;
  libraries: LibraryListEntry[];
}

export interface SeenFolder {
  /** The workspace root. */
  path: string;
  designsDir?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  /** Design ids registered here while the folder was in no library. */
  designs: string[];
  /** "Not now" to a library offer: no offer here until this time, unless a trigger recurs. */
  notNowUntil?: string;
  /** Designs a library offer was already made for (at most one offer per design). */
  offeredFor?: string[];
}

export interface SeenFile {
  version: 1;
  folders: SeenFolder[];
  /** When the one-time import offer was made. */
  importOfferedAt?: string;
}

export function librariesFilePath(configDir: string): string {
  return path.join(configDir, LIBRARIES_FILE);
}

export async function readLibrariesFile(configDir: string): Promise<LibrariesFile> {
  const raw = await readJson<Partial<LibrariesFile>>(librariesFilePath(configDir));
  return { version: 1, default: raw?.default, autoLink: raw?.autoLink, libraries: Array.isArray(raw?.libraries) ? raw!.libraries.filter((l) => l && typeof l.id === 'string' && typeof l.path === 'string') : [] };
}

export async function writeLibrariesFile(configDir: string, file: LibrariesFile): Promise<void> {
  await writeJson(librariesFilePath(configDir), file);
}

/** Adds the library to the per-user list (or refreshes its entry); the first library becomes the default. */
export async function rememberLibrary(configDir: string, library: FoundLibrary, options: { workspaceRoot?: string; makeDefault?: boolean } = {}): Promise<LibrariesFile> {
  const file = await readLibrariesFile(configDir);
  const now = new Date().toISOString();
  const existing = file.libraries.find((l) => l.id === library.marker.id) ?? file.libraries.find((l) => path.resolve(l.path) === path.resolve(library.root));
  if (existing) {
    existing.id = library.marker.id;
    existing.name = library.marker.name;
    existing.path = library.root;
    if (options.workspaceRoot) existing.workspaceRoot = options.workspaceRoot;
    existing.lastUsedAt = now;
  } else {
    file.libraries.push({ id: library.marker.id, name: library.marker.name, path: library.root, workspaceRoot: options.workspaceRoot, addedAt: now, lastUsedAt: now });
  }
  if (options.makeDefault || !file.default || !file.libraries.some((l) => l.id === file.default)) file.default = library.marker.id;
  await writeLibrariesFile(configDir, file);
  return file;
}

export async function forgetLibrary(configDir: string, idOrPath: string): Promise<boolean> {
  const file = await readLibrariesFile(configDir);
  const before = file.libraries.length;
  file.libraries = file.libraries.filter((l) => l.id !== idOrPath && path.resolve(l.path) !== path.resolve(idOrPath));
  if (file.libraries.length === before) return false;
  if (file.default && !file.libraries.some((l) => l.id === file.default)) file.default = file.libraries[0]?.id;
  if (file.autoLink && !file.libraries.some((l) => l.id === file.autoLink)) file.autoLink = undefined;
  await writeLibrariesFile(configDir, file);
  return true;
}

export interface ListedLibrary extends LibraryListEntry {
  isDefault: boolean;
  isAutoLink: boolean;
  /** False when the folder or its marker is gone; it is listed, never silently dropped. */
  found: boolean;
}

/** The per-user list, each entry checked on disk. */
export async function listLibraries(configDir: string): Promise<ListedLibrary[]> {
  const file = await readLibrariesFile(configDir);
  return Promise.all(
    file.libraries.map(async (l) => ({
      ...l,
      isDefault: l.id === file.default,
      isAutoLink: l.id === file.autoLink,
      found: (await isDirectory(l.path)) && !!(await readMarker(l.path)),
    })),
  );
}

/** Finds a listed library by id, name (case-insensitive) or path. */
export function matchLibrary<T extends LibraryListEntry>(libraries: T[], ref: string | undefined): T | undefined {
  if (!ref) return undefined;
  const lower = ref.trim().toLowerCase();
  return libraries.find((l) => l.id === ref) ?? libraries.find((l) => l.name.toLowerCase() === lower) ?? libraries.find((l) => path.resolve(l.path) === path.resolve(ref));
}

export async function setAutoLink(configDir: string, libraryId: string | undefined): Promise<void> {
  const file = await readLibrariesFile(configDir);
  file.autoLink = libraryId;
  await writeLibrariesFile(configDir, file);
}

export async function setDefaultLibrary(configDir: string, libraryId: string): Promise<void> {
  const file = await readLibrariesFile(configDir);
  file.default = libraryId;
  await writeLibrariesFile(configDir, file);
}

// ---- seen folders ----

export async function readSeenFile(configDir: string): Promise<SeenFile> {
  const raw = await readJson<Partial<SeenFile>>(path.join(configDir, SEEN_FILE));
  return { version: 1, folders: Array.isArray(raw?.folders) ? raw!.folders.filter((f) => f && typeof f.path === 'string').map((f) => ({ ...f, designs: Array.isArray(f.designs) ? f.designs : [] })) : [], importOfferedAt: raw?.importOfferedAt };
}

export async function writeSeenFile(configDir: string, file: SeenFile): Promise<void> {
  await writeJson(path.join(configDir, SEEN_FILE), file);
}

function folderEntry(file: SeenFile, workspaceRoot: string): SeenFolder | undefined {
  return file.folders.find((f) => path.resolve(f.path) === path.resolve(workspaceRoot));
}

/** Records that a design was registered in this folder; returns the folder's entry. */
export async function recordSeenDesign(configDir: string, input: { workspaceRoot: string; designsDir?: string; designId?: string; inLibrary: boolean }): Promise<SeenFolder> {
  const file = await readSeenFile(configDir);
  const now = new Date().toISOString();
  let entry = folderEntry(file, input.workspaceRoot);
  if (!entry) {
    entry = { path: path.resolve(input.workspaceRoot), designsDir: input.designsDir, firstSeenAt: now, lastSeenAt: now, designs: [] };
    file.folders.push(entry);
  }
  entry.lastSeenAt = now;
  if (input.designsDir) entry.designsDir = input.designsDir;
  if (!input.inLibrary && input.designId && !entry.designs.includes(input.designId)) entry.designs.push(input.designId);
  await writeSeenFile(configDir, file);
  return entry;
}

export async function seenFolder(configDir: string, workspaceRoot: string): Promise<SeenFolder | undefined> {
  return folderEntry(await readSeenFile(configDir), workspaceRoot);
}

export const NOT_NOW_DAYS = 30;

/** "Not now" for this folder: no library offer here for 30 days, unless a trigger recurs. */
export async function recordNotNow(configDir: string, workspaceRoot: string, now: Date = new Date()): Promise<string> {
  const file = await readSeenFile(configDir);
  let entry = folderEntry(file, workspaceRoot);
  if (!entry) {
    entry = { path: path.resolve(workspaceRoot), firstSeenAt: now.toISOString(), lastSeenAt: now.toISOString(), designs: [] };
    file.folders.push(entry);
  }
  entry.notNowUntil = new Date(now.getTime() + NOT_NOW_DAYS * 24 * 3600 * 1000).toISOString();
  await writeSeenFile(configDir, file);
  return entry.notNowUntil;
}

export async function recordOfferMade(configDir: string, workspaceRoot: string, designId: string): Promise<void> {
  const file = await readSeenFile(configDir);
  const entry = folderEntry(file, workspaceRoot);
  if (!entry) return;
  entry.offeredFor = [...new Set([...(entry.offeredFor ?? []), designId])];
  await writeSeenFile(configDir, file);
}

export async function recordImportOffered(configDir: string, at: Date = new Date()): Promise<void> {
  const file = await readSeenFile(configDir);
  file.importOfferedAt = at.toISOString();
  await writeSeenFile(configDir, file);
}

export function indexCachePath(configDir: string, libraryId: string): string {
  return path.join(configDir, INDEX_CACHE_DIR, `${libraryId.replace(/[^A-Za-z0-9_-]/g, '_')}.json`);
}
