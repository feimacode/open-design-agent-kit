import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { readCommunityFolder } from '../../community/communityFolder';
import { shareToCommunity, type CommunityShareInput } from '../../community/shareToCommunity';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const details: CommunityShareInput = {
  entryPath: '.open-design/market/market.html',
  title: 'Night market poster',
  description: 'A poster for a street food market by the river.',
  kind: 'poster',
  brief: 'A poster for a weekly night market with lanterns.',
  tags: ['market'],
  images: [{ path: 'assets/hero.png', source: 'my own photo', licence: 'CC BY 4.0' }],
  github: { id: 42, login: 'Ana-L', name: 'Ana Lopez' },
};

describe('shareToCommunity', () => {
  let ws: string;
  const share = (input: CommunityShareInput) => shareToCommunity({ workspaceRoot: ws, outputDir: '.open-design', today: '2026-12-27' }, input);
  const root = () => path.join(ws, '.open-design/community-share/night-market-poster/community');
  const page = (html: string) => fs.writeFile(path.join(ws, details.entryPath), html);

  beforeEach(async () => {
    ws = await fs.mkdtemp(path.join(os.tmpdir(), 'share-'));
    await fs.mkdir(path.join(ws, '.open-design/market/assets'), { recursive: true });
    await page('<!doctype html><title>Market</title><img src="assets/hero.png" alt="Lanterns">');
    await fs.writeFile(path.join(ws, '.open-design/market/assets/hero.png'), PNG);
    await fs.writeFile(path.join(ws, '.open-design/market/assets/client-notes.txt'), 'private');
    await fs.writeFile(
      path.join(ws, `${details.entryPath}.artifact.json`),
      JSON.stringify({ version: 1, kind: 'html', title: 'Market', metadata: { lineage: [{ id: 'community:lantern', title: 'Lantern', creator: { login: 'bo', githubId: 7 }, licence: 'CC-BY-4.0', url: 'https://gallery.test/x' }] } }),
    );
  });

  it('asks for the details first and writes nothing', async () => {
    const text = await share({ entryPath: details.entryPath });
    assert.match(text, /again with title, description, kind, brief, github/);
    assert.match(text, /registered as "Market"/);
    await assert.rejects(fs.stat(path.join(ws, '.open-design/community-share')));
  });

  it('packs one design and one creator that pass the gallery checks, with only the files the page loads', async () => {
    const text = await share(details);
    assert.match(text, /^# Ready to share/);
    const read = await readCommunityFolder(root());
    // The design it was remixed from is in the gallery's folder, not in this one.
    assert.deepStrictEqual(read.problems, ['community/designs/night-market-poster/design.json: lineage names "community:lantern", which isn\'t a design here or in the kit']);
    assert.deepStrictEqual(read.designs[0].files.map((f) => f.path).sort(), ['IMAGES.md', 'assets/hero.png', 'design.json', 'index.html']);
    assert.strictEqual(read.designs[0].record.licence, 'CC-BY-4.0');
    assert.deepStrictEqual(read.designs[0].record.lineage, [{ id: 'community:lantern', title: 'Lantern', creator: { login: 'bo', githubId: 7 }, licence: 'CC-BY-4.0' }]);
    assert.deepStrictEqual(read.creators.get(42), { slug: 'ana-l', login: 'Ana-L', name: 'Ana Lopez' });
  });

  it('says what becomes public and waits for a yes before the pull request into dev', async () => {
    const text = await share(details);
    assert.ok(text.indexOf('Without a clear yes') < text.indexOf('gh pr create'));
    assert.match(text, /assets\/hero\.png/);
    assert.match(text, /"Ana Lopez" and their GitHub account @Ana-L/);
    assert.match(text, /anyone may copy, change and use it, for paid work too, with credit/);
    assert.match(text, /--repo feimacode\/open-design-agent-kit --base dev --head Ana-L:community\/night-market-poster/);
  });

  it('says a page of their own becomes public, and keeps what they hide off it', async () => {
    assert.match(await share(details), /public page of their own .* from their GitHub profile, their photo, bio, website, kept up to date/);
    const text = await share({ ...details, github: { ...details.github!, hide: ['photo', 'bio'] } });
    assert.match(text, /from their GitHub profile, their website, .* Hidden: photo, bio\./);
    assert.deepStrictEqual((await readCommunityFolder(root())).creators.get(42)?.hide, ['photo', 'bio']);
    assert.match(await share({ ...details, github: { ...details.github!, hide: ['email'] } }), /github hide: a list of photo, bio, website/);
  });

  it('refuses what the gallery would refuse, and leaves no submission', async () => {
    await page('<!doctype html><img src="assets/hero.png"><script>fetch("https://x.test")</script>');
    const text = await share({ ...details, images: undefined, brief: 'short' });
    assert.match(text, /^# Not ready to share/);
    assert.match(text, /index\.html:1:/);
    assert.match(text, /IMAGES\.md: missing/);
    assert.match(text, /brief: at least 20/);
    await assert.rejects(fs.stat(root()));
  });

  it('names a file outside assets/, a missing one, and a login it cannot use', async () => {
    await fs.writeFile(path.join(ws, '.open-design/market/hero.png'), PNG);
    await page('<!doctype html><img src="hero.png">');
    assert.match(await share(details), /hero\.png: only index\.html.*assets\//);
    await page('<!doctype html><img src="assets/none.png">');
    assert.match(await share(details), /none\.png: the page loads it, but it isn't there/);
    assert.match(await share({ ...details, github: { id: 42, login: 'x; rm -rf ~' } }), /github login: a GitHub username/);
  });
});
