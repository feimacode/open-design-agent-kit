import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { CommunityCatalogue } from '../../community/communityCatalogue';
import { brandNames, brandProblem, designSystemFolderProblems, designSystemProblems, designSystemTokenProblems, type CommunityDesignSystem } from '../../community/communityDesignSystems';
import { buildCommunityIndex, ownershipProblems, readCommunityFolder } from '../../community/communityFolder';
import { readDesignRecord } from '../../community/communityRecords';
import { shareToCommunity } from '../../community/shareToCommunity';
import { ContentIndex } from '../../content/contentIndex';

const tmp = (name: string): Promise<string> => fs.mkdtemp(path.join(os.tmpdir(), name));
const DESIGN_MD = '# Night market\n\nWarm and loud.\n\n- Background: #fff8ef\n- Primary: #d9482b\n- Text: #1d1a16\n';
const TOKENS = ':root {\n  --bg: #fff8ef;\n  --fg: #1d1a16;\n  --accent: #d9482b;\n  --font-display: "Fraunces", serif;\n}\n';
const RECORD = { title: 'Night market', description: 'Warm paper, loud red and a serif for headlines.', tags: ['warm'], creatorId: 42, licence: 'CC-BY-4.0', submitted: '2027-01-02' };
const files = (over: Record<string, string> = {}): Array<{ path: string; data: Buffer }> =>
  Object.entries({ 'DESIGN.md': DESIGN_MD, 'tokens.css': TOKENS, 'design-system.json': JSON.stringify(RECORD), ...over }).map(([p, d]) => ({ path: p, data: Buffer.from(d) }));

