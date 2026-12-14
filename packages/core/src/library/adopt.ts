// Adopting designs into a library (openspec add-library-lifecycle): link a
// designs folder in place, or copy a design in with everything it uses, its
// paths rewritten, its origin recorded and a first version saved with step
// "import". The original always stays. A design already in the library (the
// same id, or copied from the same file before) becomes a new version of it.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exists, isWithin, readJson, toPosix, writeJson } from './fsUtil';
import { buildLibraryIndex, walkManifests } from './libraryIndex';
import { candidateDesignsDirs, ensureLibrary, findWorkspaceLibrary, type FoundLibrary, type LibraryLayout } from './marker';
import { git, type VersionPlace } from './place';
import { placementSlug, relativeReferences } from './rules';
import { listLibraries, rememberLibrary, type ListedLibrary } from './userStore';
import { newUlid } from './ulid';
import { readDesignVersions, saveVersion, sha256, type SaveVersionResult } from './versions';

const MANIFEST_SUFFIX = '.artifact.json';
const COMMENTS_SUFFIX = '.comments.json';

/** Writes a ULID into every manifest in the library that has none; returns how many. */
export async function assignMissingIds(library: FoundLibrary): Promise<number> {
  let count = 0;
  for (const m of await walkManifests(library.root)) {
    const manifest = await readJson<Record<string, unknown>>(m.abs);
    if (!manifest || typeof manifest.id === 'string') continue;
    manifest.id = newUlid();
    await writeJson(m.abs, manifest);
    count++;
  }
  return count;
}

export interface LinkResult {
  library: FoundLibrary;
  created: boolean;
  designs: number;
  idsAssigned: number;
}

/**
 * Links a designs folder in place as a library: writes the marker (nothing
 * moves), gives every design an id, saves a first version of each with step
 * "import", lists the library for this user and builds its index.
 */
export async function linkInPlace(input: { designsDir: string; name: string; layout: LibraryLayout; workspaceRoot: string; configDir: string; makeDefault?: boolean; place?: VersionPlace }): Promise<LinkResult> {
  const { library, created } = await ensureLibrary({ root: input.designsDir, name: input.name, layout: input.layout });
  const idsAssigned = await assignMissingIds(library);
  const manifests = await walkManifests(library.root);
  for (const m of manifests) {
    const manifest = await readJson<{ id?: string }>(m.abs);
    if (!manifest?.id || (await readDesignVersions(library.root, manifest.id))) continue;
    await saveVersion({ library, designId: manifest.id, entryAbs: m.abs.slice(0, -MANIFEST_SUFFIX.length), step: 'import', place: input.place });
  }
  await rememberLibrary(input.configDir, library, { workspaceRoot: input.workspaceRoot, makeDefault: input.makeDefault });
  await buildLibraryIndex(library, { configDir: input.configDir });
  return { library, created, designs: manifests.length, idsAssigned };
}

export interface CopyInput {
  /** Absolute path of the design's entry file. */
  sourceEntry: string;
  /** The workspace the design was registered from (its manifest paths are relative to it). */
  sourceWorkspaceRoot: string;
  target: FoundLibrary;
  /** The target library's workspace root (where its manifests' paths start). */
  targetWorkspaceRoot: string;
  product?: string;
  group?: string;
  place?: VersionPlace;
  configDir?: string;
  /** Skip, rather than version, a design whose files are identical to the library's copy (the one-time import). */
  skipIdentical?: boolean;
}

export interface CopyResult {
  status: 'copied' | 'version' | 'skipped';
  designId: string;
  /** Library-relative entry. */
  entry: string;
  /** Workspace-relative entry in the target library's workspace. */
  entryPath: string;
  version?: SaveVersionResult;
  files: string[];
  rewritten: string[];
  reason?: string;
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v ? v : undefined;
}

/** The design already in the library that this one is a copy of: the same id, or a copy from the same file. */
async function existingCopy(target: FoundLibrary, designId: string | undefined, sourceEntry: string): Promise<{ id: string; entryAbs: string } | undefined> {
  for (const m of await walkManifests(target.root)) {
    const manifest = await readJson<{ id?: string; metadata?: { origin?: { path?: string } } }>(m.abs);
    if (!manifest?.id) continue;
    if ((designId && manifest.id === designId) || manifest.metadata?.origin?.path === sourceEntry) return { id: manifest.id, entryAbs: m.abs.slice(0, -MANIFEST_SUFFIX.length) };
  }
  return undefined;
}

