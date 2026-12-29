// The records of the community folder (openspec add-community-designs): what a
// design and its creator say about themselves, and the levels maintainers give.
// Everything here is written by other people, so every field is checked and an
// unknown one is an error, not ignored. CI, the gallery build and the share tool
// read the folder through this file.
import { normaliseLineage, type LineageEntry } from '../workspace/lineage';

export const COMMUNITY_PREFIX = 'community:';
export const COMMUNITY_LICENCE = 'CC-BY-4.0';
export const COMMUNITY_LIMITS = { title: 80, description: 300, brief: 500, tags: 8, tag: 24, name: 60, pictures: 400 * 1024, total: 1024 * 1024 } as const;
/** What a creator may put on their page (openspec add-creator-profiles). */
export const CREATOR_LIMITS = { bio: 200, links: 5, label: 30, url: 200, pinned: 6, collections: 6, collectionTitle: 60, collectionSlug: 40, about: 200, collectionDesigns: 24 } as const;

/** What a community design can be; the gallery's types use the same names. */
/** The label on the issues that ask for a design: the gallery's briefs (openspec add-gallery-wanted-page). */
export const WANTED_LABEL = 'gallery designs wanted';
/** Where the gallery lists those briefs. */
export const WANTED_PAGE = 'https://gallery.feimacode.com/wanted/';

export const COMMUNITY_KINDS = ['slides', 'poster', 'social', 'web', 'app', 'card', 'document', 'dashboard', 'menu', 'motion', 'brand', 'effect'] as const;
export type CommunityKind = (typeof COMMUNITY_KINDS)[number];

export interface CommunityDesignRecord {
  title: string;
  description: string;
  kind: CommunityKind;
  tags: string[];
  /** The number of the creator's GitHub account, which stays the same when they rename it. */
  creatorId: number;
  licence: string;
  brief: string;
  /** YYYY-MM-DD. */
  submitted: string;
  lineage?: LineageEntry[];
  /** The number of the gallery brief (an issue labelled `gallery designs wanted`) it was made for. */
  answers?: number;
  /** The creator asks for critique: the page says so and its discussion opens with the critic's verdict (openspec add-gallery-feedback). */
  critique?: boolean;
  /** The verdict the kit's design critic gave the creator, sent with a critique request. */
  critic?: { verdict: 'ship' | 'polish' | 'rework'; fixes: string[] };
  /** The design system it uses: a bundled id or `community-ds:<name>` (openspec add-community-design-systems). */
  designSystem?: string;
}

/** design-system.json of a community design system. */
export interface CommunityDesignSystemRecord {
  title: string;
  description: string;
  tags: string[];
  creatorId: number;
  licence: string;
  /** YYYY-MM-DD. */
  submitted: string;
}

/** How a creator is named beside a design, on every page and in the index. */
export interface CommunityCreator {
  /** The creator's address in the gallery, which outlives a changed username. */
  slug: string;
  login: string;
  name: string;
}

/** Details of a GitHub profile a creator can keep off the gallery. */
export const CREATOR_DETAILS = ['photo', 'bio', 'website'] as const;
export type CreatorDetail = (typeof CREATOR_DETAILS)[number];

export interface CreatorCollection {
  slug: string;
  title: string;
  about?: string;
  /** Folder names of the creator's own designs. */
  designs: string[];
}

/** community/creators/<number>.json. What it says replaces what GitHub says. */
export interface CommunityCreatorRecord extends CommunityCreator {
  bio?: string;
  website?: string;
  links?: Array<{ label: string; url: string }>;
  availableForWork?: boolean;
  /** The creator's own designs to show first. */
  pinned?: string[];
  collections?: CreatorCollection[];
  hide?: CreatorDetail[];
}

export type CommunityLevel = 'featured' | 'listed' | 'link-only';

