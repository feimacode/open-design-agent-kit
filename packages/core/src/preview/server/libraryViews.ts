// The browser preview's library views (openspec add-library-preview-views):
// the library header, each entry's library fields, the other libraries and
// Recent lists, and a design's history. All read-only through core/library;
// the one file write is the version preview, a throwaway copy under
// .feima/cache/ (never a version, and kept out of git).
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { librarySyncStatus, type SyncStatus } from '../../library/github';
import { cachedLibraryIndex, loadLibraryIndex, type IndexRecord } from '../../library/libraryIndex';
import { findWorkspaceLibrary, LIBRARY_STATE_DIR, libraryRelative, type FoundLibrary } from '../../library/marker';
import { listLibraries, readSeenFile } from '../../library/userStore';
import { designHistory, readDesignVersions, readVersionFile, type HistoryEntry } from '../../library/versions';
import { isDesignId } from '../../library/ulid';

/** $XDG_CONFIG_HOME/open-design, as the MCP server and the CLI use it. */
export function defaultConfigDir(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(env.XDG_CONFIG_HOME?.trim() || path.join(os.homedir(), '.config'), 'open-design');
}

export interface LibraryHeader {
  id: string;
  name: string;
  layout: string;
  storage: 'folder' | 'github';
  repo?: string;
  branch?: string;
  gitMode?: string;
  sync?: SyncStatus;
}

export interface EntryLibraryFields {
  designId?: string;
  /** The library's own product and group (from the index), when the design is placed under one. */
  libraryProduct?: string;
  libraryGroup?: string;
  /** Where a copied design came from. */
  origin?: string;
  versionCount: number;
}

export async function libraryOf(workspaceRoot: string, outputDir: string): Promise<FoundLibrary | undefined> {
  return findWorkspaceLibrary(workspaceRoot, outputDir === '.' ? workspaceRoot : path.join(workspaceRoot, outputDir));
}

export async function libraryHeader(library: FoundLibrary | undefined): Promise<LibraryHeader | null> {
  if (!library) return null;
  const { marker } = library;
  const backend = marker.backend;
  const header: LibraryHeader = { id: marker.id, name: marker.name, layout: marker.layout, storage: backend.kind === 'github' ? 'github' : 'folder' };
  if (backend.kind === 'github') {
    header.repo = backend.repo;
    header.branch = backend.branch;
    header.gitMode = marker.gitMode ?? 'managed';
    header.sync = await librarySyncStatus(library).catch(() => undefined);
  }
  return header;
}

/** Library fields for each registered entry (workspace-relative paths). */
export async function entryLibraryFields(library: FoundLibrary | undefined, workspaceRoot: string, entryPaths: string[], configDir?: string): Promise<Map<string, EntryLibraryFields>> {
  const out = new Map<string, EntryLibraryFields>();
  const index = library ? await loadLibraryIndex(library, { configDir }).catch(() => undefined) : undefined;
  const byPath = new Map((index?.records ?? []).filter((r) => r.kind === 'design').map((r) => [r.path, r]));
  for (const entryPath of entryPaths) {
    const manifest = JSON.parse(await fs.readFile(path.join(workspaceRoot, `${entryPath}.artifact.json`), 'utf8').catch(() => '{}')) as { id?: unknown; metadata?: { origin?: { label?: unknown; path?: unknown } } };
    const designId = typeof manifest.id === 'string' && isDesignId(manifest.id) ? manifest.id : undefined;
    const rel = library ? libraryRelative(library.root, path.join(workspaceRoot, entryPath)) : undefined;
    const record = rel ? byPath.get(rel) : undefined;
    const origin = manifest.metadata?.origin;
    const originLabel = typeof origin?.label === 'string' ? origin.label : typeof origin?.path === 'string' ? origin.path : undefined;
    const versions = library && designId ? await readDesignVersions(library.root, designId).catch(() => undefined) : undefined;
    out.set(entryPath, {
      designId,
      libraryProduct: record?.product,
      libraryGroup: record?.group,
      origin: originLabel,
      versionCount: versions?.versions.length ?? 0,
    });
  }
  return out;
}

export interface LibraryListItem {
  id: string;
  name: string;
  path: string;
  isDefault: boolean;
  found: boolean;
  current: boolean;
  designs?: number;
}

/** The per-user library list, the current one marked. */
export async function listLibrariesForPreview(configDir: string, current: FoundLibrary | undefined): Promise<LibraryListItem[]> {
  const listed = await listLibraries(configDir).catch(() => []);
  const items: LibraryListItem[] = [];
  for (const l of listed) {
    const cached = await cachedLibraryIndex(configDir, l.id).catch(() => undefined);
    items.push({
      id: l.id,
      name: l.name,
      path: l.path,
      isDefault: l.isDefault,
      found: l.found,
      current: !!current && (l.id === current.marker.id || path.resolve(l.path) === path.resolve(current.root)),
      designs: cached ? cached.records.filter((r) => r.kind === 'design').length : undefined,
    });
  }
  if (current && !items.some((i) => i.current)) {
    items.unshift({ id: current.marker.id, name: current.marker.name, path: current.root, isDefault: false, found: true, current: true });
  }
  return items;
}

