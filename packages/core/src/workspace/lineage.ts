// Remix credit (openspec add-remix-credit): the designs an artifact was remixed
// from, oldest first, in `metadata.lineage`. Every remix path, export and import
// reads and writes the chain through here. Records can come from other people
// (a community design, an imported page), so everything read is checked.
import { parseHtmlTags } from '../export/htmlReferences';

export interface LineageCreator {
  /** GitHub's numeric account id, which outlives a changed username. */
  githubId?: number;
  login: string;
}

/** One design in the chain. */
export interface LineageEntry {
  /** The catalogue id, e.g. `od:image:gallery-poster-gig-night`. */
  id: string;
  title: string;
  /** A community design's creator; absent for the kit's own examples. */
  creator?: LineageCreator;
  licence?: string;
  /** The design's gallery page when the remix was made, while the gallery was live. Links are never built from it. */
  url?: string;
}

/** A design in the catalogue, with the chain it carries itself. */
export interface RemixSource extends LineageEntry {
  lineage?: LineageEntry[];
}

/** Looks a design up in the catalogue; `url` is its gallery page, only while the gallery is live. */
export type RemixSourceLookup = (id: string) => Promise<RemixSource | undefined>;

export const MAX_LINEAGE = 20;
const MAX_TITLE = 120;
const MAX_LICENCE = 60;
const ID = /^[a-z0-9][\w:.-]{0,159}$/i;
const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i;

type Dict = Record<string, unknown>;

function dict(value: unknown): Dict | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Dict) : undefined;
}

function line(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return undefined;
  const chars = [...text];
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : text;
}

function readCreator(value: unknown): LineageCreator | undefined {
  const c = dict(value);
  if (!c || typeof c.login !== 'string' || !LOGIN.test(c.login)) return undefined;
  const githubId = Number(c.githubId);
  return { ...(Number.isSafeInteger(githubId) && githubId > 0 ? { githubId } : {}), login: c.login };
}

function readEntry(value: unknown): LineageEntry | undefined {
  const e = dict(value);
  if (!e || typeof e.id !== 'string' || !ID.test(e.id)) return undefined;
  const title = line(e.title, MAX_TITLE);
  if (!title) return undefined;
  const creator = readCreator(e.creator);
  const licence = line(e.licence, MAX_LICENCE);
  const url = typeof e.url === 'string' && /^https:\/\/\S{1,300}$/i.test(e.url) ? e.url : undefined;
  return { id: e.id, title, ...(creator ? { creator } : {}), ...(licence ? { licence } : {}), ...(url ? { url } : {}) };
}

/** At most 20: the first design, so its creator is never the one dropped, and the most recent 19. */
function cap(entries: LineageEntry[]): LineageEntry[] {
  return entries.length <= MAX_LINEAGE ? entries : [entries[0], ...entries.slice(-(MAX_LINEAGE - 1))];
}

/** A stored chain with its malformed entries left out. */
export function normaliseLineage(value: unknown): LineageEntry[] {
  if (!Array.isArray(value)) return [];
  return cap(value.map(readEntry).filter((e): e is LineageEntry => e !== undefined));
}

/** The chain stored in an artifact's metadata. */
export function readLineage(metadata: unknown): LineageEntry[] {
  return normaliseLineage(dict(metadata)?.lineage);
}

/** The chain a remix of `source` gets: the source's own, then the source. */
export function lineageForRemixOf(source: RemixSource): LineageEntry[] {
  const entry = readEntry(source);
  const chain = normaliseLineage(source.lineage);
  return cap(entry ? [...chain.filter((e) => e.id !== entry.id), entry] : chain);
}

/** The metadata of a new remix. `remixedFrom` stays beside the chain for older readers. */
export function remixMetadata(skillId: string, source: RemixSource | undefined, metadata: Dict = {}): Dict {
  const rest = { ...metadata };
  delete rest.lineage;
  const lineage = source ? lineageForRemixOf(source) : [];
  return { ...rest, remixedFrom: skillId, ...(lineage.length ? { lineage } : {}) };
}

/** Copies the credit of the design `metadata` was made from, unless it has its own. */
export function carryLineage(metadata: unknown, from: unknown): Dict | undefined {
  const own = dict(metadata);
  const source = dict(from);
  if (own?.lineage !== undefined || (own?.remixedFrom !== undefined && own.remixedFrom !== source?.remixedFrom)) return own;
  if (source?.lineage === undefined && source?.remixedFrom === undefined) return own;
  return { ...own, ...(source.remixedFrom !== undefined ? { remixedFrom: source.remixedFrom } : {}), ...(source.lineage !== undefined ? { lineage: source.lineage } : {}) };
}

/** Removes the credit; only for a user who says the design is no longer based on the original. */
export function dropLineage(metadata: unknown): Dict | undefined {
  const own = dict(metadata);
  if (!own) return undefined;
  const rest = { ...own };
  delete rest.lineage;
  delete rest.remixedFrom;
  return rest;
}

/**
 * The chain to credit. A remix made before chains existed has only
 * `remixedFrom`, read as a chain of one from the catalogue. Every `url` is the
 * catalogue's answer, never the record's.
 */
