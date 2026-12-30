// The derived library index (openspec add-artifact-library): one list of a
// library's designs and records at `.feima/index.json`, built from the
// manifests and record files. It is a cache, never the only copy of anything:
// it is rebuilt when missing or older than any manifest, and a copy goes to the
// per-user store so Recent and find can list libraries without walking them.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { parsePersistedManifest, type JsonRecord } from '../vendored/artifactManifest';
import { readJson, toPosix, writeJson } from './fsUtil';
import { LIBRARY_MARKER, LIBRARY_STATE_DIR, type FoundLibrary } from './marker';
import { indexCachePath } from './userStore';

export const INDEX_FILE = 'index.json';
export const INDEX_VERSION = 1;

export type IndexRecordKind = 'design' | 'design-system' | 'source' | 'photo-set' | 'portfolio-project';

export interface IndexRecord {
  id: string;
  kind: IndexRecordKind;
  title: string;
  /** Library-relative path: the entry for a design, the record's folder or file otherwise. */
  path: string;
  updatedAt?: string;
  /** design only */
  designKind?: string;
  product?: string;
  group?: string;
  collectionId?: string;
  explorationId?: string;
  designSystemId?: string;
  checkStatus?: 'passed' | 'errors' | 'warnings';
  checkErrors?: number;
  origin?: string;
  /** A brand template: its id (openspec add-brand-template-slots). */
  template?: string;
  /** Filled from a template: its id and entry path, and whether detached. */
  fromTemplate?: { id: string; path: string; version: string; detached?: boolean };
  /** portfolio-project only */
  role?: string;
  privacy?: string;
  tags?: string[];
  designs?: string[];
}

export interface LibraryIndex {
  version: number;
  libraryId: string;
  libraryName: string;
  libraryRoot: string;
  builtAt: string;
  records: IndexRecord[];
  /** Design ids found on more than one manifest. */
  duplicateIds?: Array<{ id: string; paths: string[] }>;
}

const SKIPPED_DIRS = new Set(['node_modules', '.git', LIBRARY_STATE_DIR, '.checks', 'exports', '.preview']);
const SIDECAR = '.artifact.json';

export function indexPath(libraryRoot: string): string {
  return path.join(libraryRoot, LIBRARY_STATE_DIR, INDEX_FILE);
}

export interface FoundManifest {
  /** Path of the manifest relative to the walked root. */
  rel: string;
  abs: string;
  mtimeMs: number;
}
type Found = FoundManifest;

/** Every manifest under `root` (a library or a designs folder), with its modification time; nested libraries are skipped. */
export async function walkManifests(root: string): Promise<Found[]> {
  const out: Found[] = [];
  async function walk(dir: string): Promise<void> {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIPPED_DIRS.has(entry.name) || entry.name.endsWith('.comments')) continue;
        // A nested library is listed on its own, never inside this one.
        try {
          await fs.access(path.join(abs, LIBRARY_MARKER));
          continue;
        } catch {
          // not a library
        }
        await walk(abs);
      } else if (entry.isFile() && entry.name.endsWith(SIDECAR)) {
        try {
          const stat = await fs.stat(abs);
          out.push({ rel: toPosix(path.relative(root, abs)), abs, mtimeMs: stat.mtimeMs });
        } catch {
          // vanished between readdir and stat
        }
      }
    }
  }
  await walk(root);
  return out;
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

/** "bloom-app" → "Bloom app": a folder slug read back as a name. */
function unslug(slug: string): string {
  const words = slug.replace(/[-_]+/g, ' ').trim();
  return words ? words[0].toUpperCase() + words.slice(1) : slug;
}

/**
 * The design's product and group: from its manifest, else from the default
 * placement `<product>/<group>/<design>/<entry>` (openspec add-artifact-library).
 */
function productOf(manifest: JsonRecord, entryRel: string): { product?: string; group?: string } {
  const metadata = (manifest.metadata ?? {}) as JsonRecord;
  const product = metadata.product as JsonRecord | string | undefined;
  const productName = typeof product === 'string' ? product : str(product?.name) ?? str(product?.id);
  const library = (metadata.library ?? {}) as JsonRecord;
  const segments = entryRel.split('/');
  const placed = segments.length === 4 ? { product: unslug(segments[0]), group: unslug(segments[1]) } : {};
  return { product: productName ?? str(library.product) ?? placed.product, group: str(library.group) ?? str(manifest.collectionName) ?? placed.group };
}