export interface RecentItem {
  title: string;
  libraryName: string;
  /** Workspace-relative entry, only when the design is in the open preview's workspace (it can be opened). */
  entryPath?: string;
  /** Absolute path, for designs elsewhere (shown read-only with a note). */
  location: string;
  updatedAt?: string;
}

const RECENT_LIMIT = 20;

/**
 * The newest designs across the listed libraries (from their cached indexes;
 * the disk is not scanned) and the folders the kit has seen, newest first.
 */
export async function recentDesigns(configDir: string, workspaceRoot: string, current: FoundLibrary | undefined): Promise<RecentItem[]> {
  const items: RecentItem[] = [];
  const add = (record: IndexRecord, libraryName: string, libraryRoot: string): void => {
    const abs = path.join(libraryRoot, record.path);
    const rel = path.relative(workspaceRoot, abs);
    const inside = !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
    items.push({ title: record.title, libraryName, entryPath: inside ? rel.split(path.sep).join('/') : undefined, location: abs, updatedAt: record.updatedAt });
  };
  const seenRoots = new Set<string>();
  if (current) {
    const index = await loadLibraryIndex(current, { configDir }).catch(() => undefined);
    for (const r of index?.records ?? []) if (r.kind === 'design') add(r, current.marker.name, current.root);
    seenRoots.add(path.resolve(current.root));
  }
  for (const l of await listLibraries(configDir).catch(() => [])) {
    if (seenRoots.has(path.resolve(l.path))) continue;
    seenRoots.add(path.resolve(l.path));
    const index = await cachedLibraryIndex(configDir, l.id).catch(() => undefined);
    for (const r of index?.records ?? []) if (r.kind === 'design') add(r, l.name, index!.libraryRoot || l.path);
  }
  // Seen folders in no library: their designs are known by id only, so list the folder once.
  const seen = await readSeenFile(configDir).catch(() => undefined);
  for (const folder of seen?.folders ?? []) {
    if (!folder.designs.length || seenRoots.has(path.resolve(folder.designsDir ?? folder.path))) continue;
    items.push({ title: `${folder.designs.length} design${folder.designs.length === 1 ? '' : 's'} in ${path.basename(folder.path)}`, libraryName: 'Not in a library', location: folder.path, updatedAt: folder.lastSeenAt });
  }
  return items.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, RECENT_LIMIT);
}

export interface HistoryView {
  designId: string;
  versions: Array<Pick<HistoryEntry, 'id' | 'number' | 'createdAt' | 'step' | 'note' | 'place' | 'check' | 'events' | 'changes'>>;
}

/** A design's versions newest first. Reads only. */
export async function historyFor(library: FoundLibrary | undefined, designId: string): Promise<HistoryView | undefined> {
  if (!library || !isDesignId(designId)) return undefined;
  const history = await designHistory(library.root, designId);
  if (!history.length) return undefined;
  return {
    designId,
    versions: history.map((v) => ({ id: v.id, number: v.number, createdAt: v.createdAt, step: v.step, note: v.note, place: v.place, check: v.check, events: v.events, changes: v.changes })),
  };
}

/**
 * Copies one version's files into `.feima/cache/preview/<design>/<version>/`
 * under their library paths, so the design origin can show it beside the
 * current design with its own images and styles. Returns the workspace-relative
 * entry of that copy. Never writes a version or touches the design.
 */
export async function materializeVersion(library: FoundLibrary, workspaceRoot: string, designId: string, versionId: string): Promise<string | undefined> {
  if (!isDesignId(designId) || !/^[\w-]{1,64}$/.test(versionId)) return undefined;
  const record = await readDesignVersions(library.root, designId);
  const version = record?.versions.find((v) => v.id === versionId);
  if (!record || !version || !version.files[record.entry]) return undefined;
  const base = path.join(library.root, LIBRARY_STATE_DIR, 'cache', 'preview', designId, versionId);
  for (const [rel, sha] of Object.entries(version.files)) {
    const target = path.resolve(base, rel);
    if (!target.startsWith(base + path.sep)) continue;
    if (await fs.stat(target).then(() => true).catch(() => false)) continue;
    const data = await readVersionFile(library.root, sha);
    if (!data) continue;
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data);
  }
  const entry = path.join(base, record.entry);
  if (!(await fs.stat(entry).then(() => true).catch(() => false))) return undefined;
  return path.relative(workspaceRoot, entry).split(path.sep).join('/');
}
