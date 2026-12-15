// Folder sync for hosts whose agent keeps the design in its own sandbox
// (openspec add-chatgpt-folder-sync). The agent's folder is the working copy;
// the server's design folder is the durable mirror that renders, checks and
// exports. One call: the agent lists its files by hash, sends the ones the
// server asked for (one zip, or inline text), and gets back what to send next
// time (need), what the server changed (changedHere) and what the agent has
// lost (missingHere).
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import JSZip from 'jszip';

/** Hidden file in the design folder: the hashes both sides agreed on at the last sync. */
export const SYNC_STATE_FILE = '.feima-sync.json';
/** Most a bundle may be, zipped or unpacked. */
export const SYNC_BUNDLE_MAX_BYTES = 40 * 1024 * 1024;
/** Most text sent back inline in one answer; the rest goes as links. */
export const SYNC_INLINE_MAX_BYTES = 200 * 1024;
/** Folders the server makes, which only flow down. */
const DOWN_ONLY = ['exports/', '.checks/'];
const TEXT_EXT = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.md', '.txt', '.csv']);

export interface SyncFileEntry {
  path: string;
  sha256: string;
  size?: number;
}

export interface SyncState {
  lastSync?: string;
  files: Record<string, string>;
}

export interface SyncDownItem {
  path: string;
  /** Text files: the content. */
  text?: string;
  /** Other files, and text past the inline budget: a download link. */
  link?: string;
  /** Changed on both sides: the server's version, kept so the agent can merge it. */
  conflict?: boolean;
}

export interface SyncResult {
  need: string[];
  changedHere: SyncDownItem[];
  missingHere: SyncDownItem[];
  written: string[];
  deleted: string[];
  ignored: string[];
}

export function syncHash(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function isDownOnly(rel: string): boolean {
  return DOWN_ONLY.some((p) => rel.startsWith(p));
}

/** A path inside the design folder, with forward slashes, or an error naming it. */
export function safeSyncPath(raw: string): string {
  const rel = String(raw ?? '').replace(/\\/g, '/').trim();
  if (!rel) throw new Error('an empty path');
  if (rel.startsWith('/') || /^[a-zA-Z]:/.test(rel)) throw new Error(`"${raw}" is an absolute path`);
  const parts = rel.split('/');
  if (parts.some((p) => p === '..')) throw new Error(`"${raw}" leaves the design folder`);
  const clean = parts.filter((p) => p && p !== '.').join('/');
  if (!clean) throw new Error(`"${raw}" names no file`);
  if (clean === SYNC_STATE_FILE) throw new Error(`"${raw}" is the sync record, which only the server writes`);
  return clean;
}

export async function readSyncState(designDir: string): Promise<SyncState> {
  try {
    const parsed = JSON.parse(await fs.readFile(path.join(designDir, SYNC_STATE_FILE), 'utf8')) as SyncState;
    return { lastSync: parsed.lastSync, files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {} };
  } catch {
    return { files: {} };
  }
}

async function writeSyncState(designDir: string, state: SyncState): Promise<void> {
  await fs.writeFile(path.join(designDir, SYNC_STATE_FILE), JSON.stringify(state, null, 2) + '\n');
}

/** Every file in the design folder by hash (the sync record left out). */
export async function hashFolder(designDir: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const walk = async (dir: string, prefix: string): Promise<void> => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (rel === SYNC_STATE_FILE) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) await walk(abs, rel);
      else if (e.isFile()) out.set(rel, syncHash(await fs.readFile(abs)));
    }
  };
  await walk(designDir, '');
  return out;
}

/**
 * Reads a bundle zip into path → bytes, all checked before anything is
 * written. Entries under one top folder named like the design (the agent
 * zipped the folder itself) are taken relative to it.
 */
export async function readSyncBundle(zipData: Buffer, designName: string): Promise<Map<string, Buffer>> {
  if (zipData.length > SYNC_BUNDLE_MAX_BYTES) throw new Error(`the bundle is over ${SYNC_BUNDLE_MAX_BYTES / 1048576} MB`);
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipData);
  } catch {
    throw new Error("the bundle isn't a zip file");
  }
  // JSZip tidies "../" out of names; the original name is what a hostile zip meant, so check that one.
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  const names = entries.map((f) => (f as { unsafeOriginalName?: string }).unsafeOriginalName ?? f.name);
  const top = names.length && names.every((n) => n.replace(/\\/g, '/').startsWith(`${designName}/`)) ? `${designName}/` : '';
  const out = new Map<string, Buffer>();
  let total = 0;
  for (const [i, name] of names.entries()) {
    const raw = name.replace(/\\/g, '/');
    let rel: string;
    try {
      rel = safeSyncPath(top ? raw.slice(top.length) : raw);
    } catch (err) {
      throw new Error(`bundle entry ${err instanceof Error ? err.message : String(err)}`);
    }
    const data = await entries[i]!.async('nodebuffer');
    total += data.length;
    if (total > SYNC_BUNDLE_MAX_BYTES) throw new Error(`the bundle unpacks to over ${SYNC_BUNDLE_MAX_BYTES / 1048576} MB`);
    out.set(rel, data);
  }
  return out;
}

function isText(rel: string): boolean {
  return TEXT_EXT.has(path.extname(rel).toLowerCase());
}

