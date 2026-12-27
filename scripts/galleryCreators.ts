// What a creator's page knows about them (openspec add-creator-profiles): their
// record in community/creators/, then their public GitHub profile, looked up by
// account number because a username can pass to someone else. Used by build-gallery.ts.
import sharp from 'sharp';
import { CREATOR_LIMITS, type CommunityCreatorRecord } from '../packages/core/src/community/communityRecords';

const GITHUB_API = 'https://api.github.com';
/** The only host a photo is copied from. */
const PHOTO_HOST = 'avatars.githubusercontent.com';
const PHOTO_SIZE = 256;

/** The details read from a GitHub profile, and no others: email, company and place are public there too, but nobody expects them here. */
export interface GithubDetails {
  login?: string;
  bio?: string;
  website?: string;
  /** Whether there is a photo; its file is creators/<slug>/photo.webp. */
  photo?: boolean;
}

/** creators/profiles.json: what the last build took from GitHub, for a build that can't reach it. Holds nothing a creator hid. */
export interface PublishedProfiles {
  version: 1;
  profiles: Record<string, GithubDetails & { slug: string }>;
}

/** Everything a creator's page shows about them. */
export interface CreatorProfile extends CommunityCreatorRecord {
  githubId: number;
  photo?: Buffer;
  /** What came from GitHub and is shown, for the next build. */
  github: GithubDetails;
}

export type Fetch = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<Response>;

const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i;

/** A GitHub bio as one line of plain text, cut at the length a record may have. */
export function plainBio(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  const line = raw.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, ' ').trim();
  const chars = [...line];
  return (chars.length > CREATOR_LIMITS.bio ? `${chars.slice(0, CREATOR_LIMITS.bio - 1).join('').trimEnd()}…` : line) || undefined;
}

/** The website in a GitHub profile, where people often leave out "https://". Anything else that isn't an https address is left out. */
export function websiteAddress(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const text = raw.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.') && url.href.length <= CREATOR_LIMITS.url ? url.href : undefined;
  } catch {
    return undefined;
  }
}

async function photoFrom(get: Fetch, address: unknown): Promise<Buffer | undefined> {
  if (typeof address !== 'string') return undefined;
  const url = new URL(address);
  if (url.protocol !== 'https:' || url.hostname !== PHOTO_HOST) return undefined;
  url.searchParams.set('s', String(PHOTO_SIZE));
  const res = await get(url.href, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`photo: HTTP ${res.status}`);
  return squarePhoto(Buffer.from(await res.arrayBuffer()));
}