async function freeFolder(base: string): Promise<string> {
  if (!(await exists(base))) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}-${i}`;
    if (!(await exists(candidate))) return candidate;
  }
  return `${base}-${newUlid().slice(-6).toLowerCase()}`;
}

async function listFilesRecursive(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFilesRecursive(abs)));
    else if (entry.isFile()) out.push(abs);
  }
  return out;
}

async function sameContents(a: string[], destOf: (src: string) => string): Promise<boolean> {
  for (const src of a) {
    if (src.endsWith(MANIFEST_SUFFIX)) continue;
    const dest = destOf(src);
    const [x, y] = await Promise.all([fs.readFile(src).catch(() => undefined), fs.readFile(dest).catch(() => undefined)]);
    if (!x || !y || sha256(x) !== sha256(y)) return false;
  }
  return true;
}

/**
 * Copies a design into a library: entry, manifest, comments (and their crops),
 * supporting files, sources, relative assets it refers to, and a custom design
 * system. Files from outside the design's folder go to its `assets/` (or
 * `sources/`) and the references to them are rewritten. Records
 * `metadata.origin` and saves a version with step "import".
 */
export async function copyDesignIntoLibrary(input: CopyInput): Promise<CopyResult> {
  const sourceEntry = path.resolve(input.sourceEntry);
  const sourceDir = path.dirname(sourceEntry);
  const manifest = (await readJson<Record<string, unknown>>(`${sourceEntry}${MANIFEST_SUFFIX}`)) ?? undefined;
  if (!manifest) throw new Error(`${sourceEntry} isn't a registered design (no ${path.basename(sourceEntry)}${MANIFEST_SUFFIX}).`);
  if (isWithin(input.target.root, sourceEntry)) throw new Error(`${sourceEntry} is already in ${input.target.marker.name}.`);

  // Which files travel, and where they go relative to the new design folder.
  const plan = new Map<string, string>(); // source abs -> path relative to the design folder
  const add = (src: string, rel: string): void => {
    if (!plan.has(src)) plan.set(src, rel.split(path.sep).join('/'));
  };
  const insideOrAssets = (src: string, folder = 'assets'): string => {
    if (isWithin(sourceDir, src)) return path.relative(sourceDir, src);
    const used = new Set(plan.values());
    const name = path.basename(src);
    let candidate = `${folder}/${name}`;
    for (let i = 2; used.has(candidate); i++) {
      const ext = path.extname(name);
      candidate = `${folder}/${path.basename(name, ext)}-${i}${ext}`;
    }
    return candidate;
  };
  add(sourceEntry, path.basename(sourceEntry));
  add(`${sourceEntry}${MANIFEST_SUFFIX}`, path.basename(sourceEntry) + MANIFEST_SUFFIX);
  if (await exists(`${sourceEntry}${COMMENTS_SUFFIX}`)) add(`${sourceEntry}${COMMENTS_SUFFIX}`, path.basename(sourceEntry) + COMMENTS_SUFFIX);
  const crops = `${sourceEntry}.comments`;
  for (const crop of await listFilesRecursive(crops)) add(crop, path.relative(sourceDir, crop));
  const supporting = Array.isArray(manifest.supportingFiles) ? (manifest.supportingFiles as unknown[]).filter((f): f is string => typeof f === 'string') : [];
  for (const rel of supporting) {
    const src = path.resolve(sourceDir, rel);
    if (await exists(src)) add(src, insideOrAssets(src));
  }
  const textFiles = [...plan.keys()].filter((f) => /\.(html?|css|svg)$/i.test(f));
  const refRewrites = new Map<string, Map<string, string>>(); // text file -> (old ref -> source abs)
  for (const file of textFiles) {
    const text = await fs.readFile(file, 'utf8').catch(() => '');
    for (const ref of relativeReferences(text)) {
      if (ref.startsWith('/')) continue;
      let decoded = ref;
      try {
        decoded = decodeURIComponent(ref);
      } catch {
        // keep as written
      }
      const src = path.resolve(path.dirname(file), decoded);
      if (!(await exists(src)) || (await fs.stat(src)).isDirectory()) continue;
      add(src, insideOrAssets(src));
      if (!isWithin(sourceDir, src)) refRewrites.set(file, (refRewrites.get(file) ?? new Map()).set(ref, src));
    }
  }
  const sources = Array.isArray(manifest.sources) ? (manifest.sources as Array<{ path?: unknown; sha256?: unknown }>) : [];
  for (const source of sources) {
    if (typeof source.path !== 'string') continue;
    const src = path.resolve(input.sourceWorkspaceRoot, source.path);
    if (await exists(src)) add(src, isWithin(sourceDir, src) ? path.relative(sourceDir, src) : insideOrAssets(src, 'sources'));
  }

  // Where the design goes in the library, and whether it is already there.
  const existing = await existingCopy(input.target, str(manifest.id), sourceEntry);
  let destDir: string;
  if (existing) {
    destDir = path.dirname(existing.entryAbs);
  } else {
    const parts = [input.target.root];
    if (input.product) {
      parts.push(placementSlug(input.product));
      if (input.group) parts.push(placementSlug(input.group));
    }
    parts.push(placementSlug(path.basename(sourceDir) === path.basename(input.sourceWorkspaceRoot) ? path.basename(sourceEntry, path.extname(sourceEntry)) : path.basename(sourceDir)));
    destDir = await freeFolder(path.join(...parts));
  }
  const destOf = (src: string): string => path.join(destDir, plan.get(src)!);
  const designId = existing?.id ?? str(manifest.id) ?? newUlid();
  const destEntry = existing ? existing.entryAbs : destOf(sourceEntry);
  const entry = toPosix(path.relative(input.target.root, destEntry));
  const entryPath = toPosix(path.relative(input.targetWorkspaceRoot, destEntry));

  if (existing && input.skipIdentical && (await sameContents([...plan.keys()], (src) => (src === sourceEntry ? existing.entryAbs : destOf(src))))) {
    return { status: 'skipped', designId, entry, entryPath, files: [], rewritten: [], reason: 'already in the library with the same files' };
  }

  const written: string[] = [];
  const rewritten: string[] = [];
  for (const [src] of plan) {
    const dest = src === sourceEntry ? destEntry : destOf(src);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    if (src.endsWith(MANIFEST_SUFFIX)) continue; // written below
    const rewrites = refRewrites.get(src);
    if (rewrites) {
      let text = await fs.readFile(src, 'utf8');
      for (const [ref, target] of rewrites) {
        const next = path.relative(path.dirname(dest), destOf(target)).split(path.sep).join('/');
        text = text.split(ref).join(next);
      }
      await fs.writeFile(dest, text, 'utf8');
      rewritten.push(toPosix(path.relative(input.target.root, dest)));
    } else {
      await fs.copyFile(src, dest);
    }
    written.push(toPosix(path.relative(input.target.root, dest)));
  }

  // A custom design system travels into the library's design-systems/.
  const ds = str(manifest.designSystemId);
  if (ds?.startsWith('user:')) {
    const name = ds.slice('user:'.length);
    for (const dir of candidateDesignsDirs(input.sourceWorkspaceRoot)) {
      const from = path.join(dir, 'design-systems', name);
      const to = path.join(input.target.root, 'design-systems', name);
      if ((await exists(path.join(from, 'DESIGN.md'))) && !(await exists(to))) {
        await fs.cp(from, to, { recursive: true });
        written.push(toPosix(path.relative(input.target.root, to)) + '/');
        break;
      }
    }
  }

  // The manifest: new paths, id, product and group, and where it came from.
  const repoTop = await git(sourceDir, ['rev-parse', '--show-toplevel']);
  const [repoRemote, commit] = repoTop ? await Promise.all([git(sourceDir, ['remote', 'get-url', 'origin']), git(sourceDir, ['rev-parse', 'HEAD'])]) : [undefined, undefined];
  const metadata = { ...((manifest.metadata as Record<string, unknown>) ?? {}) };
  metadata.origin = {
    path: sourceEntry,
    label: `Copied from ${sourceDir}`,
    repo: repoRemote ? repoRemote.replace(/\/\/[^@/]+@/, '//') : repoTop ? path.basename(repoTop) : undefined,
    commit: commit || undefined,
    copiedAt: new Date().toISOString(),
    fromLibrary: (await findWorkspaceLibrary(input.sourceWorkspaceRoot))?.marker.name,
  };
  if (input.product || input.group) metadata.library = { ...((metadata.library as Record<string, unknown>) ?? {}), product: input.product, group: input.group };
  const nextManifest: Record<string, unknown> = {
    ...manifest,
    id: designId,
    entry: entryPath,
    supportingFiles: supporting.length ? supporting.map((rel) => path.relative(path.dirname(destEntry), destOf(path.resolve(sourceDir, rel))).split(path.sep).join('/')) : undefined,
    sources: sources.length
      ? sources.map((s) => {
          const src = typeof s.path === 'string' ? path.resolve(input.sourceWorkspaceRoot, s.path) : undefined;
          return src && plan.has(src) ? { ...s, path: toPosix(path.relative(input.targetWorkspaceRoot, destOf(src))) } : s;
        })
      : undefined,
    metadata,
    updatedAt: new Date().toISOString(),
  };
  await writeJson(`${destEntry}${MANIFEST_SUFFIX}`, nextManifest);
  written.push(entry + MANIFEST_SUFFIX);

  const version = await saveVersion({ library: input.target, designId, entryAbs: destEntry, step: 'import', place: input.place, detail: sourceEntry });
  if (input.configDir) await buildLibraryIndex(input.target, { configDir: input.configDir }).catch(() => undefined);
  return { status: existing ? 'version' : 'copied', designId, entry, entryPath, version, files: written, rewritten };
}

