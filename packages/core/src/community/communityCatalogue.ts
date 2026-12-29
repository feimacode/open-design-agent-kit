// The kit's side of community designs (openspec add-community-designs): the
// gallery's index, refreshed at most daily, and a design's files, downloaded
// when it is used and checked against the index. Nothing is asked for while the
// gallery isn't live or community designs are off, and a request says nothing
// about the user. Everything read here was written by other people.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { GallerySite } from '../content/gallerySite';
import { normaliseLineage } from '../workspace/lineage';
import { DESIGN_SYSTEM_FILES, DESIGN_SYSTEM_MAX_BYTES, COMMUNITY_DS_PREFIX } from './communityDesignSystems';
import { servedDesignSystemPath, servedPath, type CommunityIndexEntry } from './communityFolder';
import { COMMUNITY_KINDS, COMMUNITY_LIMITS, COMMUNITY_PREFIX, isCommunitySlug, readCreatorRecord, type CommunityKind, type CommunityLevel } from './communityRecords';

export const COMMUNITY_INDEX_FILE = 'community-index.json';
/** Turns community designs off in the server and the CLI: 0, off, false or no. */
export const COMMUNITY_ENV = 'OPEN_DESIGN_COMMUNITY';

const DAY = 24 * 60 * 60 * 1000;
/** After a failed request, and before asking again for an id the index doesn't have. */
const RETRY = 10 * 60 * 1000;
/** A listing waits for the index, so it gives up sooner than a download. */
const INDEX_TIMEOUT_MS = 5_000;
const MAX_INDEX_BYTES = 8 * 1024 * 1024;

/** An entry of the index after its fields were checked. File addresses are the kit's own, never the index's. */
export interface CommunityEntry extends Omit<CommunityIndexEntry, 'kind' | 'files' | 'thumbnail' | 'designSystem'> {
  designSystem?: string;
  slug: string;
  kind: CommunityKind;
  files: Array<{ path: string; bytes: number; sha256: string }>;
}

export interface CommunityCatalogueOptions {
  /** Where the index and the designs are kept. */
  cacheDir: string;
  /** The bundled content, whose copy of the index is used when the gallery can't be reached. */
  assetsRoot?: string;
  enabled?: () => boolean;
  /** For one request (default 15 s). */
  timeoutMs?: number;
  /** For the kept designs; the least recently used go first (default 200 MB). */
  maxCacheBytes?: number;
  fetch?: typeof fetch;
  now?: () => number;
}

export function communityEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return !/^(0|off|false|no)$/i.test(env[COMMUNITY_ENV]?.trim() ?? '');
}

export function defaultCommunityCacheDir(home: string = os.homedir()): string {
  return path.join(home, '.feima', 'community');
}

/** Why a community design can't be used, worded for the user. */
export class CommunityDesignError extends Error {}

type Dict = Record<string, unknown>;
const isDict = (v: unknown): v is Dict => !!v && typeof v === 'object' && !Array.isArray(v);

/** The files a design may have: its page and notes, and whatever is in assets/. */
function safeFile(p: unknown): p is string {
  if (typeof p !== 'string' || p.length > 200) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\\:*?"<>|\u0000-\u001f\u007f]/.test(p)) return false;
  if (['index.html', 'design.json', 'IMAGES.md', 'NOTICES.md', 'MOTION.md'].includes(p)) return true;
  const parts = p.split('/');
  return parts.length > 1 && parts[0] === 'assets' && parts.every((x) => x && !x.startsWith('.') && !/[. ]$/.test(x));
}

/** One line of plain text, cut to its limit. */
function line(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').trim()].slice(0, max).join('');
}

