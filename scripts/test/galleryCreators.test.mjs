// Creators' pages in the gallery (openspec add-creator-profiles).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { require as tsRequire } from 'tsx/cjs/api';

const root = path.resolve(import.meta.dirname, '..', '..');
const { arrangeDesigns, creatorProfiles, plainBio, publishedProfiles, shownCollections, websiteAddress } = tsRequire(path.join(root, 'scripts/galleryCreators.ts'), import.meta.url);

const { BADGES, badgeMarkdown, badgesOf } = tsRequire(path.join(root, 'scripts/galleryBadges.ts'), import.meta.url);

const SITE = 'https://g.example/kit/';
const record = { slug: 'ana', login: 'ana-lopez', name: 'Ana Lopez' };
const PHOTO = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#d9825b' } }).jpeg().toBuffer();
const USER = { id: 7, login: 'ana-renamed', name: 'Not used', bio: 'Posters\r\n  and menus.', blog: 'ana.example', email: 'ana@private.example', company: 'Secret Ltd', location: 'Somewhere', avatar_url: 'https://avatars.githubusercontent.com/u/7?v=4' };

/** GitHub and the published site, as a table of addresses; asked for anything else, it fails. */
function web(answers) {
  const asked = [];
  const get = async (url, init) => {
    asked.push({ url, headers: init?.headers ?? {} });
    const a = answers[url];
    if (a === undefined) throw new Error(`no answer for ${url}`);
    if (typeof a === 'number') return new Response('', { status: a });
    return new Response(Buffer.isBuffer(a) ? a : JSON.stringify(a));
  };
  return { get, asked };
}
const github = { 'https://api.github.com/user/7': USER, 'https://avatars.githubusercontent.com/u/7?v=4&s=256': PHOTO };
const one = async (answers, over = {}, options = {}) => {
  const { get, asked } = web(answers);
  const profiles = await creatorProfiles(new Map([[7, { ...record, ...over }]]), { lookup: true, token: 't0ken', site: SITE, get, ...options });
  return { profile: profiles.get(7), published: publishedProfiles(profiles.values()), asked };
};

test('a profile has the photo, bio, website and current username from GitHub, and nothing else', async () => {
  const { profile, published, asked } = await one(github);
  assert.equal(profile.slug, 'ana');
  assert.equal(profile.login, 'ana-renamed');
  assert.equal(profile.name, 'Ana Lopez');
  assert.equal(profile.bio, 'Posters and menus.');
  assert.equal(profile.website, 'https://ana.example/');
  const { width, height, format } = await sharp(profile.photo).metadata();
  assert.deepEqual([width, height, format], [256, 256, 'webp']);
  assert.deepEqual(published, { version: 1, profiles: { 7: { slug: 'ana', login: 'ana-renamed', bio: 'Posters and menus.', website: 'https://ana.example/', photo: true } } });
  assert.doesNotMatch(JSON.stringify([{ ...profile, photo: '' }, published]), /private\.example|Secret|Somewhere|Not used/);
  // The token goes to GitHub's API and nowhere else.
  for (const a of asked) assert.equal(a.headers.authorization, a.url.startsWith('https://api.github.com/') ? 'Bearer t0ken' : undefined);
});

test('the record wins, and a hidden detail is in no page and no file', async () => {
  const { profile, published, asked } = await one(github, { bio: 'My own words.', hide: ['photo', 'website'] });
  assert.equal(profile.bio, 'My own words.');
  assert.equal(profile.website, undefined);
  assert.equal(profile.photo, undefined);
  assert.deepEqual(published.profiles[7], { slug: 'ana', login: 'ana-renamed' });
  assert.ok(!asked.some((a) => a.url.includes('avatars')), 'a hidden photo is not even fetched');
});

test('a photo is copied only from GitHub', async () => {
  const { profile } = await one({ 'https://api.github.com/user/7': { ...USER, avatar_url: 'https://evil.example/u/7' } });
  assert.equal(profile.photo, undefined);
  assert.equal(profile.bio, 'Posters and menus.');
});