/** Redrawing the photo also drops whatever else its file held. */
const squarePhoto = (data: Buffer): Promise<Buffer> => sharp(data).resize(PHOTO_SIZE, PHOTO_SIZE, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();

/** The profile's details and photo; undefined when the account no longer exists. Throws when GitHub can't answer. */
async function lookUp(get: Fetch, id: number, token: string | undefined, wantPhoto: boolean): Promise<{ details: GithubDetails; photo?: Buffer } | undefined> {
  const res = await get(`${GITHUB_API}/user/${id}`, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'feima-design-gallery', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const user = (await res.json()) as Record<string, unknown>;
  if (user.id !== id) throw new Error('the answer is about another account');
  const bio = plainBio(user.bio);
  const website = websiteAddress(user.blog);
  const photo = wantPhoto ? await photoFrom(get, user.avatar_url) : undefined;
  return { details: { ...(typeof user.login === 'string' && LOGIN.test(user.login) ? { login: user.login } : {}), ...(bio ? { bio } : {}), ...(website ? { website } : {}), ...(photo ? { photo: true } : {}) }, ...(photo ? { photo } : {}) };
}

/** What the site published last time about one creator. */
async function lastPublished(get: Fetch, site: string | undefined, published: Promise<PublishedProfiles | undefined>, id: number, wantPhoto: boolean): Promise<{ details: GithubDetails; photo?: Buffer } | undefined> {
  const last = (await published)?.profiles?.[String(id)];
  if (!last || !site) return undefined;
  const bio = plainBio(last.bio);
  const website = websiteAddress(last.website);
  const photo =
    last.photo && wantPhoto && /^[a-z0-9-]+$/.test(last.slug)
      ? await get(new URL(`creators/${last.slug}/photo.webp`, site).href, { signal: AbortSignal.timeout(15_000) })
          .then(async (r) => (r.ok ? squarePhoto(Buffer.from(await r.arrayBuffer())) : undefined))
          .catch(() => undefined)
      : undefined;
  return { details: { ...(last.login && LOGIN.test(last.login) ? { login: last.login } : {}), ...(bio ? { bio } : {}), ...(website ? { website } : {}), ...(photo ? { photo: true } : {}) }, ...(photo ? { photo } : {}) };
}

/**
 * Each creator's record joined with their GitHub profile. What the record says wins, and
 * what it hides is dropped here, before any page, picture or file is made. Without
 * `lookup` nothing is asked of GitHub, so a build on a computer needs no network.
 */
export async function creatorProfiles(
  creators: ReadonlyMap<number, CommunityCreatorRecord>,
  options: { lookup: boolean; token?: string; site?: string; get?: Fetch; log?: (m: string) => void },
): Promise<Map<number, CreatorProfile>> {
  const get = options.get ?? (fetch as Fetch);
  const log = options.log ?? (() => undefined);
  let published: Promise<PublishedProfiles | undefined> | undefined;
  const readPublished = (): Promise<PublishedProfiles | undefined> =>
    (published ??= options.site
      ? get(new URL('creators/profiles.json', options.site).href, { signal: AbortSignal.timeout(15_000) })
          .then(async (r) => (r.ok ? ((await r.json()) as PublishedProfiles) : undefined))
          .catch(() => undefined)
      : Promise.resolve(undefined));
  const out = new Map<number, CreatorProfile>();
  for (const [id, record] of creators) {
    const hidden = new Set(record.hide);
    let found: { details: GithubDetails; photo?: Buffer } | undefined;
    if (options.lookup) {
      try {
        found = await lookUp(get, id, options.token, !hidden.has('photo'));
        if (!found) log(`  GitHub account ${id} (${record.slug}) no longer exists: their page uses their record alone.`);
      } catch (err) {
        found = await lastPublished(get, options.site, readPublished(), id, !hidden.has('photo'));
        log(`  GitHub profile ${id} (${record.slug}) couldn't be read (${err instanceof Error ? err.message : String(err)}): ${found ? "using the last build's details" : 'their page uses their record alone'}.`);
      }
    }
    const { login, bio, website, photo } = found?.details ?? {};
    const github: GithubDetails = {
      ...(login ? { login } : {}),
      ...(bio && !record.bio && !hidden.has('bio') ? { bio } : {}),
      ...(website && !record.website && !hidden.has('website') ? { website } : {}),
      ...(photo ? { photo: true } : {}),
    };
    const profile: CreatorProfile = { ...record, ...(github.bio ? { bio: github.bio } : {}), ...(github.website ? { website: github.website } : {}), login: login ?? record.login, githubId: id, github, ...(found?.photo ? { photo: found.photo } : {}) };
    if (hidden.has('bio')) delete profile.bio;
    if (hidden.has('website')) delete profile.website;
    out.set(id, profile);
  }
  return out;
}

export function publishedProfiles(profiles: Iterable<CreatorProfile>): PublishedProfiles {
  return { version: 1, profiles: Object.fromEntries([...profiles].filter((p) => Object.keys(p.github).length).map((p) => [String(p.githubId), { slug: p.slug, ...p.github }])) };
}

/** A creator's designs as their page shows them: pinned ones first, in their order, then the newest. */
export function arrangeDesigns<T extends { slug: string; submitted: string }>(designs: readonly T[], pinned: readonly string[] = []): T[] {
  const at = (d: T): number => (pinned.includes(d.slug) ? pinned.indexOf(d.slug) : pinned.length);
  return [...designs].sort((a, b) => at(a) - at(b) || b.submitted.localeCompare(a.submitted) || a.slug.localeCompare(b.slug));
}

/** The collections that still have two designs to show. */
export function shownCollections<T extends { slug: string }>(creator: CommunityCreatorRecord, designs: readonly T[]): Array<{ slug: string; title: string; about?: string; designs: T[] }> {
  return (creator.collections ?? []).map((c) => ({ ...c, designs: c.designs.flatMap((s) => designs.find((d) => d.slug === s) ?? []) })).filter((c) => c.designs.length >= 2);
}