function readEntry(raw: unknown): CommunityEntry | undefined {
  if (!isDict(raw) || typeof raw.id !== 'string' || !raw.id.startsWith(COMMUNITY_PREFIX)) return undefined;
  const slug = raw.id.slice(COMMUNITY_PREFIX.length);
  const title = line(raw.title, COMMUNITY_LIMITS.title);
  if (!isCommunitySlug(slug) || !title || !isDict(raw.creator) || !Array.isArray(raw.files)) return undefined;
  const creator = readCreatorRecord({ slug: raw.creator.slug, login: raw.creator.login, name: raw.creator.name });
  const githubId = raw.creator.githubId;
  if (!creator.ok || !Number.isSafeInteger(githubId) || !COMMUNITY_KINDS.includes(raw.kind as CommunityKind)) return undefined;
  if (!['featured', 'listed', 'link-only'].includes(raw.level as string) || typeof raw.licence !== 'string' || !/^[\w.+-]{2,40}$/.test(raw.licence)) return undefined;
  const files: CommunityEntry['files'] = [];
  for (const f of raw.files) {
    if (!isDict(f) || !safeFile(f.path) || !Number.isSafeInteger(f.bytes) || (f.bytes as number) < 0 || typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256)) return undefined;
    files.push({ path: f.path, bytes: f.bytes as number, sha256: f.sha256 });
  }
  // Two names for one file on a disk that ignores case would overwrite each other.
  if (new Set(files.map((f) => f.path.toLowerCase())).size !== files.length) return undefined;
  if (!files.some((f) => f.path === 'index.html') || files.reduce((n, f) => n + f.bytes, 0) > COMMUNITY_LIMITS.total) return undefined;
  return {
    id: raw.id,
    slug,
    title,
    description: line(raw.description, COMMUNITY_LIMITS.description),
    kind: raw.kind as CommunityKind,
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => line(t, COMMUNITY_LIMITS.tag)).filter(Boolean).slice(0, COMMUNITY_LIMITS.tags) : [],
    level: raw.level as CommunityLevel,
    creator: { githubId: githubId as number, ...creator.value },
    licence: raw.licence,
    lineage: normaliseLineage(raw.lineage),
    brief: line(raw.brief, COMMUNITY_LIMITS.brief),
    submitted: typeof raw.submitted === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.submitted) ? raw.submitted : '',
    page: '',
    files,
    ...(typeof raw.designSystem === 'string' && /^[a-z0-9][a-z0-9:._-]{0,80}$/.test(raw.designSystem) ? { designSystem: raw.designSystem } : {}),
  };
}

/** The index's usable entries; undefined when it isn't an index this version reads. */
export function readCommunityIndex(raw: unknown): CommunityEntry[] | undefined {
  if (!isDict(raw) || raw.version !== 1 || !Array.isArray(raw.designs)) return undefined;
  const seen = new Set<string>();
  return raw.designs.flatMap((d) => {
    const entry = readEntry(d);
    if (!entry || seen.has(entry.slug)) return [];
    seen.add(entry.slug);
    return [entry];
  });
}

/** A community design system from the index (openspec add-community-design-systems). */
export interface CommunityDesignSystemEntry {
  id: string;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  creator: CommunityEntry['creator'];
  licence: string;
  submitted: string;
  page: string;
  files: Array<{ path: string; bytes: number; sha256: string }>;
}

function readSystemEntry(raw: unknown): CommunityDesignSystemEntry | undefined {
  if (!isDict(raw) || typeof raw.id !== 'string' || !raw.id.startsWith(COMMUNITY_DS_PREFIX)) return undefined;
  const slug = raw.id.slice(COMMUNITY_DS_PREFIX.length);
  const title = line(raw.title, COMMUNITY_LIMITS.title);
  if (!isCommunitySlug(slug) || !title || !isDict(raw.creator) || !Array.isArray(raw.files)) return undefined;
  const creator = readCreatorRecord({ slug: raw.creator.slug, login: raw.creator.login, name: raw.creator.name });
  const githubId = raw.creator.githubId;
  if (!creator.ok || !Number.isSafeInteger(githubId) || typeof raw.licence !== 'string' || !/^[\w.+-]{2,40}$/.test(raw.licence)) return undefined;
  const files: CommunityDesignSystemEntry['files'] = [];
  for (const f of raw.files) {
    if (!isDict(f) || !(DESIGN_SYSTEM_FILES as readonly unknown[]).includes(f.path) || !Number.isSafeInteger(f.bytes) || (f.bytes as number) < 0 || typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256)) return undefined;
    files.push({ path: f.path as string, bytes: f.bytes as number, sha256: f.sha256 });
  }
  if (new Set(files.map((f) => f.path)).size !== files.length || !files.some((f) => f.path === 'DESIGN.md') || files.reduce((n, f) => n + f.bytes, 0) > DESIGN_SYSTEM_MAX_BYTES) return undefined;
  return {
    id: raw.id,
    slug,
    title,
    description: line(raw.description, COMMUNITY_LIMITS.description),
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => line(t, COMMUNITY_LIMITS.tag)).filter(Boolean).slice(0, COMMUNITY_LIMITS.tags) : [],
    creator: { githubId: githubId as number, ...creator.value },
    licence: raw.licence,
    submitted: typeof raw.submitted === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.submitted) ? raw.submitted : '',
    page: '',
    files,
  };
}