/** community/levels.json, which only maintainers change. */
export interface CommunityLevels {
  /** Featured designs in the order they show, each with the critic's verdict. */
  featured: Array<{ slug: string; critic: { verdict: 'ship'; at: string } }>;
  linkOnly: string[];
  removed: string[];
  /** Designs moved from awesome-open-design keep the licence they were given there. */
  movedLicences: Record<string, string>;
}

export type Read<T> = { ok: true; value: T } | { ok: false; problems: string[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
type Dict = Record<string, unknown>;
const isDict = (v: unknown): v is Dict => !!v && typeof v === 'object' && !Array.isArray(v);

/** Folder names the gallery keeps for itself under community/. */
const RESERVED = new Set(['thumbs', 'og', 'index', 'creators']);

export function isCommunitySlug(slug: string): boolean {
  return slug.length <= 60 && SLUG.test(slug) && !RESERVED.has(slug);
}

function realDate(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
}

/** Text on one line: no control or direction-changing characters, no markup, and within its limit. */
function textProblem(field: string, v: unknown, max: number, min = 1): string | undefined {
  if (typeof v !== 'string' || v.trim().length < min) return `${field}: ${min > 1 ? `at least ${min} characters` : 'missing'}`;
  if ([...v].length > max) return `${field}: ${[...v].length} characters; at most ${max}`;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/.test(v)) return `${field}: one line of plain text, without hidden characters`;
  return undefined;
}

function unknownFields(record: Dict, known: readonly string[]): string[] {
  return Object.keys(record)
    .filter((k) => !known.includes(k))
    .map((k) => (k === 'level' ? 'level: levels are set by maintainers, in community/levels.json' : `${k}: not a field of this record`));
}

export function readDesignRecord(raw: unknown, licence: string = COMMUNITY_LICENCE): Read<CommunityDesignRecord> {
  if (!isDict(raw)) return { ok: false, problems: ['must be a JSON object'] };
  const p = unknownFields(raw, ['title', 'description', 'kind', 'tags', 'creatorId', 'licence', 'brief', 'submitted', 'lineage', 'answers', 'critique', 'critic', 'designSystem']);
  const add = (problem: string | undefined): void => void (problem && p.push(problem));
  add(textProblem('title', raw.title, COMMUNITY_LIMITS.title));
  add(textProblem('description', raw.description, COMMUNITY_LIMITS.description, 20));
  add(textProblem('brief', raw.brief, COMMUNITY_LIMITS.brief, 20));
  if (!COMMUNITY_KINDS.includes(raw.kind as CommunityKind)) p.push(`kind: one of ${COMMUNITY_KINDS.join(', ')}`);
  if (!Array.isArray(raw.tags) || raw.tags.length > COMMUNITY_LIMITS.tags) p.push(`tags: a list of at most ${COMMUNITY_LIMITS.tags}`);
  else for (const t of raw.tags) if (typeof t !== 'string' || t.length > COMMUNITY_LIMITS.tag || !/^[\p{Ll}\p{Lo}\d]+(?:[ -][\p{Ll}\p{Lo}\d]+)*$/u.test(t)) p.push(`tags: ${JSON.stringify(t)} isn't a short lower-case tag`);
  if (!Number.isSafeInteger(raw.creatorId) || (raw.creatorId as number) <= 0) p.push("creatorId: the number of the creator's GitHub account");
  if (raw.licence !== licence) p.push(`licence: must be ${licence}`);
  if (!realDate(raw.submitted)) p.push('submitted: a date as YYYY-MM-DD');
  const lineage = normaliseLineage(raw.lineage);
  if (raw.lineage !== undefined && (!Array.isArray(raw.lineage) || lineage.length !== raw.lineage.length)) p.push('lineage: a list of the designs it was remixed from, each with an id and a title');
  if (raw.answers !== undefined && (!Number.isSafeInteger(raw.answers) || (raw.answers as number) <= 0)) p.push('answers: the number of the brief\'s issue, such as 401');
  if (raw.critique !== undefined && typeof raw.critique !== 'boolean') p.push('critique: true to ask for critique, or leave it out');
  const critic = readCritic(raw.critic);
  if (raw.critic !== undefined && !critic) p.push('critic: { "verdict": "ship", "polish" or "rework", "fixes": [up to 5 short texts] }');
  if (raw.critic !== undefined && raw.critique !== true) p.push('critic: only with "critique": true');
  if (raw.designSystem !== undefined && (typeof raw.designSystem !== 'string' || !/^[a-z0-9][a-z0-9:._-]{0,80}$/.test(raw.designSystem))) p.push('designSystem: the id of the design system it uses, such as editorial-mono or community-ds:night-market');
  if (p.length) return { ok: false, problems: p };
  const r = raw as unknown as CommunityDesignRecord;
  return { ok: true, value: { title: r.title.trim(), description: r.description.trim(), kind: r.kind, tags: [...new Set(r.tags)], creatorId: r.creatorId, licence: r.licence, brief: r.brief.trim(), submitted: r.submitted, ...(lineage.length ? { lineage } : {}), ...(r.answers !== undefined ? { answers: r.answers } : {}), ...(r.critique ? { critique: true } : {}), ...(critic ? { critic } : {}), ...(r.designSystem ? { designSystem: r.designSystem } : {}) } };
}

export function readDesignSystemRecord(raw: unknown, licence: string = COMMUNITY_LICENCE): Read<CommunityDesignSystemRecord> {
  if (!isDict(raw)) return { ok: false, problems: ['must be a JSON object'] };
  const p = unknownFields(raw, ['title', 'description', 'tags', 'creatorId', 'licence', 'submitted']);
  const add = (problem: string | undefined): void => void (problem && p.push(problem));
  add(textProblem('title', raw.title, COMMUNITY_LIMITS.title));
  add(textProblem('description', raw.description, COMMUNITY_LIMITS.description, 20));
  if (!Array.isArray(raw.tags) || raw.tags.length > COMMUNITY_LIMITS.tags) p.push(`tags: a list of at most ${COMMUNITY_LIMITS.tags}`);
  else for (const t of raw.tags) if (typeof t !== 'string' || t.length > COMMUNITY_LIMITS.tag || !/^[\p{Ll}\p{Lo}\d]+(?:[ -][\p{Ll}\p{Lo}\d]+)*$/u.test(t)) p.push(`tags: ${JSON.stringify(t)} isn't a short lower-case tag`);
  if (!Number.isSafeInteger(raw.creatorId) || (raw.creatorId as number) <= 0) p.push("creatorId: the number of the creator's GitHub account");
  if (raw.licence !== licence) p.push(`licence: must be ${licence}`);
  if (!realDate(raw.submitted)) p.push('submitted: a date as YYYY-MM-DD');
  if (p.length) return { ok: false, problems: p };
  const r = raw as unknown as CommunityDesignSystemRecord;
  return { ok: true, value: { title: r.title.trim(), description: r.description.trim(), tags: [...new Set(r.tags)], creatorId: r.creatorId, licence: r.licence, submitted: r.submitted } };
}

const VERDICTS = ['ship', 'polish', 'rework'] as const;

/** A critic's verdict as a design record keeps it: the verdict and at most five fixes of up to 300 characters. */
export function readCritic(raw: unknown): CommunityDesignRecord['critic'] | undefined {
  if (!isDict(raw) || !VERDICTS.includes(raw.verdict as (typeof VERDICTS)[number])) return undefined;
  if (raw.fixes !== undefined && (!Array.isArray(raw.fixes) || raw.fixes.length > 5 || raw.fixes.some((f) => typeof f !== 'string' || !f.trim() || f.length > 300))) return undefined;
  return { verdict: raw.verdict as (typeof VERDICTS)[number], fixes: ((raw.fixes as string[] | undefined) ?? []).map((f) => f.trim()) };
}

/** An address a creator's page may link to. */
function linkProblem(field: string, v: unknown): string | undefined {
  const text = textProblem(field, v, CREATOR_LIMITS.url);
  if (text) return text;
  try {
    const url = new URL(v as string);
    if (url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.')) return undefined;
  } catch {
    // Not an address.
  }
  return `${field}: a full address that starts with https://`;
}

/** A list of the creator's designs, by folder name. */
function designListProblem(field: string, v: unknown, min: number, max: number): string | undefined {
  if (Array.isArray(v) && v.length >= min && v.length <= max && v.every((s) => typeof s === 'string' && isCommunitySlug(s)) && new Set(v).size === v.length) return undefined;
  return `${field}: a list of ${min > 1 ? `${min} to` : 'at most'} ${max} of your designs, each once, by folder name`;
}

function collectionProblems(v: unknown): string[] {
  if (!Array.isArray(v) || v.length > CREATOR_LIMITS.collections) return [`collections: a list of at most ${CREATOR_LIMITS.collections}`];
  const seen = new Set<unknown>();
  return v.flatMap((c, i) => {
    if (!isDict(c)) return [`collections: entry ${i + 1} must be an object`];
    const at = `collections: ${typeof c.slug === 'string' && c.slug ? c.slug.slice(0, 60) : `entry ${i + 1}`}`;
    const p = unknownFields(c, ['slug', 'title', 'about', 'designs']);
    if (typeof c.slug !== 'string' || c.slug.length > CREATOR_LIMITS.collectionSlug || !SLUG.test(c.slug)) p.push(`slug: lower-case letters, digits and single dashes, at most ${CREATOR_LIMITS.collectionSlug}`);
    else if (c.slug === 'view') p.push('slug: "view" is the address of the slide view, so pick another');
    else if (seen.has(c.slug)) p.push('slug: used twice');
    seen.add(c.slug);
    p.push(...[textProblem('title', c.title, CREATOR_LIMITS.collectionTitle), c.about === undefined ? undefined : textProblem('about', c.about, CREATOR_LIMITS.about), designListProblem('designs', c.designs, 2, CREATOR_LIMITS.collectionDesigns)].filter((x): x is string => !!x));
    return p.map((x) => `${at}: ${x}`);
  });
}

export function readCreatorRecord(raw: unknown): Read<CommunityCreatorRecord> {
  if (!isDict(raw)) return { ok: false, problems: ['must be a JSON object'] };
  const p = unknownFields(raw, ['slug', 'login', 'name', 'bio', 'website', 'links', 'availableForWork', 'pinned', 'collections', 'hide']);
  if (typeof raw.slug !== 'string' || raw.slug.length > 39 || !SLUG.test(raw.slug)) p.push('slug: lower-case letters, digits and single dashes');
  if (typeof raw.login !== 'string' || !LOGIN.test(raw.login)) p.push('login: a GitHub username');
  const add = (problem: string | undefined): void => void (problem && p.push(problem));
  add(textProblem('name', raw.name, COMMUNITY_LIMITS.name));
  if (raw.bio !== undefined) add(textProblem('bio', raw.bio, CREATOR_LIMITS.bio));
  if (raw.website !== undefined) add(linkProblem('website', raw.website));
  if (raw.links !== undefined) {
    if (!Array.isArray(raw.links) || raw.links.length > CREATOR_LIMITS.links) p.push(`links: a list of at most ${CREATOR_LIMITS.links}`);
    else
      for (const [i, l] of raw.links.entries()) {
        if (!isDict(l)) p.push(`links: entry ${i + 1} must be { "label", "url" }`);
        else for (const x of [...unknownFields(l, ['label', 'url']), textProblem('label', l.label, CREATOR_LIMITS.label), linkProblem('url', l.url)]) if (x) p.push(`links: entry ${i + 1}: ${x}`);
      }
  }
  if (raw.availableForWork !== undefined && typeof raw.availableForWork !== 'boolean') p.push('availableForWork: true or false');
  if (raw.pinned !== undefined) add(designListProblem('pinned', raw.pinned, 0, CREATOR_LIMITS.pinned));
  if (raw.collections !== undefined) p.push(...collectionProblems(raw.collections));
  if (raw.hide !== undefined && !(Array.isArray(raw.hide) && raw.hide.every((h) => CREATOR_DETAILS.includes(h as CreatorDetail)))) p.push(`hide: a list of ${CREATOR_DETAILS.join(', ')}`);
  if (p.length) return { ok: false, problems: p };
  const r = raw as unknown as CommunityCreatorRecord;
  return {
    ok: true,
    value: {
      slug: r.slug,
      login: r.login,
      name: r.name.trim(),
      ...(r.bio ? { bio: r.bio.trim() } : {}),
      ...(r.website ? { website: r.website } : {}),
      ...(r.links?.length ? { links: r.links.map((l) => ({ label: l.label.trim(), url: l.url })) } : {}),
      ...(r.availableForWork ? { availableForWork: true } : {}),
      ...(r.pinned?.length ? { pinned: r.pinned } : {}),
      ...(r.collections?.length ? { collections: r.collections.map((c) => ({ slug: c.slug, title: c.title.trim(), ...(c.about ? { about: c.about.trim() } : {}), designs: c.designs })) } : {}),
      ...(r.hide?.length ? { hide: [...new Set(r.hide)] } : {}),
    },
  };
}

export function readLevels(raw: unknown): Read<CommunityLevels> {
  if (!isDict(raw)) return { ok: false, problems: ['must be a JSON object'] };
  const p = unknownFields(raw, ['$comment', 'featured', 'linkOnly', 'removed', 'movedLicences']);
  const slugs = (field: string): string[] => {
    const v = raw[field] ?? [];
    if (Array.isArray(v) && v.every((s) => typeof s === 'string' && isCommunitySlug(s))) return v as string[];
    p.push(`${field}: a list of design folder names`);
    return [];
  };
  const featured = Array.isArray(raw.featured ?? []) ? ((raw.featured ?? []) as unknown[]) : [];
  if (!Array.isArray(raw.featured ?? [])) p.push('featured: a list');
  for (const f of featured) {
    const slug = isDict(f) && typeof f.slug === 'string' ? f.slug : undefined;
    if (!slug || !isCommunitySlug(slug)) p.push('featured: each entry needs the design\'s folder name in "slug"');
    else if (!isDict((f as Dict).critic) || ((f as Dict).critic as Dict).verdict !== 'ship' || !realDate(((f as Dict).critic as Dict).at)) p.push(`featured: ${slug} needs the critic's verdict: "critic": { "verdict": "ship", "at": "YYYY-MM-DD" }`);
  }
  const moved = raw.movedLicences ?? {};
  if (!isDict(moved) || !Object.entries(moved).every(([k, v]) => isCommunitySlug(k) && typeof v === 'string' && /^[\w.+-]{2,40}$/.test(v))) p.push('movedLicences: design folder names with a licence each');
  const value = { featured: featured as CommunityLevels['featured'], linkOnly: slugs('linkOnly'), removed: slugs('removed'), movedLicences: moved as Record<string, string> };
  const all = [...value.featured.map((f) => (isDict(f) ? f.slug : '')), ...value.linkOnly, ...value.removed];
  for (const slug of new Set(all.filter((s, i) => all.indexOf(s) !== i))) p.push(`${slug}: in more than one level`);
  return p.length ? { ok: false, problems: p } : { ok: true, value };
}

/** A design's level; undefined when it's removed. `errors` are the kit's check errors. */
export function communityLevel(slug: string, levels: CommunityLevels, errors: number): CommunityLevel | undefined {
  if (levels.removed.includes(slug)) return undefined;
  if (errors > 0 || levels.linkOnly.includes(slug)) return 'link-only';
  return levels.featured.some((f) => f.slug === slug) ? 'featured' : 'listed';
}
