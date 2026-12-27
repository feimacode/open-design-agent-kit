import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { CommunityCatalogue, ContentIndex } from '@feimacode/open-design-agent-kit-core';
import { buildCommunityIndex } from '@feimacode/open-design-agent-kit-core/src/community/communityFolder';
import { runExamples, runRemix } from '../../exampleCommands';

const SITE = 'https://gallery.example/';

/** A content index with one example of ours and one community design, and what the command printed. */
async function setup(): Promise<{ index: ContentIndex; cwd: string; run(command: () => Promise<number>): Promise<{ code: number; text: string }> }> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-examples-'));
  const assets = path.join(root, 'assets');
  await fs.mkdir(path.join(assets, 'examples/holo'), { recursive: true });
  await fs.writeFile(path.join(assets, 'examples/holo/SKILL.md'), '---\nname: holo\ndescription: Ours.\nod:\n  mode: prototype\n---\n');
  await fs.writeFile(path.join(assets, 'examples/holo/example.html'), '<!doctype html><h1>Holo</h1>');
  await fs.writeFile(path.join(assets, 'gallery-site.json'), JSON.stringify({ url: SITE, live: true }));
  const html = Buffer.from('<!doctype html><title>Market</title><h1>Market</h1>');
  const list = buildCommunityIndex(
    [{ slug: 'market', id: 'community:market', level: 'listed', record: { title: 'Market', description: 'A design somebody shared.', kind: 'poster', tags: [], creatorId: 42, licence: 'CC-BY-4.0', brief: 'A poster for a market.', submitted: '2026-12-01' }, creator: { slug: 'ana', login: 'ana-l', name: 'Ana' }, files: [{ path: 'index.html', data: html }] }],
    (rel) => SITE + rel,
  );
  const get = (async (url: string) => new Response(url.endsWith('index.json') ? JSON.stringify(list) : new Uint8Array(html))) as unknown as typeof fetch;
  const cwd = path.join(root, 'work');
  await fs.mkdir(cwd);
  return {
    index: new ContentIndex(assets, undefined, undefined, new CommunityCatalogue({ cacheDir: path.join(root, 'cache'), fetch: get })),
    cwd,
    async run(command) {
      const lines: string[] = [];
      const { log, error } = console;
      console.log = console.error = (line: string) => void lines.push(line);
      try {
        return { code: await command(), text: lines.join('\n') };
      } finally {
        Object.assign(console, { log, error });
      }
    },
  };
}

describe('examples and remix commands', () => {
  it('lists our examples and the community’s, with who made them', async () => {
    const { index, run } = await setup();
    const all = await run(() => runExamples(undefined, {}, index));
    assert.match(all.text, /community:market {2}Market {2}\(community, by @ana-l, CC BY 4\.0\)/);
    assert.match(all.text, /od:prototype:holo/);
    assert.doesNotMatch((await run(() => runExamples(undefined, { community: true }, index))).text, /holo/);
    assert.match((await run(() => runExamples('nothing like it', {}, index))).text, /No remixable examples match/);
  });

  it('starts a design from one, with its credit, and refuses an unknown id', async () => {
    const { index, cwd, run } = await setup();
    const done = await run(() => runRemix('community:market', {}, cwd, index));
    assert.strictEqual(done.code, 0, done.text);
    assert.match(done.text, /needs credit to them/);
    const entry = /to (\S+)\. See/.exec(done.text)![1];
    assert.match(await fs.readFile(path.join(cwd, entry), 'utf8'), /Market/);
    assert.match(await fs.readFile(path.join(cwd, `${entry}.artifact.json`), 'utf8'), /"login": "ana-l"/);
    const unknown = await run(() => runRemix('community:nope', {}, cwd, index));
    assert.strictEqual(unknown.code, 1);
    assert.match(unknown.text, /no community design/);
  });
});
