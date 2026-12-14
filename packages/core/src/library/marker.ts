// The library marker (openspec add-artifact-library): a designs folder that
// holds feima-library.json is a library. The marker sits in the designs folder,
// not the workspace root, so `.open-design/`, `Open Design/` and the managed
// folder all become libraries where they are and nothing moves.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exists, isWithin, readJson, writeJson } from './fsUtil';
import { writeLibraryGitignore } from './gitignore';
import { newUlid } from './ulid';

export const LIBRARY_MARKER = 'feima-library.json';
export const LIBRARY_STATE_DIR = '.feima';
export const LIBRARY_FORMAT_VERSION = 1;

/** Folders inside a library that hold library records, never a design's entry. */
export const RESERVED_FOLDERS = ['.feima', 'design-systems', 'sources', 'photos', 'portfolio'];

export type LibraryLayout = 'hidden' | 'visible';

export type LibraryBackend =
  | { kind: 'folder' }
  | { kind: 'github'; repo: string; branch: string; path?: string };

/** How the kit treats git in a GitHub library (openspec add-github-library). */
export type GitMode = 'managed' | 'follow';

export interface LibrarySettings {
  /** The design system new designs in this library start with. */
  defaultDesignSystemId?: string;
  /** How many versions of each design to keep besides the first and the named ones (openspec add-library-versions). */
  keepVersions?: number;
  /** follow mode: whether the kit commits design files on the current branch. */
  commitDesigns?: boolean;
}

export interface LibraryMarker {
  formatVersion: number;
  id: string;
  name: string;
  layout: LibraryLayout;
  backend: LibraryBackend;
  gitMode?: GitMode;
  settings?: LibrarySettings;
  createdAt: string;
}

export interface FoundLibrary {
  /** The designs folder holding the marker, absolute. */
  root: string;
  marker: LibraryMarker;
}

export function markerPath(libraryRoot: string): string {
  return path.join(libraryRoot, LIBRARY_MARKER);
}

function normalizeMarker(raw: unknown): LibraryMarker | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const m = raw as Record<string, unknown>;
  if (typeof m.id !== 'string' || !m.id || typeof m.name !== 'string') return undefined;
  const backend = m.backend && typeof m.backend === 'object' && (m.backend as { kind?: unknown }).kind === 'github' ? (m.backend as LibraryBackend) : { kind: 'folder' as const };
  return {
    formatVersion: typeof m.formatVersion === 'number' ? m.formatVersion : LIBRARY_FORMAT_VERSION,
    id: m.id,
    name: m.name,
    layout: m.layout === 'visible' ? 'visible' : 'hidden',
    backend,
    gitMode: m.gitMode === 'managed' || m.gitMode === 'follow' ? m.gitMode : undefined,
    settings: m.settings && typeof m.settings === 'object' ? (m.settings as LibrarySettings) : undefined,
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date(0).toISOString(),
  };
}

export async function readMarker(libraryRoot: string): Promise<LibraryMarker | undefined> {
  return normalizeMarker(await readJson(markerPath(libraryRoot)));
}

export async function writeMarker(libraryRoot: string, marker: LibraryMarker): Promise<void> {
  await writeJson(markerPath(libraryRoot), marker);
}

/** The first library at or above `start`, walking up to the file system root. */
export async function findLibraryAbove(start: string): Promise<FoundLibrary | undefined> {
  let dir = path.resolve(start);
  for (;;) {
    const marker = await readMarker(dir);
    if (marker) return { root: dir, marker };
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/** The designs folders a workspace may use, in the order the kit looks at them. */
export function candidateDesignsDirs(workspaceRoot: string, designsDir?: string): string[] {
  const dirs = [designsDir ? path.resolve(workspaceRoot, designsDir) : undefined, path.join(workspaceRoot, '.open-design'), path.join(workspaceRoot, 'Open Design'), workspaceRoot];
  return [...new Set(dirs.filter((d): d is string => !!d))];
}

/**
 * The workspace's library: a marker in one of its designs folders, else the
 * first marker above the workspace (a workspace inside a library, such as a
 * design folder in the managed folder).
 */
export async function findWorkspaceLibrary(workspaceRoot: string, designsDir?: string): Promise<FoundLibrary | undefined> {
  for (const dir of candidateDesignsDirs(workspaceRoot, designsDir)) {
    const marker = await readMarker(dir);
    if (marker) return { root: dir, marker };
  }
  return findLibraryAbove(workspaceRoot);
}

/** Markers below `root` (not `root` itself), a few levels down, skipping heavy folders. */
export async function markersBelow(root: string, depth = 4): Promise<string[]> {
  const found: string[] = [];
  async function walk(dir: string, left: number): Promise<void> {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === 'node_modules' || entry.name === '.git' || entry.name === LIBRARY_STATE_DIR) continue;
      const child = path.join(dir, entry.name);
      if (await exists(markerPath(child))) found.push(child);
      if (left > 0) await walk(child, left - 1);
    }
  }
  await walk(root, depth);
  return found;
}