/**
 * One sync of a design folder. `files` is the agent's whole folder by hash;
 * `incoming` the files it sent this time (from the bundle and inline text);
 * `deleted` the paths it removed on purpose. The agent's folder wins a
 * conflict, and the server's version comes back marked so it can be merged.
 */
export async function syncDesignFolder(input: {
  designDir: string;
  files: SyncFileEntry[];
  incoming?: Map<string, Buffer>;
  deleted?: string[];
  link: (relInDesign: string) => string;
  now?: Date;
}): Promise<SyncResult> {
  const { designDir } = input;
  await fs.mkdir(designDir, { recursive: true });
  const state = await readSyncState(designDir);
  const ignored: string[] = [];
  const listed = new Map<string, string>();
  for (const f of input.files) {
    const rel = safeSyncPath(f.path);
    if (isDownOnly(rel)) {
      ignored.push(rel);
      continue;
    }
    const hash = String(f.sha256 ?? '').toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error(`"${f.path}" has no sha256 (64 hex characters)`);
    listed.set(rel, hash);
  }
  const incoming = new Map<string, Buffer>();
  for (const [rel, data] of input.incoming ?? []) {
    if (isDownOnly(rel)) ignored.push(rel);
    else incoming.set(rel, data);
  }
  const deleted = (input.deleted ?? []).map(safeSyncPath).filter((rel) => !isDownOnly(rel));

  const before = await hashFolder(designDir);
  const changedHere: SyncDownItem[] = [];
  let inlineBudget = SYNC_INLINE_MAX_BYTES;
  const down = async (rel: string, conflict?: boolean): Promise<SyncDownItem> => {
    const abs = path.join(designDir, rel);
    if (isText(rel)) {
      const stat = await fs.stat(abs);
      if (stat.size <= inlineBudget) {
        inlineBudget -= stat.size;
        return { path: rel, text: await fs.readFile(abs, 'utf8'), ...(conflict ? { conflict } : {}) };
      }
    }
    return { path: rel, link: input.link(rel), ...(conflict ? { conflict } : {}) };
  };

  // Conflicts: both sides changed since the last sync. Keep the server's copy for the agent, then let the folder win.
  for (const [rel, data] of incoming) {
    const here = before.get(rel);
    const agreed = state.files[rel];
    if (here && agreed && here !== agreed && here !== syncHash(data)) {
      const kept = `.sync-conflicts/${rel}`;
      await fs.mkdir(path.dirname(path.join(designDir, kept)), { recursive: true });
      await fs.copyFile(path.join(designDir, rel), path.join(designDir, kept));
      const item = await down(kept, true);
      changedHere.push({ ...item, path: rel });
    }
  }
  const written: string[] = [];
  for (const [rel, data] of incoming) {
    const abs = path.join(designDir, rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, data);
    written.push(rel);
  }
  const removed: string[] = [];
  for (const rel of deleted) {
    if (listed.has(rel)) continue;
    try {
      await fs.rm(path.join(designDir, rel));
      removed.push(rel);
    } catch {
      // Already gone.
    }
  }

  const after = await hashFolder(designDir);
  const need: string[] = [];
  const agreedNow: Record<string, string> = {};
  for (const [rel, hash] of listed) {
    const here = after.get(rel);
    if (here === hash) {
      agreedNow[rel] = hash;
      continue;
    }
    const agreed = state.files[rel];
    // The agent's copy is what both agreed on last time, so the server's is newer: it flows down.
    if (here && agreed === hash) {
      changedHere.push(await down(rel));
      agreedNow[rel] = hash;
    } else need.push(rel);
  }
  const missingHere: SyncDownItem[] = [];
  for (const [rel, hash] of after) {
    if (listed.has(rel) || rel.startsWith('.sync-conflicts/')) continue;
    if (isDownOnly(rel)) {
      // Server-made files: offered once, when new or changed since the last sync.
      if (state.files[rel] !== hash) changedHere.push({ path: rel, link: input.link(rel) });
      agreedNow[rel] = hash;
      continue;
    }
    if (written.includes(rel)) continue;
    if (state.files[rel] === undefined && state.lastSync && before.has(rel) && !written.includes(rel)) {
      // Made on the server since the last sync (a manifest, comments): new to the agent.
      changedHere.push(await down(rel));
    } else missingHere.push(await down(rel));
    agreedNow[rel] = hash;
  }
  for (const rel of written) if (!listed.has(rel)) agreedNow[rel] = after.get(rel)!;

  await writeSyncState(designDir, { lastSync: (input.now ?? new Date()).toISOString(), files: agreedNow });
  return { need: need.sort(), changedHere, missingHere, written: written.sort(), deleted: removed.sort(), ignored: [...new Set(ignored)].sort() };
}

/** "Folder last synced N minutes ago", for render tools, or undefined when the design was never synced. */
export async function syncAgeNote(designDir: string, now: Date = new Date()): Promise<string | undefined> {
  const state = await readSyncState(designDir);
  if (!state.lastSync) return undefined;
  const minutes = Math.max(0, Math.round((now.getTime() - Date.parse(state.lastSync)) / 60000));
  const ago = minutes < 1 ? 'less than a minute ago' : minutes === 1 ? '1 minute ago' : minutes < 120 ? `${minutes} minutes ago` : `${Math.round(minutes / 60)} hours ago`;
  return `Folder last synced ${ago}. If you changed files in your sandbox since, call sync_feima_design_folder first, or this used the older copy.`;
}
