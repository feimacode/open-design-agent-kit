import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { COMMUNITY_INDEX_FILE, fetchCommunityIndex } from '../fetch-community-index.mjs';

async function assets(live) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'community-index-'));
  await fs.writeFile(path.join(dir, 'gallery-site.json'), JSON.stringify({ url: 'https://gallery.test/', live }));
  await fs.writeFile(path.join(dir, COMMUNITY_INDEX_FILE), 'old');
  return dir;
}
const kept = (dir) => fs.readFile(path.join(dir, COMMUNITY_INDEX_FILE), 'utf8').catch(() => undefined);

test('a package made before the gallery is live has no list and asks for nothing', async () => {
  const dir = await assets(false);
  await fetchCommunityIndex(dir, () => assert.fail('asked'));
  assert.equal(await kept(dir), undefined);
});

test('the live list goes in, and a gallery that is down never stops a release or leaves an old list', async () => {
  const dir = await assets(true);
  await fetchCommunityIndex(dir, async (url) => (assert.equal(url, 'https://gallery.test/community/index.json'), Response.json({ version: 1, designs: [{ id: 'community:a' }] })));
  assert.equal(JSON.parse(await kept(dir)).designs.length, 1);
  assert.match(await fetchCommunityIndex(dir, async () => new Response('', { status: 503 })), /WARNING.*503/);
  assert.equal(await kept(dir), undefined);
});
