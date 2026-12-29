// How a creator's work travels (openspec add-creator-reach): the published
// remixes of a design, Atom feeds to follow a creator or the gallery, and
// credit back on GitHub (the README strip and the release notes). All of it is
// built from the repository; nothing is counted on a server.
import { execFileSync } from 'node:child_process';
import type { LineageEntry } from '../packages/core/src/workspace/lineage';

// ── Remixes of a design ───────────────────────────────────────────────────

/** A published design and the chain it was remixed from, oldest first. */
export interface Remixable {
  id: string;
  lineage?: readonly LineageEntry[];
}

export interface RemixNode {
  id: string;
  children: RemixNode[];
}

/**
 * The published remixes of `rootId` as a tree: each one sits under the nearest design of its
 * chain that is itself a published remix of the root, so a remix of a remix sits under its parent.
 */
export function remixTree(rootId: string, designs: readonly Remixable[]): RemixNode[] {
  const family = new Map(designs.filter((d) => d.id !== rootId && d.lineage?.some((l) => l.id === rootId)).map((d) => [d.id, d]));
  const nodes = new Map([...family.keys()].map((id) => [id, { id, children: [] as RemixNode[] }]));
  const top: RemixNode[] = [];
  for (const [id, d] of family) {
    const chain = d.lineage!.map((l) => l.id);
    const after = chain.slice(chain.lastIndexOf(rootId) + 1);
    const parent = [...after].reverse().find((p) => p !== id && nodes.has(p));
    (parent ? nodes.get(parent)!.children : top).push(nodes.get(id)!);
  }
  return top;
}

export const remixCount = (tree: readonly RemixNode[]): number => tree.reduce((n, t) => n + 1 + remixCount(t.children), 0);

// ── Feeds ─────────────────────────────────────────────────────────────────

export interface FeedEntry {
  /** Stays the same for the life of the design, whatever its address. */
  id: string;
  title: string;
  summary: string;
  url: string;
  /** YYYY-MM-DD. */
  published: string;
  updated: string;
  author: { name: string; url: string };
  picture?: string;
}

export interface Feed {
  id: string;
  title: string;
  subtitle: string;
  /** The page the feed follows. */
  url: string;
  /** The feed's own address. */
  self: string;
  entries: FeedEntry[];
}

const xml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stamp = (day: string): string => `${day}T00:00:00Z`;

/** A design's id in every feed: a tag URI, so moving the gallery keeps readers from seeing it again as new. */
export const feedId = (rel: string): string => `tag:gallery.feimacode.com,2026:${rel}`;

/** At most this many entries per feed, newest first. */
export const FEED_MAX = 50;

/** An Atom 1.0 feed (RFC 4287), newest first. */
export function atomFeed(feed: Feed): string {
  const entries = [...feed.entries].sort((a, b) => b.updated.localeCompare(a.updated) || b.published.localeCompare(a.published)).slice(0, FEED_MAX);
  const updated = entries[0]?.updated ?? '2026-12-26';
  const entry = (e: FeedEntry): string => `  <entry>
    <id>${xml(e.id)}</id>
    <title>${xml(e.title)}</title>
    <link rel="alternate" type="text/html" href="${xml(e.url)}"/>
    <published>${stamp(e.published)}</published>
    <updated>${stamp(e.updated)}</updated>
    <author><name>${xml(e.author.name)}</name><uri>${xml(e.author.url)}</uri></author>
    <summary type="html">${xml(`${e.picture ? `<p><img src="${xml(e.picture)}" alt=""></p>` : ''}<p>${xml(e.summary)}</p>`)}</summary>
  </entry>`;
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${xml(feed.id)}</id>
  <title>${xml(feed.title)}</title>
  <subtitle>${xml(feed.subtitle)}</subtitle>
  <link rel="alternate" type="text/html" href="${xml(feed.url)}"/>
  <link rel="self" type="application/atom+xml" href="${xml(feed.self)}"/>
  <updated>${stamp(updated)}</updated>
  <generator uri="https://github.com/feimacode/open-design-agent-kit">Feima Design gallery</generator>
${entries.map(entry).join('\n')}
</feed>
`;
}

/**
 * The day a design's files last changed, from the merges into the branch; `submitted` when the
 * only change is the one that added it (a design moved in keeps its own date), or git has nothing,
 * such as a clone without history. Featuring a design changes levels.json, not its folder, so it
 * doesn't count.
 */
export function lastChanged(root: string, folder: string, submitted: string): string {
  try {
    const days = execFileSync('git', ['-C', root, 'log', '--first-parent', '--format=%cs', '--', folder], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n')
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
    return days.length > 1 && days[0] > submitted ? days[0] : submitted;
  } catch {
    return submitted;
  }
}

// ── Credit on GitHub ──────────────────────────────────────────────────────

/** A creator as GitHub credit names them, with the day their first listed design was shared. */
export interface CreditedCreator {
  githubId: number;
  login: string;
  name: string;
  page: string;
  first: string;
  designs: number;
}

export const STRIP_START = '<!-- community-creators:start -->';
export const STRIP_END = '<!-- community-creators:end -->';
export const STRIP_MAX = 12;

/** The README's "Made by the community" strip: the newest creators' avatars, each linked to their gallery page. */
export function creditStrip(creators: readonly CreditedCreator[], gallery: string): string {
  const newest = [...creators].sort((a, b) => b.first.localeCompare(a.first) || a.login.localeCompare(b.login)).slice(0, STRIP_MAX);
  if (!newest.length) return `No community designs yet. [Yours could be the first](docs/guides/create-for-the-gallery.md).`;
  const faces = newest.map((c) => `<a href="${xml(c.page)}" title="${xml(c.name)}"><img src="https://avatars.githubusercontent.com/u/${c.githubId}?s=96&v=4" width="48" height="48" alt="${xml(c.name)}"></a>`).join(' ');
  const newestOnly = creators.length > newest.length ? `; these are the newest ${newest.length}` : '';
  return `${faces}\n\n${creators.length} ${creators.length === 1 ? 'person has' : 'people have'} shared designs in the [gallery](${gallery})${newestOnly}. See [every creator](${gallery}creators/).`;
}

/** `text` with what lies between the markers replaced; unchanged when either marker is missing. */
export function replaceBetween(text: string, inner: string, start = STRIP_START, end = STRIP_END): string {
  const a = text.indexOf(start);
  const b = text.indexOf(end, a + start.length);
  if (a < 0 || b < 0) return text;
  return `${text.slice(0, a + start.length)}\n${inner.trim()}\n${text.slice(b)}`;
}

/** The release notes' credit: the creators whose designs were listed after `since` (YYYY-MM-DD). */
export function releaseCredit(creators: ReadonlyArray<CreditedCreator & { listed: string[] }>, since: string): string {
  const fresh = creators
    .map((c) => ({ ...c, listed: c.listed.filter((d) => d > since) }))
    .filter((c) => c.listed.length)
    .sort((a, b) => a.login.localeCompare(b.login));
  if (!fresh.length) return '';
  // A name is the creator's own words: nothing in it may become a link or markup in the notes.
  const names = fresh.map((c) => `[${c.name.replace(/[[\]()<>*_`\\]/g, '').trim() || c.login}](${c.page}) (@${c.login}, ${c.listed.length === 1 ? 'one design' : `${c.listed.length} designs`})`);
  return `### Made by the community\n\nThanks to ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`} for the designs they shared in the gallery since the last release.`;
}
