// The community folder's records, safety scan, ownership and index (openspec add-community-designs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { require as tsRequire } from 'tsx/cjs/api';

const root = path.resolve(import.meta.dirname, '..', '..');
const load = (file) => tsRequire(path.join(root, file), import.meta.url);
const { communitySafetyProblems } = load('packages/core/src/community/communitySafety.ts');
const { buildCommunityIndex, ownershipProblems, readCommunityFolder } = load('packages/core/src/community/communityFolder.ts');
const { communityLevel, readLevels } = load('packages/core/src/community/communityRecords.ts');

const design = {
  title: 'Night market poster',
  description: 'A poster for a street food market by the river.',
  kind: 'poster',
  tags: ['market'],
  creatorId: 101,
  licence: 'CC-BY-4.0',
  brief: 'A poster for a night market with lanterns, food stalls and the opening hours.',
  submitted: '2027-01-10',
};
const creator = { slug: 'ana', login: 'ana-lopez', name: 'Ana Lopez' };
const PAGE = '<!doctype html>\n<html><head><title>x</title></head>\n<body><h1>Night market</h1></body></html>';

/** A community folder in a temporary place; `files` are paths under community/. */
async function folderWith(files) {
  const dir = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'community-')), 'community');
  const all = { 'creators/101.json': creator, 'designs/night-market/design.json': design, 'designs/night-market/index.html': PAGE, ...files };
  for (const [file, content] of Object.entries(all)) {
    if (content === null) continue;
    await fs.mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await fs.writeFile(path.join(dir, file), typeof content === 'string' || Buffer.isBuffer(content) ? content : JSON.stringify(content));
  }
  return dir;
}
const problemsWith = async (files, known) => (await readCommunityFolder(await folderWith(files), known)).problems;
const D = 'designs/night-market';

test('the repository\'s own community folder passes', async () => {
  assert.deepEqual((await readCommunityFolder(path.join(root, 'community'))).problems, []);
});

