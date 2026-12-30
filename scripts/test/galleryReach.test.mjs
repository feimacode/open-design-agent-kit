// Remixes of a design, feeds and credit on GitHub (openspec add-creator-reach).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { require as tsRequire } from 'tsx/cjs/api';

const root = path.resolve(import.meta.dirname, '..', '..');
const { atomFeed, creditStrip, feedId, lastChanged, releaseCredit, remixCount, remixTree, replaceBetween, STRIP_MAX } = tsRequire(path.join(root, 'scripts/galleryReach.ts'), import.meta.url);
const { remixesOf } = tsRequire(path.join(root, 'scripts/build-gallery.ts'), import.meta.url);
const { contributorsTable, withCreators } = tsRequire(path.join(root, 'scripts/community-credit.ts'), import.meta.url);

const e = (id) => ({ id, title: id });

test('a remix of a remix sits under its parent in the family tree', () => {
  const designs = [
    { id: 'community:b', lineage: [e('od:a')] },
    { id: 'community:c', lineage: [e('od:a'), e('community:b')] },
    { id: 'community:d', lineage: [e('od:a'), e('community:gone')] },
    { id: 'community:x', lineage: [e('od:other')] },
  ];
  const tree = remixTree('od:a', designs);
  assert.deepEqual(tree, [
    { id: 'community:b', children: [{ id: 'community:c', children: [] }] },
    { id: 'community:d', children: [] },
  ]);
  assert.equal(remixCount(tree), 3);
  assert.deepEqual(remixTree('community:b', designs), [{ id: 'community:c', children: [] }]);
  const label = (id) => ({ title: id.slice(10).toUpperCase(), href: `../../community/${id.slice(10)}/`, by: { name: 'Ana', href: '../../creators/ana/' } });
  const html = remixesOf(tree, label);
  assert.match(html, /Published remixes \(3\)/);
  assert.match(html, /<li><a href="\.\.\/\.\.\/community\/b\/">B<\/a> by <a [^>]+>Ana<\/a><ul class="files"><li><a href="\.\.\/\.\.\/community\/c\/">C<\/a>/);
  assert.match(remixesOf([], label), /none yet/);
});

test('an Atom feed has stable ids, newest first, and escapes what people wrote', () => {
  const entry = (slug, published, updated) => ({ id: feedId(`community/${slug}`), title: `<${slug}> & co`, summary: 'A "quoted" summary', url: `https://g.example/community/${slug}/`, published, updated, author: { name: 'Ana', url: 'https://g.example/creators/ana/' } });
  const xml = atomFeed({ id: feedId('new'), title: 'New', subtitle: 'S', url: 'https://g.example/', self: 'https://g.example/feed.xml', entries: [entry('old', '2027-01-01', '2027-01-01'), entry('new', '2027-01-03', '2027-01-03'), entry('edited', '2026-12-01', '2027-01-05')] });
  assert.match(xml, /^<\?xml version="1.0" encoding="utf-8"\?>\n<feed xmlns="http:\/\/www.w3.org\/2005\/Atom">/);
  assert.match(xml, /<updated>2027-01-05T00:00:00Z<\/updated>\n  <generator/);
  const order = [...xml.matchAll(/<id>tag:gallery.feimacode.com,2026:community\/(\w+)<\/id>/g)].map((m) => m[1]);
  assert.deepEqual(order, ['edited', 'new', 'old']);
  assert.match(xml, /<title>&lt;new&gt; &amp; co<\/title>/);
  assert.doesNotMatch(xml, /<new>/);
});

