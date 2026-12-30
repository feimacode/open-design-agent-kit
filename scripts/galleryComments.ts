// Comments, reactions and critique requests on gallery pages (openspec
// add-gallery-feedback), stored in GitHub Discussions of a separate repository
// through giscus. Nothing loads from giscus or GitHub until a visitor chooses
// "Show comments". Each page's discussion is found by the design's or creator's
// id, not by the page's address, so a renamed page keeps it.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import type { CommunityDesignRecord } from '../packages/core/src/community/communityRecords';
import type { CritiqueVerdict } from '../packages/core/src/workspace/critiqueTypes';

export interface CommentsConfig {
  /** owner/name of the repository whose Discussions hold the comments. */
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  /** Show comments before the gallery is live, to try them out. */
  beforeLive: boolean;
}

/** gallery/comments.json, or undefined until a maintainer has filled in the giscus ids. */
export async function loadComments(file: string): Promise<CommentsConfig | undefined> {
  try {
    const raw = JSON.parse(await fs.readFile(file, 'utf8')) as Partial<CommentsConfig>;
    const ok = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
    if (!ok(raw.repo) || !/^[\w.-]+\/[\w.-]+$/.test(raw.repo) || !ok(raw.repoId) || !ok(raw.category) || !ok(raw.categoryId)) return undefined;
    return { repo: raw.repo, repoId: raw.repoId, category: raw.category, categoryId: raw.categoryId, beforeLive: raw.beforeLive === true };
  } catch {
    return undefined;
  }
}

/** Whether this build shows comments: set up, and the gallery live (or asked for before). */
export const showComments = (cfg: CommentsConfig | undefined, live: boolean): cfg is CommentsConfig => !!cfg && (live || cfg.beforeLive);

/** A design's or creator's discussion title: its id, which outlives its page address. */
export const discussionTerm = {
  design: (id: string): string => id,
  creator: (githubId: number): string => `creator:${githubId}`,
};

/** The hash giscus looks for in a discussion's body in strict mode, so "community:a" never finds "community:ab". */
export const termHash = (term: string): string => createHash('sha1').update(term).digest('hex');

const attr = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The comments section: a button, and what showing comments shares with whom. */
export function commentsSection(cfg: CommentsConfig, term: string, opts: { critique?: boolean; whose?: string } = {}): string {
  const lede = opts.critique
    ? `<p><strong>${opts.whose ? attr(opts.whose) : 'The creator'} asks for critique.</strong> Say what works and what you would change, kindly and specifically. The first comment is the design critic's verdict.</p>`
    : '<p>Say what you like, or what you made from it.</p>';
  return `<section class="comments" id="comments"><h2>Comments</h2>${lede}
<button type="button" class="btn secondary" data-comments data-repo="${attr(cfg.repo)}" data-repo-id="${attr(cfg.repoId)}" data-category="${attr(cfg.category)}" data-category-id="${attr(cfg.categoryId)}" data-term="${attr(term)}">Show comments</button>
<p class="note">Comments are <a href="https://github.com/${attr(cfg.repo)}/discussions">GitHub Discussions</a>, shown by <a href="https://giscus.app/">giscus</a>. Nothing loads from either until you choose Show comments; then they see your visit as any website does. Reading needs no account; to comment or react you sign in with GitHub, and giscus posts as you.</p>
<div class="giscus"></div></section>`;
}

/** Loads giscus into the section after the click, and only then. */
export const COMMENTS_JS = `(function(){var b=document.querySelector('[data-comments]');if(!b)return;b.addEventListener('click',function(){var s=document.createElement('script');s.src='https://giscus.app/client.js';s.async=true;s.crossOrigin='anonymous';var d=b.dataset,a={repo:d.repo,'repo-id':d.repoId,category:d.category,'category-id':d.categoryId,mapping:'specific',term:d.term,strict:'1','reactions-enabled':'1','emit-metadata':'0','input-position':'top',theme:'preferred_color_scheme',lang:'en',loading:'eager'};for(var k in a)s.setAttribute('data-'+k,a[k]);b.closest('.comments').querySelector('.giscus').appendChild(s);b.remove()})})();`;

export type CriticVerdict = NonNullable<CommunityDesignRecord['critic']>;

const VERDICT_WORDS: Record<CritiqueVerdict, string> = { ship: 'Ship: ready as it is.', polish: 'Polish: good, with a few fixes.', rework: 'Rework: the idea needs another pass.' };

/** The first post of a design's critique discussion. Its last line is the hash giscus finds it by. */
export function critiqueDiscussionBody(d: { id: string; title: string; page: string; creator: string; critic?: CriticVerdict; checkErrors?: string[] }): string {
  const plain = (s: string): string => s.replace(/[<>[\]]/g, '');
  const critic = d.critic
    ? [`**The design critic's verdict:** ${VERDICT_WORDS[d.critic.verdict]}`, ...(d.critic.fixes.length ? ['', 'Its fixes:', '', ...d.critic.fixes.map((f) => `- ${plain(f)}`)] : [])]
    : ["The creator's copy of Feima Design didn't send a critic's verdict with this design."];
  const check = d.checkErrors === undefined ? [] : ['', d.checkErrors.length ? `**The gallery's design check** found ${d.checkErrors.length} thing${d.checkErrors.length === 1 ? '' : 's'} to fix:` : "**The gallery's design check** found nothing to fix.", ...(d.checkErrors.length ? ['', ...d.checkErrors.slice(0, 10).map((e) => `- ${plain(e)}`)] : [])];
  return [
    `**[${plain(d.title)}](${d.page})** by ${plain(d.creator)}. The creator asks for critique.`,
    '',
    ...critic,
    ...check,
    '',
    'Others: add your own critique below. What works, what you would change, and why. Be kind and specific; a maintainer hides anything unkind.',
    '',
    `<!-- sha1: ${termHash(d.id)} -->`,
  ].join('\n');
}