test('a complete design passes, and each broken record says what to fix', async () => {
  assert.deepEqual(await problemsWith({}), []);
  const only = async (files, re) => {
    const p = await problemsWith(files);
    assert.equal(p.length, 1, p.join('\n'));
    assert.match(p[0], re);
  };
  await only({ [`${D}/design.json`]: { ...design, level: 'featured' } }, /night-market\/design\.json: level: levels are set by maintainers/);
  await only({ [`${D}/design.json`]: { ...design, licence: 'CC-BY-NC-4.0' } }, /licence: must be CC-BY-4\.0/);
  await only({ [`${D}/design.json`]: { ...design, prompt: 'x' } }, /prompt: not a field/);
  await only({ [`${D}/design.json`]: { ...design, brief: 'x'.repeat(501) } }, /brief: 501 characters; at most 500/);
  await only({ [`${D}/design.json`]: { ...design, title: undefined } }, /title: missing/);
  await only({ [`${D}/design.json`]: { ...design, submitted: '2027-02-30' } }, /submitted/);
  await only({ [`${D}/design.json`]: { ...design, creatorId: 7 } }, /creatorId 7 has no record; add community\/creators\/7\.json/);
  await only({ [`${D}/design.json`]: '{' }, /design\.json: is not valid JSON/);
  await only({ [`${D}/index.html`]: null }, /index\.html: missing/);
  await only({ [`${D}/SKILL.md`]: 'Run this.' }, /SKILL\.md: a community design has no instructions/);
  await only({ [`${D}/other.html`]: PAGE }, /only index\.html/);
  await only({ 'creators/ana.json': creator }, /named by the number/);
  await only({ 'creators/102.json': { ...creator, login: 'other' } }, /slug "ana" is already used/);
  await only({ 'levels.json': { featured: [{ slug: 'night-market' }] } }, /needs the critic's verdict/);
  await only({ 'levels.json': { linkOnly: ['gone'] } }, /there is no design "gone"/);
});

test('a moved design keeps its licence only when a maintainer says so', async () => {
  const files = { [`${D}/design.json`]: { ...design, licence: 'MIT' } };
  assert.equal((await problemsWith(files)).length, 1);
  assert.deepEqual(await problemsWith({ ...files, 'levels.json': { movedLicences: { 'night-market': 'MIT' } } }), []);
});

test('a parent has to exist, be removed, or be one of the kit\'s designs', async () => {
  const from = (id) => ({ [`${D}/design.json`]: { ...design, lineage: [{ id, title: 'Parent' }] } });
  const known = async (id) => id === 'od:prototype:known';
  assert.match((await problemsWith(from('community:nowhere'), known))[0], /lineage names "community:nowhere"/);
  assert.match((await problemsWith(from('od:prototype:nope'), known))[0], /od:prototype:nope/);
  assert.match((await problemsWith(from('community:night-market'), known))[0], /names the design itself/);
  assert.deepEqual(await problemsWith(from('od:prototype:known'), known), []);
  assert.deepEqual(await problemsWith({ ...from('community:nowhere'), 'levels.json': { removed: ['nowhere'] } }, known), []);
});

const webp = (bytes) => Buffer.concat([Buffer.from('RIFF0000WEBP'), Buffer.alloc(bytes)]);

test('every picture is listed with its source, and sizes have a limit', async () => {
  const pic = { [`${D}/assets/hero.webp`]: webp(100) };
  assert.match((await problemsWith(pic))[0], /IMAGES\.md: missing/);
  assert.match((await problemsWith({ ...pic, [`${D}/IMAGES.md`]: '# Images\n' }))[0], /assets\/hero\.webp: not listed in IMAGES\.md/);
  assert.match((await problemsWith({ ...pic, [`${D}/IMAGES.md`]: '## assets/hero.webp\n\n- Source: https://example.org/x\n' }))[0], /needs its Source and Licence/);
  assert.deepEqual(await problemsWith({ ...pic, [`${D}/IMAGES.md`]: '## assets/hero.webp\n\n- Source: my own photo\n- Licence: CC BY 4.0\n' }), []);
  assert.deepEqual(await problemsWith({ ...pic, [`${D}/IMAGES.md`]: '## assets/hero.webp\n\n- Model: some-model\n- Prompt: lanterns at night\n- Date: 2027-01-09\n' }), []);
  const heavy = await problemsWith({ [`${D}/assets/hero.webp`]: webp(900 * 1024), [`${D}/IMAGES.md`]: '## assets/hero.webp\n- Source: mine\n- Licence: CC BY 4.0\n' });
  assert.match(heavy[0], /pictures total 901 KB; at most 400 KB/);
  assert.match((await problemsWith({ [`${D}/assets/hero.webp`]: '<script>alert(1)</script>', [`${D}/IMAGES.md`]: '## assets/hero.webp\n- Source: mine\n- Licence: CC BY 4.0\n' }))[0], /isn't really a \.webp file/);
  assert.match((await problemsWith({ [`${D}/assets/run.exe`]: 'MZ' }))[0], /not allowed/);
});

test('links in a design\'s folder are refused', async () => {
  const dir = await folderWith({});
  await fs.symlink('/etc/hostname', path.join(dir, D, 'assets.txt'));
  assert.match((await readCommunityFolder(dir)).problems[0], /links aren't allowed/);
});

const scan = (text, file = 'index.html') => communitySafetyProblems([{ path: file, data: Buffer.from(text) }]);
const script = (js) => scan(`<!doctype html>\n<html><body>\n<script>\n${js}\n</script></body></html>`);

test('each way to call out, run text as code or hide a script is refused, with its line', () => {
  const refused = {
    'fetch("https://example.com/collect")': /fetch/,
    'window["fetch"]("/x")': /fetch/,
    'window["fe" + "tch"]("/x")': /fetch/,
    'const w = window; const f = fetch; f("/x")': /fetch/,
    'window[name]("/x")': /computed name/,
    'new XMLHttpRequest()': /XMLHttpRequest/,
    'new WebSocket("wss://example.com")': /WebSocket/,
    'new EventSource("/x")': /EventSource/,
    'navigator.sendBeacon("/x", "y")': /sendBeacon/,
    'new RTCPeerConnection()': /RTCPeerConnection/,
    'import("https://example.com/a.js")': /dynamic import/,
    'eval("1")': /eval/,
    'new Function("return 1")()': /Function/,
    '[].filter.constructor("return 1")()': /constructor/,
    'setTimeout("alert(1)", 10)': /setTimeout with a string/,
    'atob("ZmV0Y2g=")': /atob/,
    'document.write("<p>x")': /document\.write/,
    'location.href = "https://example.com"': /location/,
    'location.assign("/x")': /location/,
    'window.open("/x")': /window\.open/,
    'new Image().src = "https://example.com/p.gif"': /names another host/,
    'new Image().src = "//example.com/p.gif"': /names another host/,
    'new Image().src = `https://example.com/${document.title}`': /names another host/,
    'navigator.serviceWorker.register("/x")': /service worker/,
    'document.body.innerHTML = "<iframe src=x>"': /script or a frame/,
    'let a = ;': /can't be read/,
  };
  for (const [js, re] of Object.entries(refused)) {
    const found = script(js);
    assert.ok(found.some((p) => re.test(p.message)), `${js}: ${JSON.stringify(found)}`);
    if (!/can't be read/.test(re.source)) assert.equal(found[0].line, 4, js);
  }
  const markup = {
    '<img src="https://example.com/a.png">': /loads from another host \(example\.com\)/,
    '<img src="\\\\example.com/a.png">': /another host/,
    '<img srcset="a.png 1x, https://example.com/b.png 2x">': /another host/,
    '<script src="https://cdn.example.com/a.js"></script>': /another host/,
    '<link rel="stylesheet" href="https://example.com/a.css">': /another host/,
    '<iframe src="a.html"></iframe>': /<iframe>/,
    '<object data="a.svg"></object>': /<object>/,
    '<base href="/x/">': /<base>/,
    '<meta http-equiv="refresh" content="0;url=/x">': /refresh/,
    '<form action="https://example.com/post"><button>Go</button></form>': /sends a form to another host/,
    '<button formaction="https://example.com/post">Go</button>': /sends a form/,
    '<a href="java&#10;script:alert(1)">x</a>': /script in an address/,
    '<a ping="https://example.com" href="#">x</a>': /ping/,
    '<p onclick="fetch(1)">x</p>': /fetch/,
    '<p style="background:url(https://example.com/a.png)">x</p>': /in a style \(example\.com\)/,
    '<style>@import "https://example.com/a.css";</style>': /in a style/,
    '<style>p{background:url(\\68ttps://example.com/a.png)}</style>': /in a style/,
    '<style>p{background:url(/**/"//example.com/a.png")}</style>': /in a style/,
    '<template><img src="https://example.com/a.png"></template>': /another host/,
    '<svg><image href="https://example.com/a.png"/></svg>': /another host/,
    '<noscript><img src="https://example.com/a.png"></noscript>': /another host/,
    '<noscript><!--</noscript><script>fetch(1)</script>-->': /fetch/,
    '<script type="importmap">{}</script>': /importmap/,
  };
  for (const [html, re] of Object.entries(markup)) {
    const found = scan(`<!doctype html>\n<html><head></head><body>\n${html}\n</body></html>`);
    assert.ok(found.some((p) => re.test(p.message) && p.line === 3), `${html}: ${JSON.stringify(found)}`);
  }
  assert.match(scan('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>', 'assets/a.svg')[0].message, /<script> isn't allowed in an SVG/);
  assert.match(scan('fetch("/x")', 'assets/a.js')[0].message, /fetch/);
  assert.match(scan('p{background:url(//example.com/a.png)}', 'assets/a.css')[0].message, /another host/);
});

test('what designs ordinarily do is fine', () => {
  const ok = [
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">',
    '<style>@import url("https://fonts.googleapis.com/css2?family=Inter"); p{background:url(assets/a.webp)}</style>',
    '<a href="https://example.com/">Our site</a><form onsubmit="return false"><input></form>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><path d="M0 0"/></svg>',
    '<script>const el = document.createElementNS("http://www.w3.org/2000/svg", "path"); const o = { write: 1, open() {} }; o.open(); setTimeout(() => el.remove(), 10); [1].map((n) => n);</script>',
    '<script type="application/ld+json">{"url":"https://example.com"}</script>',
  ];
  for (const html of ok) assert.deepEqual(scan(`<!doctype html><html><head>${html}</head><body></body></html>`), [], html);
});

test('only the creator changes a design, unless a maintainer confirms or does it', async () => {
  const run = (over, ids) => ownershipProblems({ author: { id: 101, login: 'ana-lopez' }, association: 'CONTRIBUTOR', ownBranch: false, labels: [], changed: [`community/${D}/index.html`], ...over }, async () => ids);
  assert.deepEqual(await run({}, { after: 101 }), { problems: [], notes: [] });
  const other = await run({}, { after: 202 });
  assert.match(other.problems[0], /belongs to GitHub account 202.*ask them to comment here.*creator-confirmed/s);
  // Rewriting creatorId doesn't take a design over.
  assert.match((await run({}, { before: 202, after: 101 })).problems[0], /account 202/);
  assert.match((await run({}, { before: 202 })).problems[0], /account 202/);
  const confirmed = await run({ labels: ['creator-confirmed'] }, { after: 202 });
  assert.equal(confirmed.problems.length, 0);
  assert.equal(confirmed.notes.length, 1);
  const maintainer = await run({ association: 'OWNER' }, { before: 202, after: 202 });
  assert.equal(maintainer.problems.length, 0);
  assert.equal(maintainer.notes.length, 1);
  // A member with a private membership is called a CONTRIBUTOR; their branch is in the repository itself.
  assert.equal((await run({ ownBranch: true }, { after: 202 })).problems.length, 0);
  assert.match((await run({ changed: ['community/creators/202.json'] }, {})).problems[0], /another person's record/);
  assert.deepEqual((await run({ changed: ['community/creators/101.json'] }, {})).problems, []);
  // The label is about consent; it doesn't open the maintainers' files.
  assert.match((await run({ changed: ['community/levels.json'], labels: ['creator-confirmed'] }, {})).problems[0], /maintainers only/);
  assert.match((await run({ changed: [`community/${D}/index.html`, 'package.json'] }, { after: 101 })).problems[0], /pull request of its own/);
});

test('levels: check errors and maintainers decide, not the creator', () => {
  const levels = readLevels({ featured: [{ slug: 'a', critic: { verdict: 'ship', at: '2027-01-10' } }], linkOnly: ['b'], removed: ['c'] }).value;
  assert.equal(communityLevel('a', levels, 0), 'featured');
  assert.equal(communityLevel('b', levels, 0), 'link-only');
  assert.equal(communityLevel('c', levels, 0), undefined);
  assert.equal(communityLevel('d', levels, 0), 'listed');
  assert.equal(communityLevel('d', levels, 1), 'link-only');
  assert.match(readLevels({ linkOnly: ['x'], removed: ['x'] }).problems[0], /more than one level/);
});

test('the index gives each file\'s size and hash, and serves code as text', async () => {
  const folder = await readCommunityFolder(await folderWith({}));
  const index = buildCommunityIndex(folder.designs.map((d) => ({ ...d, level: 'listed' })), (rel) => `https://g.example/${rel}`);
  const [entry] = index.designs;
  assert.equal(entry.id, 'community:night-market');
  assert.deepEqual(entry.creator, { githubId: 101, ...creator });
  const page = entry.files.find((f) => f.path === 'index.html');
  assert.equal(page.url, 'https://g.example/community/night-market/files/index.html.txt');
  assert.equal(page.bytes, Buffer.byteLength(PAGE));
  assert.match(page.sha256, /^[0-9a-f]{64}$/);
});

test('check:community reads a pull request: someone else\'s design fails, their own passes', async () => {
  const dir = path.dirname(await folderWith({}));
  const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.org', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'base');
  await fs.writeFile(path.join(dir, 'community', D, 'index.html'), PAGE.replace('Night', 'Late night'));
  git('commit', '-qam', 'change');
  const run = async (id, headRepo = 2) => {
    const event = path.join(dir, `event-${id}-${headRepo}.json`);
    await fs.writeFile(event, JSON.stringify({ pull_request: { user: { id, login: `u${id}` }, author_association: 'NONE', labels: [], head: { repo: { id: headRepo } }, base: { repo: { id: 1 } } } }));
    try {
      return { code: 0, out: execFileSync(path.join(root, 'node_modules/.bin/tsx'), [path.join(root, 'scripts/check-community.ts'), '--root', dir, '--base', 'HEAD^1', '--event', event, '--no-design'], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } }) };
    } catch (err) {
      return { code: err.status, out: err.stdout };
    }
  };
  assert.equal((await run(101)).code, 0);
  const other = await run(999);
  assert.equal(other.code, 1);
  assert.match(other.out, /belongs to GitHub account 101, not to @u999/);
  const maintainer = await run(999, 1);
  assert.equal(maintainer.code, 0);
  assert.match(maintainer.out, /Changed by a maintainer/);
});

test('no published package can include the community folder', async () => {
  // Each package packs only its own folder, so nothing in one may point out of it or carry a copy.
  for (const name of await fs.readdir(path.join(root, 'packages'))) {
    const pkg = JSON.parse(await fs.readFile(path.join(root, 'packages', name, 'package.json'), 'utf8').catch(() => '{}'));
    for (const f of pkg.files ?? []) assert.doesNotMatch(f, /\.\.|community/, `${name}: ${f}`);
  }
  const tracked = execFileSync('git', ['ls-files', 'packages'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n');
  assert.deepEqual(tracked.filter((f) => /(^|\/)community\/(designs|creators)\//.test(f)), []);
});

test("a creator's page details are checked, and they arrange only their own designs", async () => {
  const only = async (over, expected, files = {}) => {
    // A record with a problem isn't read, so its designs say they have no creator.
    const found = (await problemsWith({ 'creators/101.json': { ...creator, ...over }, ...files })).filter((p) => !p.includes('has no record'));
    assert.equal(found.length, 1, found.join('\n'));
    assert.match(found[0], expected);
  };
  const mine = { 'designs/tea/design.json': design, 'designs/tea/index.html': PAGE };
  const theirs = { 'creators/102.json': { ...creator, slug: 'bo' }, 'designs/tea/design.json': { ...design, creatorId: 102 }, 'designs/tea/index.html': PAGE };
  const set = { slug: 'prints', title: 'Small prints', about: 'For a shop window.', designs: ['night-market', 'tea'] };
  const full = { bio: 'Posters and menus.', website: 'https://ana.example/', links: [{ label: 'Shop', url: 'https://shop.example/' }], availableForWork: true, pinned: ['tea'], collections: [set], hide: ['photo'] };
  assert.deepEqual(await problemsWith({ 'creators/101.json': { ...creator, ...full }, ...mine }), []);

  await only({ email: 'x' }, /email: not a field/);
  await only({ bio: 'x'.repeat(201) }, /bio: 201 characters/);
  for (const website of ['http://ana.example', 'javascript:alert(1)', 'https://user:pass@ana.example', 'ana.example']) await only({ website }, /website: a full address that starts with https/);
  await only({ links: Array(6).fill({ label: 'x', url: 'https://x.example' }) }, /links: a list of at most 5/);
  await only({ links: [{ label: 'Shop', url: 'data:text/html,x' }] }, /links: entry 1: url: a full address/);
  await only({ hide: ['name'] }, /hide: a list of photo, bio, website/);
  await only({ pinned: ['tea'] }, /pinned: "tea" is another creator's design/, theirs);
  await only({ pinned: ['nothing'] }, /pinned: there is no design "nothing"/);
  await only({ collections: [{ ...set, designs: ['night-market'] }] }, /prints: designs: a list of 2 to 24/);
  await only({ collections: [set, set] }, /prints: slug: used twice/, mine);
  await only({ collections: [{ ...set, slug: '../x' }] }, /slug: lower-case/, mine);
  // Taking a design down doesn't break the page of the person who pinned it.
  assert.deepEqual(await problemsWith({ 'creators/101.json': { ...creator, pinned: ['gone'] }, 'levels.json': { removed: ['gone'] } }), []);
});