/** The index's usable design systems; empty for an index from before they existed. */
export function readCommunityDesignSystems(raw: unknown): CommunityDesignSystemEntry[] {
  if (!isDict(raw) || raw.version !== 1 || !Array.isArray(raw.designSystems)) return [];
  const seen = new Set<string>();
  return raw.designSystems.flatMap((d) => {
    const entry = readSystemEntry(d);
    if (!entry || seen.has(entry.slug)) return [];
    seen.add(entry.slug);
    return [entry];
  });
}

/** What a download needs: a design's or a design system's files, where they are served, and where they are kept. */
interface Downloadable {
  slug: string;
  title: string;
  files: Array<{ path: string; bytes: number; sha256: string }>;
}
interface Shelf {
  folder: 'designs' | 'design-systems';
  served: (slug: string, file: string) => string;
  max: number;
  what: string;
}
const DESIGNS: Shelf = { folder: 'designs', served: servedPath, max: COMMUNITY_LIMITS.total, what: 'community design' };
const SYSTEMS: Shelf = { folder: 'design-systems', served: servedDesignSystemPath, max: DESIGN_SYSTEM_MAX_BYTES, what: 'community design system' };

const sha256 = (data: Buffer): string => createHash('sha256').update(data).digest('hex');

/** Identifies a design's exact files, so a changed design is a new folder. */
function filesKey(entry: Downloadable): string {
  return sha256(Buffer.from(entry.files.map((f) => `${f.path}\0${f.sha256}`).sort().join('\n'))).slice(0, 24);
}

/** The files on the site aren't the ones the index names. */
class Mismatch extends Error {}
class NotThere extends Mismatch {}

export class CommunityCatalogue {
  private entries: { designs: CommunityEntry[]; systems: CommunityDesignSystemEntry[]; fetchedAt: number } | undefined;
  private failedAt = Number.NEGATIVE_INFINITY;
  private loading: Promise<{ designs: CommunityEntry[]; systems: CommunityDesignSystemEntry[] }> | undefined;
  private readonly downloads = new Map<string, Promise<string>>();
  private readonly now: () => number;

  constructor(private readonly options: CommunityCatalogueOptions) {
    this.now = options.now ?? Date.now;
  }

  get enabled(): boolean {
    return this.options.enabled?.() ?? true;
  }

  private get indexFile(): string {
    return path.join(this.options.cacheDir, 'index.json');
  }

  /** Every design in the index, link-only ones included; empty while off or not live. */
  async designs(site: GallerySite | undefined): Promise<CommunityEntry[]> {
    if (!site?.live || !this.enabled) return [];
    this.loading ??= this.load(site, false).finally(() => (this.loading = undefined));
    return (await this.loading).designs.map((d) => ({ ...d, page: `${site.url}community/${d.slug}/` }));
  }

  /** Every community design system in the index; empty while off or not live. */
  async designSystems(site: GallerySite | undefined): Promise<CommunityDesignSystemEntry[]> {
    if (!site?.live || !this.enabled) return [];
    this.loading ??= this.load(site, false).finally(() => (this.loading = undefined));
    return (await this.loading).systems.map((d) => ({ ...d, page: `${site.url}community-design-systems/${d.slug}/` }));
  }

  /** A design system by its slug. An unknown one asks the gallery once more: it may be new. */
  async designSystem(site: GallerySite | undefined, slug: string): Promise<CommunityDesignSystemEntry | undefined> {
    const find = async (): Promise<CommunityDesignSystemEntry | undefined> => (await this.designSystems(site)).find((d) => d.slug === slug);
    const found = await find();
    if (found || !site?.live || !this.enabled || !isCommunitySlug(slug)) return found;
    if (this.now() - (this.entries?.fetchedAt ?? 0) < RETRY) return undefined;
    await this.load(site, true);
    return find();
  }

  /** A folder with the design system's files, every one matching the index. */
  async designSystemFiles(site: GallerySite | undefined, slug: string): Promise<string> {
    const entry = await this.designSystem(site, slug);
    if (!entry || !site) throw new CommunityDesignError(`There is no community design system "${COMMUNITY_DS_PREFIX}${slug}". It may have been removed.`);
    const key = `ds:${slug}`;
    const running = this.downloads.get(key);
    if (running) return running;
    const job = this.place(site, entry, SYSTEMS).finally(() => this.downloads.delete(key));
    this.downloads.set(key, job);
    return job;
  }

