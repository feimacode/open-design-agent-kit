// Comments and critique requests in the gallery (openspec add-gallery-feedback).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { require as tsRequire } from 'tsx/cjs/api';

const root = path.resolve(import.meta.dirname, '..', '..');
const { COMMENTS_JS, commentsSection, critiqueDiscussionBody, discussionTerm, loadComments, showComments, termHash } = tsRequire(path.join(root, 'scripts/galleryComments.ts'), import.meta.url);
const { openCritiqueDiscussions } = tsRequire(path.join(root, 'scripts/critique-discussions.ts'), import.meta.url);
const { designSharing, renderExampleSpoke } = tsRequire(path.join(root, 'scripts/build-gallery.ts'), import.meta.url);
const { readDesignRecord } = tsRequire(path.join(root, 'packages/core/src/community/communityRecords.ts'), import.meta.url);
const { readIssueForm } = tsRequire(path.join(root, 'packages/core/src/community/issueSubmission.ts'), import.meta.url);

const CFG = { repo: 'feimacode/gallery-discussions', repoId: 'R_1', category: 'Gallery', categoryId: 'DIC_1', beforeLive: false };

test('comments are off until the ids are filled in and the gallery is live', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'comments-'));
  const file = path.join(dir, 'comments.json');
  await fs.writeFile(file, JSON.stringify({ ...CFG, repoId: '' }));
  assert.equal(await loadComments(file), undefined);
  await fs.writeFile(file, JSON.stringify(CFG));
  const cfg = await loadComments(file);
  assert.equal(showComments(cfg, false), false);
  assert.equal(showComments(cfg, true), true);
  assert.equal(showComments({ ...cfg, beforeLive: true }, false), true);
  assert.equal(await loadComments(path.join(dir, 'missing.json')), undefined);
  // The repository's own file ships without ids.
  assert.equal(await loadComments(path.join(root, 'gallery/comments.json')), undefined);
  await fs.rm(dir, { recursive: true, force: true });
});

test('a page loads nothing from giscus or GitHub until Show comments, and finds its discussion by id', () => {
  const html = commentsSection(CFG, discussionTerm.design('community:bike-repair-cafe'), { critique: true, whose: 'Ana <b>' });
  assert.doesNotMatch(html, /<script|<iframe|src="https:\/\/giscus/);
  assert.match(html, /data-term="community:bike-repair-cafe"/);
  assert.match(html, /Ana &lt;b&gt; asks for critique/);
  assert.match(COMMENTS_JS, /addEventListener\('click'/);
  assert.match(COMMENTS_JS, /mapping:'specific'/);
  assert.match(COMMENTS_JS, /strict:'1'/);
  assert.equal(discussionTerm.creator(42), 'creator:42');

  const item = { slug: 'bike-repair-cafe', title: 'Bike', summary: '', tags: [], swatches: [], community: { creator: 'ana', name: 'Ana', submitted: '2027-01-01' } };
  const page = (extra) => renderExampleSpoke({ sharing: designSharing(item, 'community/bike-repair-cafe/', (r) => r, true), item, id: 'community:bike-repair-cafe', sourcePath: 'x', hasPreview: true, index: false, community: { licence: 'CC-BY-4.0', brief: 'A poster.', level: 'listed', critique: true }, ...extra });
  const off = page({});
  assert.doesNotMatch(off, /giscus\.app\/client/);
  assert.match(off, /The creator asks for critique/);
  const on = page({ comments: commentsSection(CFG, 'community:bike-repair-cafe') });
  assert.match(on, /Show comments/);
  assert.doesNotMatch(on.replace(/<script>[\s\S]*?<\/script>/g, ''), /src="https:\/\/giscus/);
});

test('critique is asked for in design.json or the form, and the critic\'s verdict goes with it', () => {
  const base = { title: 'Pannier logo', description: 'A logo pack for a courier co-op.', kind: 'brand', tags: [], creatorId: 1, licence: 'CC-BY-4.0', brief: 'A logo for a bike courier co-op.', submitted: '2027-01-12' };
  assert.deepEqual(readDesignRecord({ ...base, critique: true, critic: { verdict: 'polish', fixes: [' Bigger mark '] } }).value.critic, { verdict: 'polish', fixes: ['Bigger mark'] });
  assert.match(readDesignRecord({ ...base, critic: { verdict: 'ship' } }).problems.join(), /only with "critique": true/);
  assert.match(readDesignRecord({ ...base, critique: 'yes' }).problems.join(), /critique:/);
  assert.match(readDesignRecord({ ...base, critique: true, critic: { verdict: 'great' } }).problems.join(), /critic:/);
  assert.equal(readIssueForm("### Title\n\nX\n\n### Critique\n\n- [X] I'd like critique of this design\n").critique, true);
  assert.equal(readIssueForm("### Title\n\nX\n\n### Critique\n\n- [ ] I'd like critique of this design\n").critique, undefined);
});

test('the critique discussion opens with the verdict and carries the hash giscus finds it by', async () => {
  const body = critiqueDiscussionBody({ id: 'community:x', title: 'X <script>', page: 'https://g.example/community/x/', creator: 'Ana', critic: { verdict: 'polish', fixes: ['Tighten the headline'] } });
  assert.match(body, /^\*\*\[X script\]\(https:\/\/g.example\/community\/x\/\)\*\* by Ana\. The creator asks for critique\./);
  assert.match(body, /Polish: good, with a few fixes\.\n\nIts fixes:\n\n- Tighten the headline/);
  assert.ok(body.endsWith(`<!-- sha1: ${createHash('sha1').update('community:x').digest('hex')} -->`));
  assert.equal(termHash('community:x'), createHash('sha1').update('community:x').digest('hex'));
  assert.match(critiqueDiscussionBody({ id: 'community:y', title: 'Y', page: 'p', creator: 'Bo' }), /didn't send a critic's verdict/);

  // A folder with one design asking: it opens one discussion, and none once it is there.
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'critique-'));
  await fs.mkdir(path.join(dir, 'community/designs/pannier'), { recursive: true });
  await fs.mkdir(path.join(dir, 'community/creators'), { recursive: true });
  await fs.writeFile(path.join(dir, 'community/creators/1.json'), JSON.stringify({ slug: 'ana', login: 'ana', name: 'Ana' }));
  await fs.writeFile(path.join(dir, 'community/designs/pannier/index.html'), '<!doctype html><title>P</title><p>Pannier</p>');
  await fs.writeFile(path.join(dir, 'community/designs/pannier/design.json'), JSON.stringify({ title: 'Pannier logo', description: 'A logo pack for a courier co-op.', kind: 'brand', tags: [], creatorId: 1, licence: 'CC-BY-4.0', brief: 'A logo for a bike courier co-op.', submitted: '2027-01-12', critique: true }));
  const calls = [];
  const post = (titles) => async (query, variables) => {
    calls.push({ query, variables });
    if (query.startsWith('query')) return { repository: { discussions: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: titles.map((title) => ({ title })) } } };
    return { createDiscussion: { discussion: { url: 'u' } } };
  };
  assert.deepEqual(await openCritiqueDiscussions(dir, CFG, post([])), ['community:pannier']);
  const created = calls.find((c) => c.query.startsWith('mutation'));
  assert.equal(created.variables.input.title, 'community:pannier');
  assert.equal(created.variables.input.categoryId, 'DIC_1');
  calls.length = 0;
  assert.deepEqual(await openCritiqueDiscussions(dir, CFG, post(['community:pannier'])), []);
  assert.equal(calls.filter((c) => c.query.startsWith('mutation')).length, 0);
  await fs.rm(dir, { recursive: true, force: true });
});