test('with GitHub down the last build is used, less what is hidden now; a deleted account leaves the record', async () => {
  const last = { version: 1, profiles: { 7: { slug: 'ana', login: 'ana-renamed', bio: 'Older bio.', website: 'https://ana.example/', photo: true } } };
  const site = { [`${SITE}creators/profiles.json`]: last, [`${SITE}creators/ana/photo.webp`]: PHOTO };
  for (const down of [503, 403, undefined, { ...USER, id: 8 }]) {
    const { profile } = await one({ ...site, 'https://api.github.com/user/7': down }, { hide: ['bio'] });
    assert.equal(profile.login, 'ana-renamed');
    assert.equal(profile.website, 'https://ana.example/');
    assert.equal(profile.bio, undefined);
    assert.ok(profile.photo);
  }
  const alone = { ...record, githubId: 7, github: {} };
  assert.deepEqual((await one({ 'https://api.github.com/user/7': 500 })).profile, alone);
  assert.deepEqual((await one({ ...site, 'https://api.github.com/user/7': 404 })).profile, alone);
  const offline = await one({}, {}, { lookup: false });
  assert.deepEqual(offline.profile, alone);
  assert.deepEqual(offline.asked, []);
});

test('text and addresses from GitHub are made plain', () => {
  assert.equal(plainBio('  a\u202eb\n\tc  '), 'ab c');
  assert.equal([...plainBio('é'.repeat(300))].length, 200);
  assert.equal(plainBio(''), undefined);
  assert.equal(websiteAddress('ana.example/work'), 'https://ana.example/work');
  for (const bad of ['http://ana.example', 'javascript:alert(1)', 'https://a:b@ana.example', 'hello', '', null]) assert.equal(websiteAddress(bad), undefined);
});

test('pinned designs come first, then the newest; a collection needs two that are shown', () => {
  const designs = [['a', '2027-01-01'], ['b', '2027-01-03'], ['c', '2027-01-02']].map(([slug, submitted]) => ({ slug, submitted }));
  assert.deepEqual(arrangeDesigns(designs, ['a', 'gone']).map((d) => d.slug), ['a', 'b', 'c']);
  const sets = shownCollections({ ...record, collections: [{ slug: 'x', title: 'X', designs: ['c', 'gone', 'a'] }, { slug: 'y', title: 'Y', designs: ['b', 'gone'] }] }, designs);
  assert.deepEqual(sets.map((s) => [s.slug, s.designs.map((d) => d.slug)]), [['x', ['c', 'a']]]);
});

test('badges count listed designs only, and a remix only when someone else made it', () => {
  const many = (n, creatorId, over = {}) => Array.from({ length: n }, (_, i) => ({ slug: `d${creatorId}-${i}`, creatorId, featured: false, ...over }));
  const ids = (creatorId, listed) => badgesOf(creatorId, listed).map((b) => b.id);
  const remix = (creatorId, of) => ({ slug: `r${creatorId}`, creatorId, featured: false, lineage: [{ id: 'od:image:poster', title: 'Kit poster' }, { id: of, title: 'Theirs' }] });
  assert.deepEqual(ids(7, []), []);
  assert.deepEqual(ids(7, many(9, 7)), ['first-design']);
  assert.deepEqual(ids(7, many(10, 7)), ['first-design', 'ten-designs']);
  assert.deepEqual(ids(7, [...many(1, 7), ...many(12, 8, { featured: true })]), ['first-design']);
  assert.deepEqual(ids(7, many(1, 7, { featured: true })), ['first-design', 'featured']);
  assert.deepEqual(ids(7, [...many(1, 7), remix(8, 'community:d7-0')]), ['first-design', 'remixed']);
  assert.deepEqual(ids(7, [...many(1, 7), remix(7, 'community:d7-0')]), ['first-design'], 'their own remix');
  assert.deepEqual(ids(7, [...many(1, 7), remix(8, 'community:other')]), ['first-design']);
  assert.deepEqual(ids(8, [...many(1, 7), remix(8, 'community:d7-0')]), ['first-design'], 'the one who remixes has not been remixed');
});

