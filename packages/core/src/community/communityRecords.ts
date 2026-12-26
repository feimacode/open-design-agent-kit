// The records of the community folder (openspec add-community-designs): what a
// design and its creator say about themselves, and the levels maintainers give.
// Everything here is written by other people, so every field is checked and an
// unknown one is an error, not ignored. CI, the gallery build and the share tool
// read the folder through this file.
import { normaliseLineage, type LineageEntry } from '../workspace/lineage';

export const COMMUNITY_PREFIX = 'community:';
export const COMMUNITY_LICENCE = 'CC-BY-4.0';
export const COMMUNITY_LIMITS = { title: 80, description: 300, brief: 500, tags: 8, tag: 24, name: 60, pictures: 400 * 1024, total: 1024 * 1024 } as const;

/** What a community design can be; the gallery's types use the same names. */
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
}

export interface CommunityCreatorRecord {
  /** The creator's address in the gallery, which outlives a changed username. */
  slug: string;
  login: string;
  name: string;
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
  const p = unknownFields(raw, ['title', 'description', 'kind', 'tags', 'creatorId', 'licence', 'brief', 'submitted', 'lineage']);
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
  if (p.length) return { ok: false, problems: p };
  const r = raw as unknown as CommunityDesignRecord;
  return { ok: true, value: { title: r.title.trim(), description: r.description.trim(), kind: r.kind, tags: [...new Set(r.tags)], creatorId: r.creatorId, licence: r.licence, brief: r.brief.trim(), submitted: r.submitted, ...(lineage.length ? { lineage } : {}) } };
}

export function readCreatorRecord(raw: unknown): Read<CommunityCreatorRecord> {
  if (!isDict(raw)) return { ok: false, problems: ['must be a JSON object'] };
  const p = unknownFields(raw, ['slug', 'login', 'name']);
  if (typeof raw.slug !== 'string' || raw.slug.length > 39 || !SLUG.test(raw.slug)) p.push('slug: lower-case letters, digits and single dashes');
  if (typeof raw.login !== 'string' || !LOGIN.test(raw.login)) p.push('login: a GitHub username');
  const name = textProblem('name', raw.name, COMMUNITY_LIMITS.name);
  if (name) p.push(name);
  if (p.length) return { ok: false, problems: p };
  const r = raw as unknown as CommunityCreatorRecord;
  return { ok: true, value: { slug: r.slug, login: r.login, name: r.name.trim() } };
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