describe('community design systems', () => {
  it('passes a design system whose two files agree and whose text reads', () => {
    assert.deepStrictEqual(designSystemProblems('night-market', files(), []).problems, []);
  });

  it('names both values when DESIGN.md and tokens.css disagree', () => {
    const p = designSystemTokenProblems(DESIGN_MD.replace('#d9482b', '#0055ff'), TOKENS);
    assert.deepStrictEqual(p, ["DESIGN.md names #0055ff for accent, which tokens.css doesn't have; tokens.css has --accent: #d9482b"]);
  });

  it('refuses text that does not read, and declared pairs that fail', () => {
    const p = designSystemTokenProblems('# X', ':root { --bg: #ffffff; --fg: #cccccc; --accent: #2f6feb; --accent-on: #3366ee; }');
    assert.ok(p.some((x) => /--fg #cccccc on --bg #ffffff has a contrast of/.test(x)));
    assert.ok(p.some((x) => /--accent-on .*doesn't read/.test(x)));
    assert.ok(designSystemTokenProblems('# X', ':root { --bg: #fff; }').some((x) => /--fg is missing/.test(x)));
  });

  it('ships no fonts, pictures or outside files', () => {
    const p = designSystemFolderProblems(files({ 'tokens.css': `@import url("https://fonts.example/x.css");\n${TOKENS}`, 'font.woff2': 'wOF2' }));
    assert.ok(p.some((x) => /no @import/.test(x)));
    assert.ok(p.some((x) => /no @font-face or url\(\)/.test(x)));
    assert.ok(p.some((x) => /^font\.woff2: a design system holds only/.test(x)));
  });

  it('refuses a design system named after a real company, but not a common word', () => {
    const brands = brandNames(['stripe', 'apple-music-ios', 'linear-app', 'clay']);
    assert.ok(brands.includes('stripe') && brands.includes('apple music') && brands.includes('apple'));
    assert.ok(!brands.includes('linear') && !brands.includes('clay'));
    assert.match(brandProblem('stripe-like', { title: 'Payments' }, '# X', brands)!, /named after a real company \("stripe"\)/);
    assert.match(brandProblem('soft', { title: 'Soft' }, '# Apple music, but warmer', brands)!, /"apple music"/);
    assert.strictEqual(brandProblem('clay-studio', { title: 'Clay studio' }, '# Clay', brands), undefined);
    assert.strictEqual(brandProblem('stripes', { title: 'Stripes and dots' }, '# Stripes', brands), undefined);
  });

  it('checks a design that names its design system', async () => {
    const root = await tmp('community-ds-');
    const write = async (rel: string, text: string): Promise<void> => {
      await fs.mkdir(path.dirname(path.join(root, rel)), { recursive: true });
      await fs.writeFile(path.join(root, rel), text);
    };
    await write('creators/42.json', JSON.stringify({ slug: 'ana', login: 'ana-l', name: 'Ana Lopez' }));
    for (const f of files()) await write(`design-systems/night-market/${f.path}`, f.data.toString());
    const design = { title: 'Poster', description: 'A poster for the night market by the river.', kind: 'poster', tags: [], creatorId: 42, licence: 'CC-BY-4.0', brief: 'A poster for a night market.', submitted: '2027-01-03' };
    await write('designs/poster/index.html', '<!doctype html><title>P</title>');
    await write('designs/poster/design.json', JSON.stringify({ ...design, designSystem: 'community-ds:night-market' }));
    await write('designs/other/index.html', '<!doctype html><title>O</title>');
    await write('designs/other/design.json', JSON.stringify({ ...design, designSystem: 'community-ds:gone' }));
    await write('designs/bundled/index.html', '<!doctype html><title>B</title>');
    await write('designs/bundled/design.json', JSON.stringify({ ...design, designSystem: 'editorial-mono' }));
    const folder = await readCommunityFolder(root, undefined, { knownDesignSystem: async (id) => id === 'editorial-mono', brands: [] });
    assert.deepStrictEqual(folder.designSystems.map((s) => s.id), ['community-ds:night-market']);
    assert.deepStrictEqual(folder.problems, ['community/designs/other/design.json: designSystem "community-ds:gone" isn\'t a design system here or in the kit']);
    assert.match(readDesignRecord({ ...design, designSystem: 'Not An Id!' }).ok ? '' : 'refused', /refused/);
    await fs.rm(root, { recursive: true, force: true });
  });

  it("refuses a change to someone else's design system", async () => {
    const { problems } = await ownershipProblems({ author: { id: 7, login: 'bo' }, association: 'CONTRIBUTOR', ownBranch: false, labels: [], changed: ['community/design-systems/night-market/tokens.css'] }, async (_slug, folder) => (folder === 'design-systems' ? { before: 42, after: 42 } : {}));
    assert.match(problems.join(), /community\/design-systems\/night-market belongs to GitHub account 42/);
  });

  it('is found and fetched by id in the kit, from the gallery index', async () => {
    const served = new Map<string, Buffer>();
    const server = http.createServer((req, res) => {
      const data = served.get(decodeURIComponent(req.url!.slice(1)));
      res.statusCode = data ? 200 : 404;
      res.end(data);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const site = { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, live: true };
    const system: CommunityDesignSystem = { slug: 'night-market', id: 'community-ds:night-market', record: RECORD, creator: { slug: 'ana', login: 'ana-l', name: 'Ana Lopez' }, files: files() };
    const index = buildCommunityIndex([], (rel) => site.url + rel, [system]);
    served.set('community/index.json', Buffer.from(JSON.stringify(index)));
    index.designSystems!.forEach((s) => s.files.forEach((f, i) => served.set(f.url.slice(site.url.length), system.files[i].data)));
    try {
      const cacheDir = await tmp('community-ds-cache-');
      const rewrite = ((url: string, init?: RequestInit) => fetch(url.replace('https://gallery.test/', site.url), init)) as typeof fetch;
      const catalogue = new CommunityCatalogue({ cacheDir, timeoutMs: 2000, fetch: rewrite });
      const assets = await tmp('community-ds-assets-');
      await fs.writeFile(path.join(assets, 'gallery-site.json'), JSON.stringify({ url: 'https://gallery.test/', live: true }));
      const contentIndex = new ContentIndex(assets, undefined, undefined, catalogue);
      const listed = await contentIndex.listDesignSystems('night');
      assert.deepStrictEqual(listed.map((s) => [s.id, s.source, s.category]), [['community-ds:night-market', 'community', 'Community']]);
      const detail = await contentIndex.getDesignSystem('community-ds:night-market');
      assert.strictEqual(detail?.body, DESIGN_MD);
      assert.strictEqual(detail?.tokensCss, TOKENS);
      assert.strictEqual(detail?.community?.login, 'ana-l');
      assert.strictEqual(await contentIndex.getDesignSystem('community-ds:nope'), undefined);
    } finally {
      await new Promise<void>((done) => (server.closeAllConnections(), server.close(() => done())));
    }
  });

  it('packs a design system from its DESIGN.md for the share tool', async () => {
    const ws = await tmp('community-ds-share-');
    await fs.mkdir(path.join(ws, 'brand'), { recursive: true });
    await fs.writeFile(path.join(ws, 'brand/DESIGN.md'), DESIGN_MD);
    await fs.writeFile(path.join(ws, 'brand/tokens.css'), TOKENS);
    const ask = await shareToCommunity({ workspaceRoot: ws, outputDir: 'out', today: '2027-01-02' }, { entryPath: 'brand/DESIGN.md' });
    assert.match(ask, /Share the design system brand\/DESIGN.md/);
    const ready = await shareToCommunity({ workspaceRoot: ws, outputDir: 'out', today: '2027-01-02' }, { entryPath: 'brand/DESIGN.md', title: 'Night market', description: RECORD.description, tags: ['warm'], github: { id: 42, login: 'ana-l', name: 'Ana Lopez' } });
    assert.match(ready, /# Ready to share: Night market/);
    assert.match(ready, /The design system "Night market"/);
    assert.match(ready, /community-ds:night-market/);
    assert.match(ready, /community\/design-systems\/night-market\//);
    assert.doesNotMatch(ready, /preview_feima_design_for_gallery/);
    const saved = JSON.parse(await fs.readFile(path.join(ws, 'out/community-share/ds-night-market/community/design-systems/night-market/design-system.json'), 'utf8'));
    assert.deepStrictEqual(saved, RECORD);
    await fs.rm(ws, { recursive: true, force: true });
  });
});
