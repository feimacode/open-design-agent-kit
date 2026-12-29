// The gallery's briefs: the issues labelled "gallery designs wanted", read at
// build into wanted.json and shown on the Wanted page (openspec
// add-gallery-wanted-page). Issues stay the store: a maintainer writes a brief
// as an issue and closes it when the gallery has enough takes.
import { COMMUNITY_KINDS, WANTED_LABEL, type CommunityKind } from '../packages/core/src/community/communityRecords';

export interface WantedBrief {
  number: number;
  title: string;
  /** What the brief asks for, in a sentence or two. */
  want: string;
  /** The brief's own "prompt to start from", when it has one. */
  prompt?: string;
  kind?: CommunityKind;
  url: string;
  open: boolean;
  /** YYYY-MM-DD, for a closed brief. */
  closed?: string;
}

export interface WantedFile {
  version: 1;
  /** When the issues were read, as an ISO time. */
  read: string;
  briefs: WantedBrief[];
}

/** The parts of an issue from GitHub's REST API that a brief needs. */
export interface BriefIssue {
  number: number;
  title: string;
  body?: string | null;
  state: string;
  html_url: string;
  closed_at?: string | null;
  labels?: Array<string | { name?: string }>;
  pull_request?: unknown;
}

type Get = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface GitHubAccess {
  repo: string;
  token?: string;
  get?: Get;
}

const plain = (md: string): string =>
  md
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const short = (text: string, max: number): string => (text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`);

export const hasWantedLabel = (issue: Pick<BriefIssue, 'labels'>): boolean => (issue.labels ?? []).some((l) => (typeof l === 'string' ? l : l.name) === WANTED_LABEL);

/** A brief as the page shows it, from the way our briefs are written: "What we'd love to see", a prompt in a quote, and the kind for design.json. */
export function briefFromIssue(issue: BriefIssue): WantedBrief {
  const body = (issue.body ?? '').replace(/\r\n/g, '\n').split(/\n---\n/)[0];
  const love = /\*\*What we'd love to see:?\*\*:?\s*([^\n]+(?:\n(?!\n)[^\n]+)*)/i.exec(body)?.[1];
  const first = body.split(/\n\n+/).find((p) => p.trim() && !p.trim().startsWith('#') && !p.trim().startsWith('>'));
  const after = body.split(/\*\*A prompt to start from\*\*/i)[1];
  const quote = after ? /(?:^|\n)((?:>[^\n]*(?:\n|$))+)/.exec(after)?.[1] : undefined;
  const prompt = quote ? quote.replace(/^> ?/gm, '').replace(/\s+/g, ' ').trim() : undefined;
  const kind = /"kind":\s*"([a-z]+)"/.exec(body)?.[1] as CommunityKind | undefined;
  return {
    number: issue.number,
    title: issue.title.replace(/^design wanted:\s*/i, '').replace(/^./, (c) => c.toUpperCase()).trim(),
    want: short(plain(love ?? first ?? ''), 400).replace(/^./, (c) => c.toUpperCase()),
    ...(prompt ? { prompt: short(prompt, 1200) } : {}),
    ...(kind && COMMUNITY_KINDS.includes(kind) ? { kind } : {}),
    url: issue.html_url,
    open: issue.state === 'open',
    ...(issue.state !== 'open' && issue.closed_at ? { closed: issue.closed_at.slice(0, 10) } : {}),
  };
}

function headers(token: string | undefined): Record<string, string> {
  return { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'feima-design-gallery', ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

/** Every issue with the label, open and closed, oldest brief first. */
export async function readWantedIssues(access: GitHubAccess): Promise<WantedBrief[]> {
  const get = access.get ?? (fetch as unknown as Get);
  const briefs: WantedBrief[] = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://api.github.com/repos/${access.repo}/issues?labels=${encodeURIComponent(WANTED_LABEL)}&state=all&per_page=100&page=${page}`;
    const res = await get(url, { headers: headers(access.token) });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for the briefs`);
    const issues = (await res.json()) as BriefIssue[];
    briefs.push(...issues.filter((i) => !i.pull_request && hasWantedLabel(i)).map(briefFromIssue));
    if (issues.length < 100) break;
  }
  return briefs.sort((a, b) => a.number - b.number);
}

/**
 * The briefs for this build. When GitHub can't be read, the last published wanted.json stands, and
 * the page says when it was read; with neither, the page has no briefs and says so.
 */
export async function loadWanted(access: GitHubAccess & { previous?: string; now?: Date }): Promise<{ file: WantedFile; stale?: string }> {
  try {
    return { file: { version: 1, read: (access.now ?? new Date()).toISOString(), briefs: await readWantedIssues(access) } };
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    if (access.previous) {
      try {
        const res = await (access.get ?? (fetch as unknown as Get))(access.previous, { headers: { 'user-agent': 'feima-design-gallery' } });
        const last = res.ok ? ((await res.json()) as WantedFile) : undefined;
        if (last?.version === 1 && Array.isArray(last.briefs)) return { file: last, stale: why };
      } catch {
        // Fall through: no briefs this time.
      }
    }
    return { file: { version: 1, read: '', briefs: [] }, stale: why };
  }
}

/**
 * Why `answers` can't name this issue, or undefined when it is a brief. 'unread' when GitHub
 * couldn't be asked, which the check reports without failing.
 */
export async function briefProblem(n: number, access: GitHubAccess): Promise<string | undefined | 'unread'> {
  const get = access.get ?? (fetch as unknown as Get);
  let res: Awaited<ReturnType<Get>>;
  try {
    res = await get(`https://api.github.com/repos/${access.repo}/issues/${n}`, { headers: headers(access.token) });
  } catch {
    return 'unread';
  }
  if (res.status === 404 || res.status === 410) return `answers: there is no issue #${n}`;
  if (!res.ok) return 'unread';
  const issue = (await res.json()) as BriefIssue;
  if (issue.pull_request) return `answers: #${n} is a pull request, not a brief`;
  if (!hasWantedLabel(issue)) return `answers: issue #${n} isn't a gallery brief (it has no "${WANTED_LABEL}" label)`;
  return undefined;
}

/** What "Make this with your assistant" copies: the brief's own prompt, and how to send the result in. */
export function briefPrompt(b: WantedBrief): string {
  const ask = b.prompt ?? `Design ${b.title.replace(/^./, (c) => c.toLowerCase())}. ${b.want}`;
  return `${ask}\n\nIt's for the Feima Design gallery brief #${b.number} (${b.url}). Make it my own take. When it's ready, preview it for the gallery, then share it there as an answer to brief #${b.number}.`;
}
