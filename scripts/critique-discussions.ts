#!/usr/bin/env tsx
// Opens a critique discussion for each listed community design that asks for
// critique (openspec add-gallery-feedback), in the gallery's discussions
// repository, with the design critic's verdict as its first post. giscus then
// shows it under the design. Run by gallery-critique.yml after a merge into dev.
//
//   GALLERY_DISCUSSIONS_TOKEN=… tsx scripts/critique-discussions.ts [--dry-run]
//
// The token may create discussions in that repository only. Without it, or
// before gallery/comments.json has the giscus ids, it says so and does nothing.
import * as path from 'node:path';
import { readCommunityFolder } from '../packages/core/src/community/communityFolder';
import { critiqueDiscussionBody, discussionTerm, loadComments, type CommentsConfig } from './galleryComments';

const ROOT = path.resolve(__dirname, '..');
const GALLERY = 'https://gallery.feimacode.com/';

type Post = (query: string, variables: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** GitHub's GraphQL API, which is the only one that creates discussions. */
export function graphql(token: string, get: typeof fetch = fetch): Post {
  return async (query, variables) => {
    const res = await get('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'feima-design-gallery' }, body: JSON.stringify({ query, variables }) });
    const json = (await res.json()) as { data?: Record<string, unknown>; errors?: Array<{ message: string }> };
    if (!res.ok || json.errors?.length) throw new Error(`GitHub: ${json.errors?.map((e) => e.message).join('; ') ?? res.status}`);
    return json.data ?? {};
  };
}

/** The titles of every discussion in the category. */
export async function discussionTitles(post: Post, cfg: CommentsConfig): Promise<Set<string>> {
  const [owner, name] = cfg.repo.split('/');
  const titles = new Set<string>();
  let after: string | null = null;
  for (let i = 0; i < 50; i++) {
    const data = (await post('query($owner:String!,$name:String!,$category:ID!,$after:String){repository(owner:$owner,name:$name){discussions(first:100,after:$after,categoryId:$category){pageInfo{hasNextPage endCursor} nodes{title}}}}', { owner, name, category: cfg.categoryId, after })) as {
      repository: { discussions: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: Array<{ title: string }> } };
    };
    for (const n of data.repository.discussions.nodes) titles.add(n.title);
    if (!data.repository.discussions.pageInfo.hasNextPage) break;
    after = data.repository.discussions.pageInfo.endCursor;
  }
  return titles;
}

/** Opens the missing critique discussions; returns the ids it opened them for. */
export async function openCritiqueDiscussions(root: string, cfg: CommentsConfig, post: Post | undefined): Promise<string[]> {
  const folder = await readCommunityFolder(path.join(root, 'community'));
  const asking = folder.designs.filter((d) => d.record.critique && !folder.levels.linkOnly.includes(d.slug) && !folder.levels.removed.includes(d.slug));
  if (!asking.length) return [];
  const have = post ? await discussionTitles(post, cfg) : new Set<string>();
  const opened: string[] = [];
  for (const d of asking) {
    const term = discussionTerm.design(d.id);
    if (have.has(term)) continue;
    const body = critiqueDiscussionBody({ id: term, title: d.record.title, page: `${GALLERY}community/${d.slug}/`, creator: d.creator.name, ...(d.record.critic ? { critic: d.record.critic } : {}) });
    if (post) await post('mutation($input:CreateDiscussionInput!){createDiscussion(input:$input){discussion{url}}}', { input: { repositoryId: cfg.repoId, categoryId: cfg.categoryId, title: term, body } });
    opened.push(term);
  }
  return opened;
}

if (require.main === module) {
  (async () => {
    const dry = process.argv.includes('--dry-run');
    const cfg = await loadComments(path.join(ROOT, 'gallery/comments.json'));
    if (!cfg) return console.log('gallery/comments.json has no giscus ids yet, so there is nowhere to post.');
    const token = process.env.GALLERY_DISCUSSIONS_TOKEN;
    if (!token && !dry) return console.log('::notice::GALLERY_DISCUSSIONS_TOKEN is not set, so no critique discussions were opened.');
    const opened = await openCritiqueDiscussions(ROOT, cfg, dry ? undefined : graphql(token!));
    console.log(opened.length ? `${dry ? 'Would open' : 'Opened'} critique discussions for ${opened.join(', ')}.` : 'Every design that asks for critique has its discussion.');
  })().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
