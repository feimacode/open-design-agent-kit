// Design versions (openspec add-library-versions). A library keeps every
// version of each design under `.feima/versions/`: file contents stored once by
// SHA-256 in `objects/`, and one record file per design listing its versions,
// oldest first. Registering, checking and exporting save a version when any of
// the design's files changed; a step that changes nothing is added to the
// latest version's record instead.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exists, isWithin, readJson, toPosix, writeJson } from './fsUtil';
import { LIBRARY_STATE_DIR, type FoundLibrary } from './marker';
import type { VersionPlace } from './place';
import { newUlid } from './ulid';

export const VERSIONS_DIR = 'versions';
export const DEFAULT_KEEP_VERSIONS = 50;

export type VersionStep = 'register' | 'check' | 'export' | 'restore' | 'import' | 'publish';

export interface VersionEvent {
  step: VersionStep;
  at: string;
  detail?: string;
}

export interface VersionCheck {
  errors: number;
  warnings: number;
}

export interface VersionRecord {
  id: string;
  designId: string;
  /** The version this one was made from. */
  parent?: string;
  createdAt: string;
  step: VersionStep;
  note?: string;
  place?: VersionPlace;
  /** Library-relative path → SHA-256 of the stored content. */
  files: Record<string, string>;
  check?: VersionCheck;
  /** Later steps that changed nothing (an export, a passing re-check). */
  events?: VersionEvent[];
  /** GitHub libraries: the commit that holds this version (openspec add-github-library). */
  commit?: string;
}

export interface DesignVersions {
  designId: string;
  /** Library-relative entry path when last saved. */
  entry: string;
  versions: VersionRecord[];
}

export interface VersionChanges {
  added: string[];
  changed: string[];
  removed: string[];
}

function versionsRoot(libraryRoot: string): string {
  return path.join(libraryRoot, LIBRARY_STATE_DIR, VERSIONS_DIR);
}

function recordFile(libraryRoot: string, designId: string): string {
  return path.join(versionsRoot(libraryRoot), 'designs', `${designId.replace(/[^A-Za-z0-9_-]/g, '_')}.json`);
}

function objectFile(libraryRoot: string, sha: string): string {
  return path.join(versionsRoot(libraryRoot), 'objects', sha.slice(0, 2), sha);
}