  /** A design by its slug, link-only ones too. An unknown one asks the gallery once more: it may be new. */
  async design(site: GallerySite | undefined, slug: string): Promise<CommunityEntry | undefined> {
    const find = async (): Promise<CommunityEntry | undefined> => (await this.designs(site)).find((d) => d.slug === slug);
    const found = await find();
    if (found || !site?.live || !this.enabled || !isCommunitySlug(slug)) return found;
    if (this.now() - (this.entries?.fetchedAt ?? 0) < RETRY) return undefined;
    await this.load(site, true);
    return find();
  }

  private async load(site: GallerySite, refresh: boolean): Promise<{ designs: CommunityEntry[]; systems: CommunityDesignSystemEntry[] }> {
    if (!this.entries) {
      const kept = await this.readKept(site);
      if (kept) this.entries = kept;
    }
    const age = this.entries ? this.now() - this.entries.fetchedAt : Number.POSITIVE_INFINITY;
    // A clock set back leaves a date in the future, which would never be a day old.
    if (this.entries && !refresh && age >= 0 && age < DAY) return this.entries;
    if (this.now() - this.failedAt < RETRY) return this.entries ?? { designs: [], systems: [] };
    try {
      const data = await this.get(`${site.url}community/index.json`, MAX_INDEX_BYTES, INDEX_TIMEOUT_MS);
      const raw = JSON.parse(data.toString('utf8')) as unknown;
      const designs = readCommunityIndex(raw);
      if (!designs) throw new Error('not an index this version of the kit reads');
      const systems = readCommunityDesignSystems(raw);
      this.entries = { designs, systems, fetchedAt: this.now() };
      await this.write(this.indexFile, JSON.stringify({ site: site.url, fetchedAt: this.entries.fetchedAt, index: { version: 1, designs, designSystems: systems } })).catch(() => undefined);
    } catch {
      this.failedAt = this.now();
      this.entries ??= { ...(await this.readBundled()), fetchedAt: 0 };
    }
    return this.entries;
  }

  private async readKept(site: GallerySite): Promise<{ designs: CommunityEntry[]; systems: CommunityDesignSystemEntry[]; fetchedAt: number } | undefined> {
    try {
      const kept = JSON.parse(await fs.readFile(this.indexFile, 'utf8')) as Dict;
      const designs = kept.site === site.url ? readCommunityIndex(kept.index) : undefined;
      return designs && typeof kept.fetchedAt === 'number' ? { designs, systems: readCommunityDesignSystems(kept.index), fetchedAt: kept.fetchedAt } : undefined;
    } catch {
      return undefined;
    }
  }

  private async readBundled(): Promise<{ designs: CommunityEntry[]; systems: CommunityDesignSystemEntry[] }> {
    if (!this.options.assetsRoot) return { designs: [], systems: [] };
    try {
      const raw = JSON.parse(await fs.readFile(path.join(this.options.assetsRoot, COMMUNITY_INDEX_FILE), 'utf8')) as unknown;
      return { designs: readCommunityIndex(raw) ?? [], systems: readCommunityDesignSystems(raw) };
    } catch {
      return { designs: [], systems: [] };
    }
  }

  /**
   * A folder with the design's files, every one matching the index; downloaded when it
   * isn't kept already. Throws CommunityDesignError with what to tell the user.
   */
  async files(site: GallerySite | undefined, slug: string): Promise<string> {
    const entry = await this.design(site, slug);
    if (!entry || !site) throw new CommunityDesignError(`There is no community design "${COMMUNITY_PREFIX}${slug}". It may have been removed.`);
    const running = this.downloads.get(slug);
    if (running) return running;
    const job = this.place(site, entry, DESIGNS).finally(() => this.downloads.delete(slug));
    this.downloads.set(slug, job);
    return job;
  }