async function latestCheck(libraryRoot: string, entryRel: string): Promise<Pick<IndexRecord, 'checkStatus' | 'checkErrors'>> {
  // Check runs live in <designs folder>/.checks/<slug>/<run>/run.json (export/checkHistory).
  const slug = entryRel.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'artifact';
  const dir = path.join(libraryRoot, '.checks', slug);
  let runs: string[];
  try {
    runs = (await fs.readdir(dir)).sort();
  } catch {
    return {};
  }
  const last = runs[runs.length - 1];
  if (!last) return {};
  const run = await readJson<{ errors?: number; warnings?: number }>(path.join(dir, last, 'run.json'));
  if (!run) return {};
  const errors = run.errors ?? 0;
  return { checkStatus: errors > 0 ? 'errors' : (run.warnings ?? 0) > 0 ? 'warnings' : 'passed', checkErrors: errors };
}

function templateFields(metadata: JsonRecord): Pick<IndexRecord, 'template' | 'fromTemplate'> {
  const t = metadata.template as JsonRecord | undefined;
  const f = metadata.fromTemplate as JsonRecord | undefined;
  const out: Pick<IndexRecord, 'template' | 'fromTemplate'> = {};
  if (t && typeof t === 'object' && typeof t.id === 'string') out.template = t.id;
  if (f && typeof f === 'object' && typeof f.templatePath === 'string') {
    // The template path is workspace-relative, as fill_feima_design_template wrote it.
    out.fromTemplate = { id: str(f.templateId) ?? '', path: f.templatePath, version: str(f.version) ?? '', ...(f.detached === true ? { detached: true } : {}) };
  }
  return out;
}

async function designRecords(library: FoundLibrary, manifests: Found[]): Promise<{ records: IndexRecord[]; duplicates: Map<string, string[]> }> {
  const records: IndexRecord[] = [];
  const byId = new Map<string, string[]>();
  for (const m of manifests) {
    const entryRel = m.rel.slice(0, -SIDECAR.length);
    let manifest: JsonRecord | null = null;
    try {
      manifest = parsePersistedManifest(await fs.readFile(m.abs, 'utf8'), entryRel);
    } catch {
      manifest = null;
    }
    if (!manifest) continue;
    const id = str(manifest.id) ?? `path:${entryRel}`;
    byId.set(id, [...(byId.get(id) ?? []), entryRel]);
    const origin = ((manifest.metadata ?? {}) as JsonRecord).origin as JsonRecord | undefined;
    records.push({
      id,
      kind: 'design',
      title: str(manifest.title) ?? entryRel,
      path: entryRel,
      updatedAt: str(manifest.updatedAt),
      designKind: str(manifest.kind),
      ...productOf(manifest, entryRel),
      collectionId: str(manifest.collectionId),
      explorationId: str(manifest.explorationId),
      designSystemId: str(manifest.designSystemId),
      origin: str(origin?.label) ?? str(origin?.path),
      ...templateFields((manifest.metadata ?? {}) as JsonRecord),
      ...(await latestCheck(library.root, entryRel)),
    });
  }
  const duplicates = new Map([...byId].filter(([id, paths]) => paths.length > 1 && !id.startsWith('path:')));
  return { records, duplicates };
}