test('each badge has both pictures, which load nothing and need no font', async () => {
  for (const b of BADGES) {
    for (const file of [`${b.id}.svg`, `${b.id}-label.svg`]) {
      const svg = await fs.readFile(path.join(root, 'scripts/gallery/badges', file), 'utf8');
      assert.match(svg, new RegExp(`<title>${b.title}, Feima Design gallery</title>`));
      assert.doesNotMatch(svg, /<text|<script|<image|<style|href=/);
      await assert.doesNotReject(sharp(Buffer.from(svg)).metadata());
    }
  }
  assert.equal(badgeMarkdown(BADGES[1], 'ana', (rel) => SITE + rel), `[![10 designs, Feima Design gallery](${SITE}badges/ten-designs-label.svg)](${SITE}creators/ana/)`);
});

test('the build writes a page, collections and data for each creator, and lists those with a listed design', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'creators-'));
  const put = async (file, content) => {
    await fs.mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await fs.writeFile(path.join(dir, file), typeof content === 'string' ? content : JSON.stringify(content));
  };
  await put('levels.json', { linkOnly: ['quiet', 'bos'], removed: ['gone', 'cys'] });
  await put('creators/7.json', { ...record, name: 'Ana <i>Lopez</i>', bio: 'Two </script><b>colours</b>.', links: [{ label: 'Shop & more', url: 'https://shop.example/?a=1&b=2' }], availableForWork: true, pinned: ['older'], collections: [{ slug: 'prints', title: 'Small </script>prints', designs: ['newer', 'older', 'quiet'] }, { slug: 'thin', title: 'Thin', designs: ['newer', 'gone'] }] });
  await put('creators/8.json', { slug: 'bo', login: 'bo', name: 'Bo' });
  await put('creators/9.json', { slug: 'cy', login: 'cy', name: 'Cy' });
  for (const [slug, creatorId, submitted] of [['older', 7, '2027-01-01'], ['newer', 7, '2027-01-09'], ['quiet', 7, '2027-01-10'], ['gone', 7, '2027-01-10'], ['bos', 8, '2027-01-01'], ['cys', 9, '2027-01-01']]) {
    await put(`designs/${slug}/design.json`, { title: `The ${slug} poster`, description: 'A poster for a street food market.', kind: 'poster', tags: [], creatorId, licence: 'CC-BY-4.0', brief: 'A poster for a night market.', submitted });
    await put(`designs/${slug}/index.html`, '<!doctype html><title>x</title><p>x</p>');
  }
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'gallery-'));
  const { stdout } = await promisify(execFile)(path.join(root, 'node_modules/.bin/tsx'), [path.join(root, 'scripts/build-gallery.ts'), '--out', out, '--no-thumbs', '--index', '--community', dir, '--base-url', SITE], { cwd: root });
  assert.match(stdout, /Creators: 1 listed, 1 collections/);
  assert.match(stdout, /Site size: \d/);
  const read = (file) => fs.readFile(path.join(out, file), 'utf8');

  const page = await read('creators/ana/index.html');
  assert.match(page, /<h1>Ana &lt;i&gt;Lopez&lt;\/i&gt;<\/h1>/);
  assert.match(page, /<p>Two &lt;\/script&gt;&lt;b&gt;colours/);
  assert.match(page, /Available for work/);
  assert.match(page, /<a href="https:\/\/shop\.example\/\?a=1&amp;b=2" rel="nofollow ugc noopener">Shop &amp; more<\/a>/);
  assert.deepEqual([...page.matchAll(/class="card[^>]*data-id="([^"]+)"/g)].map((m) => m[1]), ['older', 'newer']);
  assert.match(page, /href="\.\.\/\.\.\/community\/older\/"/);
  assert.match(page, /<a href="prints\/">/);
  assert.doesNotMatch(page, /thin\/|quiet|gone|noindex/);
  assert.match(page, /Report this page/);
  assert.match(page, /<link rel="canonical" href="https:\/\/g\.example\/kit\/creators\/ana\/">/);

  assert.deepEqual([...page.matchAll(/data-copy="badge-([a-z-]+)-md"/g)].map((m) => m[1]), ['first-design']);
  assert.ok(page.includes(`[![First design, Feima Design gallery](${SITE}badges/first-design-label.svg)](${SITE}creators/ana/)`));
  await fs.access(path.join(out, 'badges/first-design-label.svg'));

  const set = await read('creators/ana/prints/index.html');
  assert.deepEqual([...set.matchAll(/class="card[^>]*data-id="([^"]+)"/g)].map((m) => m[1]), ['newer', 'older']);
  assert.match(set, /href="\.\.\/\.\.\/\.\.\/community\/newer\/"/);
  const card = JSON.parse(/<script type="application\/json" data-share>(.*?)<\/script>/s.exec(set)[1]);
  assert.equal(card.title, 'Small </script>prints');
  assert.equal(card.address, 'g.example/kit/creators/ana/prints');
  await assert.rejects(fs.access(path.join(out, 'creators/ana/thin')));

  const data = JSON.parse(await read('creators/ana/profile.json'));
  assert.deepEqual(data.designs.map((d) => [d.id, d.pinned, d.page]), [['community:older', true, `${SITE}community/older/`], ['community:newer', false, `${SITE}community/newer/`]]);
  assert.deepEqual(data.badges.map((b) => [b.id, b.picture]), [['first-design', `${SITE}badges/first-design.svg`]]);
  assert.deepEqual(data.collections[0].designs, ['community:newer', 'community:older']);

  // Bo's only design is link-only: a page that says so, kept out of the list and of search engines.
  const bo = await read('creators/bo/index.html');
  assert.match(bo, /No designs by Bo are listed/);
  assert.match(bo, /noindex/);
  assert.doesNotMatch(bo, /class="awards"/);
  await assert.rejects(fs.access(path.join(out, 'creators/cy')));
  const list = await read('creators/index.html');
  assert.match(list, /href="ana\/"/);
  assert.doesNotMatch(list, /href="bo\/"/);

  const spoke = await read('community/newer/index.html');
  assert.match(spoke, /by <a href="\.\.\/\.\.\/creators\/ana\/">/);
  assert.match(spoke, /More by Ana/);
  const shared = JSON.parse(/<script type="application\/json" data-share>(.*?)<\/script>/s.exec(spoke)[1]);
  assert.equal(shared.url, `${SITE}community/newer/view/`);
  assert.equal(shared.by, 'Ana <i>Lopez</i>');
  // The slide view: live without pictures, and search engines are sent to the design's page.
  const view = await read('community/newer/view/index.html');
  assert.match(view, /noindex/);
  assert.match(view, /<link rel="canonical" href="https:\/\/g\.example\/kit\/community\/newer\/">/);
  assert.match(view, /<meta property="og:url" content="https:\/\/g\.example\/kit\/community\/newer\/view\/">/);
  assert.match(view, /src="\.\.\/preview\.html"[^>]*sandbox="allow-scripts"/);
  assert.match(view, /<a href="\.\.\/\.\.\/\.\.\/creators\/ana\/">Ana &lt;i&gt;/);
  // Every link from these pages to the site's own pages and files leads somewhere.
  for (const at of ['', 'creators/', 'creators/ana/', 'creators/ana/prints/', 'creators/bo/', 'community/newer/', 'community/newer/view/', 'community/quiet/']) {
    const html = (await read(`${at}index.html`)).replace(/<script[^]*?<\/script>/g, '');
    for (const [, link] of html.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)) {
      const file = path.join(out, at, link);
      await assert.doesNotReject(fs.access(link.endsWith('/') ? path.join(file, 'index.html') : file), `${at || 'home'} links to ${link}`);
    }
  }
  assert.match(await read('index.html'), /<a href="creators\/">Creators<\/a>/);
  const map = await read('sitemap.xml');
  assert.match(map, /creators\/ana\/prints\//);
  assert.doesNotMatch(map, /creators\/bo\//);
  assert.equal(JSON.parse(await read('gallery.json')).hubs.creators.count, 1);
});