export function sha256(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

const MANIFEST_SUFFIX = '.artifact.json';
const COMMENTS_SUFFIX = '.comments.json';

/** A manifest's bytes without its timestamps (register rewrites both), so registering again with nothing changed is no change. */
function normalizedManifest(raw: Buffer): Buffer {
  try {
    const parsed = JSON.parse(raw.toString('utf8'));
    delete parsed.updatedAt;
    delete parsed.createdAt;
    return Buffer.from(JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  } catch {
    return raw;
  }
}

/** The files that make up a design: entry, manifest, comments and supporting files, as library-relative paths. */
export async function designFiles(libraryRoot: string, entryAbs: string): Promise<string[]> {
  const files = [entryAbs, `${entryAbs}${MANIFEST_SUFFIX}`, `${entryAbs}${COMMENTS_SUFFIX}`];
  const manifest = await readJson<{ supportingFiles?: unknown }>(`${entryAbs}${MANIFEST_SUFFIX}`);
  if (Array.isArray(manifest?.supportingFiles)) {
    for (const rel of manifest!.supportingFiles) if (typeof rel === 'string') files.push(path.resolve(path.dirname(entryAbs), rel));
  }
  const out: string[] = [];
  for (const file of files) {
    if (!isWithin(libraryRoot, file)) continue;
    try {
      if ((await fs.stat(file)).isFile()) out.push(toPosix(path.relative(libraryRoot, file)));
    } catch {
      // a supporting file or comments file that doesn't exist (yet)
    }
  }
  return [...new Set(out)];
}

async function snapshot(libraryRoot: string, rels: string[]): Promise<Map<string, Buffer>> {
  const map = new Map<string, Buffer>();
  for (const rel of rels) {
    let data: Buffer = await fs.readFile(path.join(libraryRoot, rel));
    if (rel.endsWith(MANIFEST_SUFFIX)) data = normalizedManifest(data);
    map.set(rel, data);
  }
  return map;
}

export async function readDesignVersions(libraryRoot: string, designId: string): Promise<DesignVersions | undefined> {
  const file = await readJson<DesignVersions>(recordFile(libraryRoot, designId));
  return file && Array.isArray(file.versions) ? file : undefined;
}

async function writeDesignVersions(libraryRoot: string, record: DesignVersions): Promise<void> {
  await writeJson(recordFile(libraryRoot, record.designId), record);
}

export function diffFiles(before: Record<string, string> | undefined, after: Record<string, string>): VersionChanges {
  const prev = before ?? {};
  const added = Object.keys(after).filter((f) => !(f in prev));
  const changed = Object.keys(after).filter((f) => f in prev && prev[f] !== after[f]);
  const removed = Object.keys(prev).filter((f) => !(f in after));
  return { added, changed, removed };
}

export interface SaveVersionInput {
  library: FoundLibrary;
  designId: string;
  entryAbs: string;
  step: VersionStep;
  note?: string;
  place?: VersionPlace;
  check?: VersionCheck;
  /** Detail for an event when nothing changed, e.g. "pdf". */
  detail?: string;
  /** Save a version even when nothing changed (a named version). */
  force?: boolean;
}

export interface SaveVersionResult {
  saved: boolean;
  version: VersionRecord;
  changes: VersionChanges;
  /** Files whose content was new to the store. */
  newObjects: number;
}

/** Saves a version when anything changed since the latest one; otherwise records the step on the latest. */
export async function saveVersion(input: SaveVersionInput): Promise<SaveVersionResult> {
  const root = input.library.root;
  const rels = await designFiles(root, input.entryAbs);
  const contents = await snapshot(root, rels);
  const files: Record<string, string> = {};
  for (const [rel, data] of contents) files[rel] = sha256(data);
  const entry = toPosix(path.relative(root, input.entryAbs));
  const record = (await readDesignVersions(root, input.designId)) ?? { designId: input.designId, entry, versions: [] };
  record.entry = entry;
  const latest = record.versions[record.versions.length - 1];
  const changes = diffFiles(latest?.files, files);
  const changed = !latest || changes.added.length + changes.changed.length + changes.removed.length > 0;
  const now = new Date().toISOString();
  if (!changed && !input.force && !input.note) {
    latest.events = [...(latest.events ?? []), { step: input.step, at: now, detail: input.detail }].slice(-50);
    if (input.check) latest.check = input.check;
    await writeDesignVersions(root, record);
    return { saved: false, version: latest, changes, newObjects: 0 };
  }
  let newObjects = 0;
  for (const [rel, data] of contents) {
    const target = objectFile(root, files[rel]);
    if (await exists(target)) continue;
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data);
    newObjects++;
  }
  const version: VersionRecord = {
    id: newUlid(),
    designId: input.designId,
    parent: latest?.id,
    createdAt: now,
    step: input.step,
    note: input.note,
    place: input.place,
    files,
    check: input.check,
  };
  record.versions.push(version);
  await writeDesignVersions(root, record);
  return { saved: true, version, changes, newObjects };
}

export interface HistoryEntry extends VersionRecord {
  number: number;
  changes: VersionChanges;
}

/** A design's versions newest first, each with what changed from its parent. */
export async function designHistory(libraryRoot: string, designId: string): Promise<HistoryEntry[]> {
  const record = await readDesignVersions(libraryRoot, designId);
  if (!record) return [];
  const byId = new Map(record.versions.map((v) => [v.id, v]));
  return record.versions
    .map((v, i) => ({ ...v, number: i + 1, changes: diffFiles(v.parent ? byId.get(v.parent)?.files : undefined, v.files) }))
    .reverse();
}

/** Reads a version's file from another place when its stored copy isn't on this computer (a GitHub library's commit). */
export type VersionFileFallback = (version: VersionRecord, libraryRelative: string) => Promise<Buffer | undefined>;

export async function readVersionFile(libraryRoot: string, sha: string): Promise<Buffer | undefined> {
  try {
    return await fs.readFile(objectFile(libraryRoot, sha));
  } catch {
    return undefined;
  }
}

async function versionFile(libraryRoot: string, version: VersionRecord, rel: string, fallback?: VersionFileFallback): Promise<Buffer | undefined> {
  const sha = version.files[rel];
  const stored = await readVersionFile(libraryRoot, sha);
  if (stored) return stored;
  const other = fallback ? await fallback(version, rel) : undefined;
  if (!other) return undefined;
  // A manifest in git has its timestamps; the store keeps it without.
  const data = rel.endsWith(MANIFEST_SUFFIX) ? normalizedManifest(other) : other;
  return sha256(data) === sha ? data : rel.endsWith(MANIFEST_SUFFIX) ? data : undefined;
}

/** Records the commit that holds a version (GitHub libraries). */
export async function setVersionCommit(libraryRoot: string, designId: string, versionId: string, commit: string): Promise<void> {
  const record = await readDesignVersions(libraryRoot, designId);
  const version = record?.versions.find((v) => v.id === versionId);
  if (!record || !version) return;
  version.commit = commit;
  await writeDesignVersions(libraryRoot, record);
}

export interface RestoreResult {
  restored: VersionRecord;
  saved: SaveVersionResult;
  written: string[];
  removed: string[];
}

/**
 * Writes a version back as the current design and saves that as a new version
 * with step "restore". The comments file is never rolled back, so comments
 * added after the restored version are kept.
 */
export async function restoreVersion(input: { library: FoundLibrary; designId: string; versionId: string; place?: VersionPlace; note?: string; fallback?: VersionFileFallback }): Promise<RestoreResult> {
  const root = input.library.root;
  const record = await readDesignVersions(root, input.designId);
  if (!record) throw new Error(`No versions saved for design ${input.designId}.`);
  const target = record.versions.find((v) => v.id === input.versionId || String(record.versions.indexOf(v) + 1) === input.versionId);
  if (!target) throw new Error(`No version ${input.versionId} of design ${input.designId}. get_feima_design_history lists them.`);
  const latest = record.versions[record.versions.length - 1];
  const written: string[] = [];
  const removed: string[] = [];
  const contents = new Map<string, Buffer>();
  for (const rel of Object.keys(target.files)) {
    if (rel.endsWith(COMMENTS_SUFFIX)) continue;
    const data = await versionFile(root, target, rel, input.fallback);
    if (!data) throw new Error(`The stored copy of ${rel} for that version isn't on this computer; nothing was restored.`);
    contents.set(rel, data);
  }
  for (const [rel, stored] of contents) {
    const abs = path.join(root, rel);
    if (!isWithin(root, abs)) continue;
    let data = stored;
    if (rel.endsWith(MANIFEST_SUFFIX)) {
      // The stored manifest has no updatedAt; give it one so readers see a current design.
      try {
        const parsed = JSON.parse(data.toString('utf8'));
        parsed.updatedAt = new Date().toISOString();
        data = Buffer.from(JSON.stringify(parsed, null, 2) + '\n', 'utf8');
      } catch {
        // keep as stored
      }
    }
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, data);
    written.push(rel);
  }
  // Files the current version has and the restored one doesn't (supporting files added later) go.
  for (const rel of Object.keys(latest.files)) {
    if (rel in target.files || rel.endsWith(COMMENTS_SUFFIX)) continue;
    await fs.rm(path.join(root, rel), { force: true });
    removed.push(rel);
  }
  const entryRel = Object.keys(target.files).find((f) => !f.endsWith(MANIFEST_SUFFIX) && !f.endsWith(COMMENTS_SUFFIX) && `${f}${MANIFEST_SUFFIX}` in target.files) ?? record.entry;
  const saved = await saveVersion({ library: input.library, designId: input.designId, entryAbs: path.join(root, entryRel), step: 'restore', note: input.note, place: input.place, force: true, detail: `version ${target.id}` });
  return { restored: target, saved, written, removed };
}