export async function resolveLineage(metadata: unknown, lookup?: RemixSourceLookup): Promise<LineageEntry[]> {
  const stored = readLineage(metadata);
  if (stored.length) {
    return Promise.all(
      stored.map(async (e) => {
        const entry = { ...e };
        delete entry.url;
        const url = (await lookup?.(e.id))?.url;
        return url ? { ...entry, url } : entry;
      }),
    );
  }
  const id = dict(metadata)?.remixedFrom;
  const source = typeof id === 'string' ? await lookup?.(id) : undefined;
  return source ? lineageForRemixOf(source) : [];
}

/** Several chains as one, each design once: the pages of a flow. */
export function mergeLineages(chains: LineageEntry[][]): LineageEntry[] {
  const out = new Map<string, LineageEntry>();
  for (const e of chains.flat()) if (!out.has(e.id)) out.set(e.id, e);
  return cap([...out.values()]);
}

/** `CC-BY-4.0` as people write it. */
export function licenceName(licence: string): string {
  const cc = /^CC-(BY(?:-(?:NC|SA|ND))*)-(\d\.\d)$/i.exec(licence);
  return cc ? `CC ${cc[1].toUpperCase()} ${cc[2]}` : licence;
}

function creditFor(e: LineageEntry): string {
  return `${e.title}${e.creator ? ` by @${e.creator.login}` : ''}${e.licence ? ` (${licenceName(e.licence)})` : ''}`;
}

/** The community designs in a chain, nearest first. The kit's own examples ask for no credit. */
export function communityLineage(chain: LineageEntry[]): LineageEntry[] {
  return chain.filter((e) => e.creator).reverse();
}

/** "Based on Night Market by @ana (CC BY 4.0)", or undefined with no community design in the chain. */
export function creditLine(chain: LineageEntry[]): string | undefined {
  const community = communityLineage(chain);
  if (!community.length) return undefined;
  return `Based on ${community.map((e) => `${creditFor(e)}${e.url ? ` ${e.url}` : ''}`).join(', and on ')}`;
}

/** What the agent does with a credit line, for formats that can't carry it themselves. */
export function creditLineNote(credit: string): string {
  return `Credit line: ${credit}\nOffer it to the user for the caption or description. It isn't on the design; add it there only if they ask.`;
}

/** What a remix of a community design asks, for the remix result; undefined for the kit's own examples. */
export function remixCreditNote(source: RemixSource | undefined): string | undefined {
  const chain = source ? lineageForRemixOf(source) : [];
  const nearest = chain[chain.length - 1];
  if (!nearest?.creator) return undefined;
  return `Tell the user once: "${nearest.title}" was made by @${nearest.creator.login}${nearest.licence ? ` and is shared under ${licenceName(nearest.licence)}` : ''}. They can change it and use it, for paid work too if the licence allows, and sharing it needs credit to its creator. The kit adds that credit to web pages, and gives a line for the caption with images, PDFs, slides and videos.`;
}

function unescapeHtml(value: string | undefined): string | undefined {
  return value?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const CREDIT_META = 'feima:remixed-from';
const CREDIT_COMMENT = 'Feima Design credit.';

/** One meta tag per design and a comment a person can read, for a shared page's head. Empty without a chain. */
export function creditHeadTags(chain: LineageEntry[]): string {
  if (!chain.length) return '';
  // "--" can't be inside an HTML comment.
  const comment = chain.map((e) => `  ${escapeHtml(creditFor(e)).replace(/-(?=-)/g, '- ')}`).join('\n');
  const metas = chain.map((e) => {
    const data: Array<[string, string | undefined]> = [
      ['title', e.title],
      ['creator', e.creator?.login],
      ['creator-id', e.creator?.githubId?.toString()],
      ['licence', e.licence],
    ];
    return `<meta name="${CREDIT_META}" content="${escapeHtml(e.id)}"${data.map(([k, v]) => (v ? ` data-${k}="${escapeHtml(v)}"` : '')).join('')}>`;
  });
  return `<!-- ${CREDIT_COMMENT} Remixed from:\n${comment}\n-->\n${metas.join('\n')}`;
}

/** The chain in an exported page's head, for importing it again. */
export function lineageFromHtml(html: string): LineageEntry[] {
  const found: unknown[] = [];
  for (const tag of parseHtmlTags(html)) {
    if (tag.name !== 'meta' || tag.attrs.get('name')?.toLowerCase() !== CREDIT_META) continue;
    const login = tag.attrs.get('data-creator');
    found.push({
      id: tag.attrs.get('content'),
      title: unescapeHtml(tag.attrs.get('data-title')),
      ...(login ? { creator: { login, githubId: tag.attrs.get('data-creator-id') } } : {}),
      licence: unescapeHtml(tag.attrs.get('data-licence')),
    });
  }
  return normaliseLineage(found);
}

/** The page without credit tags from an earlier export, so a new export never doubles them. */
export function stripCreditHeadTags(html: string): string {
  return html
    .replace(new RegExp(`<!-- ${CREDIT_COMMENT.replace('.', '\\.')}[\\s\\S]*?-->\\n?`, 'g'), '')
    .replace(new RegExp(`<meta name="${CREDIT_META}"[^>]*>\\n?`, 'gi'), '');
}