test('updated counts only changes after the one that added the design', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'reach-'));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  git('init', '-q');
  await fs.mkdir(path.join(dir, 'd'));
  await fs.writeFile(path.join(dir, 'd/index.html'), 'a');
  git('add', '.');
  execFileSync('git', ['-C', dir, 'commit', '-qm', 'add'], { env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_COMMITTER_DATE: '2027-01-02T10:00:00Z' } });
  assert.equal(lastChanged(dir, 'd', '2026-11-01'), '2026-11-01', 'moved in: keeps its own date');
  await fs.writeFile(path.join(dir, 'd/index.html'), 'b');
  execFileSync('git', ['-C', dir, 'commit', '-qam', 'edit'], { env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_COMMITTER_DATE: '2027-01-09T10:00:00Z' } });
  assert.equal(lastChanged(dir, 'd', '2026-11-01'), '2027-01-09');
  assert.equal(lastChanged(path.join(dir, 'nope'), 'd', '2026-11-01'), '2026-11-01');
  await fs.rm(dir, { recursive: true, force: true });
});

const creator = (login, first, githubId = 1) => ({ githubId, login, name: login.toUpperCase(), page: `https://g.example/creators/${login}/`, first, designs: 1 });

test('the README strip shows the newest creators and stays between its markers', () => {
  const many = Array.from({ length: STRIP_MAX + 2 }, (_, i) => creator(`c${String(i).padStart(2, '0')}`, `2027-01-${String(i + 1).padStart(2, '0')}`, i + 1));
  const strip = creditStrip(many, 'https://g.example/');
  assert.equal((strip.match(/<img /g) ?? []).length, STRIP_MAX);
  assert.match(strip, /c13/);
  assert.doesNotMatch(strip, /"C00"/);
  assert.match(strip, /14 people have shared designs .*; these are the newest 12\./);
  assert.match(creditStrip([], 'https://g.example/'), /No community designs yet/);
  const readme = 'a\n<!-- community-creators:start -->\nold\n<!-- community-creators:end -->\nb';
  assert.equal(replaceBetween(readme, 'new'), 'a\n<!-- community-creators:start -->\nnew\n<!-- community-creators:end -->\nb');
  assert.equal(replaceBetween('no markers', 'new'), 'no markers');
});

test('release notes name the creators listed since the last release; all-contributors gets "design"', () => {
  const notes = releaseCredit([{ ...creator('ana', '2026-12-01'), listed: ['2026-12-01', '2027-01-04'] }, { ...creator('bo', '2026-12-02'), listed: ['2026-12-02'] }, { ...creator('cy', '2027-01-05'), listed: ['2027-01-05', '2027-01-06'] }], '2027-01-01');
  assert.match(notes, /^### Made by the community/);
  assert.match(notes, /\[ANA\]\(https:\/\/g.example\/creators\/ana\/\) \(@ana, one design\) and \[CY\]\([^)]+\) \(@cy, 2 designs\)/);
  assert.doesNotMatch(notes, /@bo/);
  assert.equal(releaseCredit([{ ...creator('bo', '2026-12-02'), listed: ['2026-12-02'] }], '2027-01-01'), '');

  const rc = withCreators({ contributors: [{ login: 'Ana', contributions: ['code'] }, { login: 'dev', contributions: ['doc'] }] }, [creator('ana', '2026-12-01', 7), creator('bo', '2026-12-02', 8)]);
  assert.deepEqual(rc.contributors.map((c) => [c.login, c.contributions.join()]), [['Ana', 'code,design'], ['dev', 'doc'], ['bo', 'design']]);
  assert.equal(rc.contributors[2].avatar_url, 'https://avatars.githubusercontent.com/u/8?v=4');
  assert.deepEqual(withCreators(rc, [creator('ana', '2026-12-01', 7)]).contributors.length, 3, 'run twice, nobody is added twice');
  assert.match(contributorsTable(rc), /u\/8\?v=4&amp;s=100" width="64px;" alt="BO"\/><br \/><sub><b>BO<\/b><\/sub><\/a><br \/>🎨 Design/);
  assert.match(contributorsTable({ contributors: [{ login: 'x', name: '<script>', contributions: ['design'] }] }), /&lt;script&gt;/);
});