export class NestedLibraryError extends Error {
  code = 'LIBRARY_NESTED' as const;
  constructor(
    readonly inner: string,
    readonly outer: string,
  ) {
    super(`A library can't hold another library: ${inner} is inside ${outer}. Move one of them, or remove one marker (${LIBRARY_MARKER}).`);
  }
}

/** Throws NestedLibraryError when a library at `root` would sit inside or around another one. */
export async function assertNotNested(root: string): Promise<void> {
  const parent = path.dirname(path.resolve(root));
  if (parent !== path.resolve(root)) {
    const above = await findLibraryAbove(parent);
    if (above) throw new NestedLibraryError(root, above.root);
  }
  const below = await markersBelow(root);
  if (below.length) throw new NestedLibraryError(below[0], root);
}

/**
 * The library a design file belongs to, refusing a design inside a nested
 * library (a library copied into another by hand).
 */
export async function libraryForPath(absPath: string): Promise<FoundLibrary | undefined> {
  const found = await findLibraryAbove(path.dirname(absPath));
  if (!found) return undefined;
  const parent = path.dirname(found.root);
  if (parent !== found.root) {
    const outer = await findLibraryAbove(parent);
    if (outer) throw new NestedLibraryError(found.root, outer.root);
  }
  return found;
}

export interface CreateLibraryInput {
  root: string;
  name: string;
  layout: LibraryLayout;
  backend?: LibraryBackend;
  gitMode?: GitMode;
  settings?: LibrarySettings;
}

/**
 * Makes `root` a library: writes the marker when there is none (an existing
 * marker is kept and returned), after checking it isn't nested.
 */
export async function ensureLibrary(input: CreateLibraryInput): Promise<{ library: FoundLibrary; created: boolean }> {
  const root = path.resolve(input.root);
  const existing = await readMarker(root);
  if (existing) return { library: { root, marker: existing }, created: false };
  await assertNotNested(root);
  await fs.mkdir(root, { recursive: true });
  const marker: LibraryMarker = {
    formatVersion: LIBRARY_FORMAT_VERSION,
    id: `lib_${newUlid()}`,
    name: input.name,
    layout: input.layout,
    backend: input.backend ?? { kind: 'folder' },
    gitMode: input.gitMode,
    settings: input.settings,
    createdAt: new Date().toISOString(),
  };
  await writeMarker(root, marker);
  // Derived and large files stay out of git from the start, wherever the library ends up.
  await writeLibraryGitignore(root).catch(() => undefined);
  return { library: { root, marker }, created: true };
}

/** The entry's path relative to the library, or undefined when it is outside. */
export function libraryRelative(libraryRoot: string, absPath: string): string | undefined {
  if (!isWithin(libraryRoot, absPath)) return undefined;
  return path.relative(libraryRoot, absPath).split(path.sep).join('/');
}

/** The reserved folder an entry sits in, if any. */
export function reservedFolderOf(libraryRelativePath: string): string | undefined {
  const first = libraryRelativePath.split('/')[0];
  return RESERVED_FOLDERS.includes(first) ? first : undefined;
}

/**
 * The workspace root a library's designs are registered from when nothing
 * recorded it: the parent of a hidden `.open-design/`, else the library itself
 * (the managed folder and stand-alone libraries). A connected folder's
 * `Open Design/` is recorded on the per-user list when it is first used.
 */
export function workspaceRootOfLibrary(libraryRoot: string): string {
  return path.basename(libraryRoot) === '.open-design' ? path.dirname(libraryRoot) : libraryRoot;
}