// ---- orphans and the one-time import ----

export interface OrphanDesign {
  entryAbs: string;
  title: string;
  updatedAt?: string;
  id?: string;
}

export interface OrphanFolder {
  /** The workspace root the designs were made in. */
  folder: string;
  designs: OrphanDesign[];
  newest?: string;
}

/**
 * Designs in no library, from the folders the kit has written designs in and
 * the known homes, grouped by folder and newest first. Only those folders are
 * read: the kit never crawls the disk.
 */
export async function listOrphans(input: { folders: string[]; knownHomes?: string[]; exclude?: string[] }): Promise<OrphanFolder[]> {
  const roots = [...new Set([...input.folders, ...(input.knownHomes ?? [])].map((f) => path.resolve(f)))];
  const excluded = (input.exclude ?? []).map((e) => path.resolve(e));
  const groups: OrphanFolder[] = [];
  const seenEntries = new Set<string>();
  for (const folder of roots) {
    if (!(await exists(folder))) continue;
    if (await findWorkspaceLibrary(folder)) continue;
    const designs: OrphanDesign[] = [];
    for (const dir of candidateDesignsDirs(folder)) {
      if (!(await exists(dir))) continue;
      // The folder itself is only read a level or two down by walkManifests' own rules; skip ones that are another seen folder.
      for (const m of await walkManifests(dir)) {
        const entryAbs = m.abs.slice(0, -MANIFEST_SUFFIX.length);
        if (seenEntries.has(entryAbs) || excluded.some((e) => isWithin(e, entryAbs))) continue;
        if (roots.some((r) => r !== folder && isWithin(r, entryAbs) && r.length > folder.length)) continue;
        seenEntries.add(entryAbs);
        const manifest = await readJson<{ title?: string; updatedAt?: string; id?: string }>(m.abs);
        if (!manifest) continue;
        designs.push({ entryAbs, title: manifest.title ?? path.basename(entryAbs), updatedAt: manifest.updatedAt, id: manifest.id });
      }
    }
    if (!designs.length) continue;
    designs.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
    groups.push({ folder, designs, newest: designs[0].updatedAt });
  }
  return groups.sort((a, b) => (b.newest ?? '').localeCompare(a.newest ?? ''));
}