/** Names a version (a note keeps it through pruning). */
export async function nameVersion(libraryRoot: string, designId: string, versionId: string, note: string): Promise<VersionRecord> {
  const record = await readDesignVersions(libraryRoot, designId);
  const version = record?.versions.find((v) => v.id === versionId);
  if (!record || !version) throw new Error(`No version ${versionId} of design ${designId}.`);
  version.note = note;
  await writeDesignVersions(libraryRoot, record);
  return version;
}

/** Which versions survive pruning: the first, every named one, and the latest `keep`. */
export function versionsToKeep(versions: VersionRecord[], keep: number = DEFAULT_KEEP_VERSIONS): VersionRecord[] {
  const latestFrom = Math.max(0, versions.length - keep);
  return versions.filter((v, i) => i === 0 || !!v.note || i >= latestFrom);
}

export interface PruneResult {
  removedVersions: number;
  removedObjects: number;
}

/** Prunes every design's versions, then removes stored files no kept version uses. */
export async function pruneVersions(libraryRoot: string, keep: number = DEFAULT_KEEP_VERSIONS): Promise<PruneResult> {
  const designsDir = path.join(versionsRoot(libraryRoot), 'designs');
  let names: string[] = [];
  try {
    names = (await fs.readdir(designsDir)).filter((n) => n.endsWith('.json'));
  } catch {
    return { removedVersions: 0, removedObjects: 0 };
  }
  const used = new Set<string>();
  let removedVersions = 0;
  for (const name of names) {
    const record = await readJson<DesignVersions>(path.join(designsDir, name));
    if (!record || !Array.isArray(record.versions)) continue;
    const kept = versionsToKeep(record.versions, keep);
    if (kept.length !== record.versions.length) {
      removedVersions += record.versions.length - kept.length;
      // A kept version whose parent was pruned points at the nearest kept ancestor.
      const keptIds = new Set(kept.map((v) => v.id));
      const byId = new Map(record.versions.map((v) => [v.id, v]));
      for (const v of kept) {
        let parent = v.parent;
        while (parent && !keptIds.has(parent)) parent = byId.get(parent)?.parent;
        v.parent = parent;
      }
      record.versions = kept;
      await writeJson(path.join(designsDir, name), record);
    }
    for (const v of record.versions) for (const sha of Object.values(v.files)) used.add(sha);
  }
  let removedObjects = 0;
  const objectsDir = path.join(versionsRoot(libraryRoot), 'objects');
  for (const prefix of await fs.readdir(objectsDir).catch(() => [] as string[])) {
    for (const sha of await fs.readdir(path.join(objectsDir, prefix)).catch(() => [] as string[])) {
      if (used.has(sha)) continue;
      await fs.rm(path.join(objectsDir, prefix, sha), { force: true });
      removedObjects++;
    }
  }
  return { removedVersions, removedObjects };
}

export function formatChanges(changes: VersionChanges): string {
  const parts = [changes.added.length ? `added ${changes.added.join(', ')}` : '', changes.changed.length ? `changed ${changes.changed.join(', ')}` : '', changes.removed.length ? `removed ${changes.removed.join(', ')}` : ''].filter(Boolean);
  return parts.join('; ') || 'no file changes';
}