  private async place(site: GallerySite, first: Downloadable, shelf: Shelf): Promise<string> {
    let entry: Downloadable | undefined = first;
    for (let attempt = 0; ; attempt++) {
      const dir = path.join(this.options.cacheDir, shelf.folder, `${entry.slug}-${filesKey(entry)}`);
      if (await this.intact(dir, entry)) {
        await fs.utimes(dir, new Date(this.now()), new Date(this.now())).catch(() => undefined);
        return dir;
      }
      try {
        await this.download(site, entry, dir, shelf);
        await this.trim(dir, shelf);
        return dir;
      } catch (err) {
        if (!(err instanceof Mismatch)) throw new CommunityDesignError(`The ${shelf.what} "${entry.title}" couldn't be downloaded (${err instanceof Error ? err.message : String(err)}). Check the connection and try again later.`);
        if (attempt > 0) throw new CommunityDesignError(`The files of the ${shelf.what} "${entry.title}" don't match the gallery's list, so nothing was used. The gallery may be updating; try again in a few minutes.`);
        // The site may have been rebuilt since the index was read.
        this.failedAt = Number.NEGATIVE_INFINITY;
        const fresh = await this.load(site, true);
        entry = (shelf === SYSTEMS ? fresh.systems : fresh.designs).find((d: Downloadable) => d.slug === first.slug);
        if (!entry) throw new CommunityDesignError(`The ${shelf.what} "${first.title}" is no longer in the gallery.`);
      }
    }
  }

  private async intact(dir: string, entry: Downloadable): Promise<boolean> {
    try {
      for (const f of entry.files) if (sha256(await fs.readFile(path.join(dir, f.path))) !== f.sha256) return false;
      return true;
    } catch {
      return false;
    }
  }

  private async download(site: GallerySite, entry: Downloadable, dir: string, shelf: Shelf): Promise<void> {
    const got = await Promise.all(
      entry.files.map(async (f) => {
        const data = await this.get(site.url + shelf.served(entry.slug, f.path).split('/').map(encodeURIComponent).join('/'), shelf.max);
        if (sha256(data) !== f.sha256) throw new Mismatch(f.path);
        return { path: f.path, data };
      }),
    );
    await fs.mkdir(path.dirname(dir), { recursive: true });
    const partial = await fs.mkdtemp(`${dir}.part-`);
    try {
      for (const f of got) {
        await fs.mkdir(path.dirname(path.join(partial, f.path)), { recursive: true });
        await fs.writeFile(path.join(partial, f.path), f.data);
      }
      await fs.rm(dir, { recursive: true, force: true });
      await fs.rename(partial, dir).catch(async (err) => {
        // Another process put the same design there first.
        if (!(await this.intact(dir, entry))) throw err;
      });
    } finally {
      await fs.rm(partial, { recursive: true, force: true });
    }
  }

  /** Removes the least recently used designs over the limit, and downloads that were cut off. Never `keep`. */
  private async trim(keep: string, shelf: Shelf): Promise<void> {
    const root = path.join(this.options.cacheDir, shelf.folder);
    const kept: Array<{ dir: string; used: number; bytes: number }> = [];
    for (const e of await fs.readdir(root, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory()) continue;
      const dir = path.join(root, e.name);
      const used = (await fs.stat(dir).catch(() => undefined))?.mtimeMs ?? 0;
      if (e.name.includes('.part-')) {
        if (Date.now() - used > DAY) await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
      } else kept.push({ dir, used, bytes: await folderBytes(dir) });
    }
    let total = kept.reduce((n, d) => n + d.bytes, 0);
    for (const d of kept.sort((a, b) => a.used - b.used)) {
      if (total <= (this.options.maxCacheBytes ?? 200 * 1024 * 1024)) break;
      if (d.dir === keep) continue;
      await fs.rm(d.dir, { recursive: true, force: true }).catch(() => undefined);
      total -= d.bytes;
    }
  }

  /** The body of one address, refused once it passes `max` bytes. */
  private async get(url: string, max: number, wait = Number.POSITIVE_INFINITY): Promise<Buffer> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(new Error('no answer in time')), Math.min(wait, this.options.timeoutMs ?? 15_000));
    try {
      const res = await (this.options.fetch ?? fetch)(url, { signal: abort.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (res.status === 404) throw new NotThere('the gallery answered 404');
      if (!res.ok || !res.body) throw new Error(`the gallery answered ${res.status}`);
      const chunks: Uint8Array[] = [];
      let size = 0;
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > max) {
          await reader.cancel().catch(() => undefined);
          throw new Error('a file is larger than allowed');
        }
        chunks.push(value);
      }
      return Buffer.concat(chunks);
    } finally {
      clearTimeout(timer);
    }
  }

  private async write(file: string, text: string): Promise<void> {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const partial = `${file}.${process.pid}.part`;
    await fs.writeFile(partial, text);
    await fs.rename(partial, file);
  }
}

async function folderBytes(dir: string): Promise<number> {
  let n = 0;
  for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, e.name);
    n += e.isDirectory() ? await folderBytes(full) : ((await fs.stat(full).catch(() => undefined))?.size ?? 0);
  }
  return n;
}