export interface GatherResult {
  copied: CopyResult[];
  versions: CopyResult[];
  skipped: Array<{ entryAbs: string; reason: string }>;
  failed: Array<{ entryAbs: string; error: string }>;
}

/** Copies every orphan into the library; originals stay, identical copies are skipped, nothing is kept in sync. */
export async function gatherOrphans(input: { orphans: OrphanFolder[]; target: FoundLibrary; targetWorkspaceRoot: string; place?: VersionPlace; configDir?: string }): Promise<GatherResult> {
  const result: GatherResult = { copied: [], versions: [], skipped: [], failed: [] };
  for (const group of input.orphans) {
    for (const design of group.designs) {
      try {
        const copy = await copyDesignIntoLibrary({ sourceEntry: design.entryAbs, sourceWorkspaceRoot: group.folder, target: input.target, targetWorkspaceRoot: input.targetWorkspaceRoot, place: input.place, skipIdentical: true });
        if (copy.status === 'skipped') result.skipped.push({ entryAbs: design.entryAbs, reason: copy.reason ?? 'duplicate' });
        else if (copy.status === 'version') result.versions.push(copy);
        else result.copied.push(copy);
      } catch (err) {
        result.failed.push({ entryAbs: design.entryAbs, error: err instanceof Error ? err.message : String(err) });
      }
    }
  }
  if (input.configDir) await buildLibraryIndex(input.target, { configDir: input.configDir }).catch(() => undefined);
  return result;
}

/** A listed library's workspace root, for writing manifest paths. */
export function libraryWorkspaceRoot(entry: Pick<ListedLibrary, 'path' | 'workspaceRoot'>): string {
  if (entry.workspaceRoot) return entry.workspaceRoot;
  return path.basename(entry.path) === '.open-design' ? path.dirname(entry.path) : entry.path;
}

export { listLibraries, rememberLibrary };
