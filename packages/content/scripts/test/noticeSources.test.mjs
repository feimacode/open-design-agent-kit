import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkNoticeSources } from '../noticeSources.mjs';

const assetsRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'open-design');
const row = { id: 'kit', name: 'Kit', url: 'https://github.com/Some/Kit', licence: 'MIT', file: 'LICENSE-kit.txt', used: 'Decks.', gallery: true };

async function fixture(sources, files, skill) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-notices-'));
  await fs.mkdir(path.join(root, 'notices'));
  await fs.writeFile(path.join(root, 'notices', 'sources.json'), JSON.stringify({ sources }));
  for (const f of files) await fs.writeFile(path.join(root, 'notices', f), 'text');
  await fs.mkdir(path.join(root, 'examples', 'deck'), { recursive: true });
  await fs.writeFile(path.join(root, 'examples', 'deck', 'SKILL.md'), skill);
  return root;
}
const skill = (repo, licence) => `---\nname: deck\nod:\n  upstream: "https://github.com/${repo}/tree/main/x"\n  upstream_license: ${licence}\n---\n`;

test('every shipped licence has a row, and every stated upstream licence is there', async () => {
  assert.deepEqual(await checkNoticeSources(assetsRoot), []);
});

test('a complete folder passes, whatever the case of the address', async () => {
  assert.deepEqual(await checkNoticeSources(await fixture([row], ['LICENSE-kit.txt'], skill('some/kit', 'MIT'))), []);
});

test('reports a text without a row, a row without a text, and an upstream without either', async () => {
  const problems = await checkNoticeSources(await fixture([row], ['LICENSE-other.txt'], skill('new/one', 'MIT')));
  assert.equal(problems.length, 3);
  assert.match(problems[0], /LICENSE-kit\.txt doesn't exist/);
  assert.match(problems[1], /LICENSE-other\.txt has no row/);
  assert.match(problems[2], /new\/one \(MIT\), used by examples\/deck/);
});

test('reports a licence that differs from the row', async () => {
  const problems = await checkNoticeSources(await fixture([row], ['LICENSE-kit.txt'], skill('some/kit', 'Apache-2.0')));
  assert.match(problems[0], /some\/kit \(Apache-2\.0\)/);
});

test('a skill that states no licence still needs a row, unless it only points to the project', async () => {
  const text = '---\nname: s\nod:\n  upstream: "https://github.com/new/one"\n---\n';
  const problems = await checkNoticeSources(await fixture([row], ['LICENSE-kit.txt'], `${text}How to do it.\n`));
  assert.deepEqual(problems, ['new/one, used by examples/deck, has no matching row in sources.json']);
  assert.deepEqual(await checkNoticeSources(await fixture([row], ['LICENSE-kit.txt'], `${text}This catalogue entry advertises the skill in OpenDesign.\n`)), []);
});