async function listDirs(dir: string): Promise<string[]> {
  try {
    return (await fs.readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

async function mtimeIso(p: string): Promise<string | undefined> {
  try {
    return (await fs.stat(p)).mtime.toISOString();
  } catch {
    return undefined;
  }
}

async function otherRecords(root: string): Promise<IndexRecord[]> {
  const records: IndexRecord[] = [];
  for (const name of await listDirs(path.join(root, 'design-systems'))) {
    const md = path.join(root, 'design-systems', name, 'DESIGN.md');
    const updatedAt = await mtimeIso(md);
    if (!updatedAt) continue;
    const firstHeading = (await fs.readFile(md, 'utf8').catch(() => '')).match(/^#\s+(.+)$/m)?.[1]?.trim();
    records.push({ id: `user:${name}`, kind: 'design-system', title: firstHeading ?? name, path: `design-systems/${name}`, updatedAt });
  }
  for (const name of await listDirs(path.join(root, 'photos'))) {
    const updatedAt = await mtimeIso(path.join(root, 'photos', name));
    records.push({ id: `photos:${name}`, kind: 'photo-set', title: name, path: `photos/${name}`, updatedAt });
  }
  for (const name of await listDirs(path.join(root, 'sources'))) {
    const updatedAt = await mtimeIso(path.join(root, 'sources', name));
    records.push({ id: `source:${name}`, kind: 'source', title: name, path: `sources/${name}`, updatedAt });
  }
  for (const slug of await listDirs(path.join(root, 'portfolio', 'projects'))) {
    const file = path.join(root, 'portfolio', 'projects', slug, 'project.json');
    const project = await readJson<{ title?: string; role?: string; privacy?: string; tags?: string[]; designs?: string[] }>(file);
    if (!project) continue;
    records.push({
      id: `portfolio:${slug}`,
      kind: 'portfolio-project',
      title: project.title ?? slug,
      path: `portfolio/projects/${slug}/project.json`,
      updatedAt: await mtimeIso(file),
      role: project.role,
      privacy: project.privacy,
      tags: project.tags,
      designs: project.designs,
    });
  }
  return records;
}

/** Builds the index from the library's files and writes it to `.feima/index.json` (and the per-user cache when configDir is given). */
/**
 * The design records of any designs folder, library or not, without writing
 * anything (for a review of a workspace that isn't a library yet).
 */
export async function readDesignRecords(root: string): Promise<IndexRecord[]> {
  const pseudo = { root, marker: { formatVersion: 1, id: '', name: '', layout: 'hidden', backend: { kind: 'folder' }, createdAt: '' } } as FoundLibrary;
  const { records } = await designRecords(pseudo, await walkManifests(root));
  return records.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

export async function buildLibraryIndex(library: FoundLibrary, options: { configDir?: string } = {}): Promise<LibraryIndex> {
  const manifests = await walkManifests(library.root);
  const { records, duplicates } = await designRecords(library, manifests);
  records.push(...(await otherRecords(library.root)));
  records.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  const index: LibraryIndex = {
    version: INDEX_VERSION,
    libraryId: library.marker.id,
    libraryName: library.marker.name,
    libraryRoot: library.root,
    builtAt: new Date().toISOString(),
    records,
    duplicateIds: duplicates.size ? [...duplicates].map(([id, paths]) => ({ id, paths })) : undefined,
  };
  await writeJson(indexPath(library.root), index);
  if (options.configDir) await writeJson(indexCachePath(options.configDir, library.marker.id), index).catch(() => undefined);
  return index;
}

/** The library's index, rebuilt when missing, from another format, or older than any manifest. */
export async function loadLibraryIndex(library: FoundLibrary, options: { configDir?: string; force?: boolean } = {}): Promise<LibraryIndex> {
  if (!options.force) {
    const existing = await readJson<LibraryIndex>(indexPath(library.root));
    if (existing && existing.version === INDEX_VERSION && Array.isArray(existing.records)) {
      const builtAt = Date.parse(existing.builtAt);
      const manifests = await walkManifests(library.root);
      const indexed = new Set(existing.records.filter((r) => r.kind === 'design').map((r) => `${r.path}${SIDECAR}`));
      const stale = manifests.length !== indexed.size || manifests.some((m) => m.mtimeMs > builtAt || !indexed.has(m.rel));
      if (!stale) {
        if (options.configDir) await writeJson(indexCachePath(options.configDir, library.marker.id), { ...existing, libraryRoot: library.root }).catch(() => undefined);
        return { ...existing, libraryRoot: library.root };
      }
    }
  }
  return buildLibraryIndex(library, options);
}

/** The per-user cached copy of a library's index, without touching the library. */
export async function cachedLibraryIndex(configDir: string, libraryId: string): Promise<LibraryIndex | undefined> {
  return readJson<LibraryIndex>(indexCachePath(configDir, libraryId));
}

/** Designs in the index whose manifests share an id: the register reply names them. */
export function duplicateOf(index: LibraryIndex, id: string, entryRel: string): string | undefined {
  return index.records.find((r) => r.kind === 'design' && r.id === id && r.path !== entryRel)?.path;
}
