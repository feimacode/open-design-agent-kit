// Source-file examples (openspec add-source-file-examples): each one names a
// source inside its folder, stays inside its size budget, says its restaurant
// is fictional, and a photo book lists every photo's licence in NOTICES.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const localExamples = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'local', 'examples');
const BUDGET = { menu: 1024 * 1024, 'photo-book': 6 * 1024 * 1024 };
const LICENCE = /\b(CC0|public domain|PDM)\b/i;

async function folderBytes(dir) {
  let total = 0;
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    total += e.isDirectory() ? await folderBytes(p) : (await fs.stat(p)).size;
  }
  return total;
}

async function sourceExamples() {
  const out = [];
  for (const id of (await fs.readdir(localExamples)).sort()) {
    const manifest = JSON.parse(await fs.readFile(path.join(localExamples, id, 'open-design.json'), 'utf8').catch(() => '{}'));
    if (manifest?.od?.source) out.push({ id, source: manifest.od.source, dir: path.join(localExamples, id) });
  }
  return out;
}

test('there are three menu examples and their sources exist', async () => {
  const all = await sourceExamples();
  assert.equal(all.filter((e) => e.source.kind === 'menu').length, 3);
  // The photo book example lives in awesome-open-design: its photos would add 5.5 MB to every package.
  assert.equal(all.filter((e) => e.source.kind === 'photo-book').length, 0);
  for (const e of all) {
    await fs.access(path.join(e.dir, e.source.file));
    await fs.access(path.join(e.dir, 'example.html'));
    if (e.source.kind === 'photo-book') await fs.access(path.join(e.dir, e.source.photos));
  }
});

test('source-file examples stay inside their size budget', async () => {
  for (const e of await sourceExamples()) {
    const bytes = await folderBytes(e.dir);
    assert.ok(bytes < BUDGET[e.source.kind], `${e.id} is ${(bytes / 1048576).toFixed(2)} MB; the budget for a ${e.source.kind} example is ${BUDGET[e.source.kind] / 1048576} MB`);
  }
});

test('menu examples are fictional and keep their data file beside them', async () => {
  for (const e of (await sourceExamples()).filter((x) => x.source.kind === 'menu')) {
    const menu = JSON.parse(await fs.readFile(path.join(e.dir, e.source.file), 'utf8'));
    assert.match(menu.footer?.note ?? '', /fictional/i, `${e.id}: the footer says the restaurant is fictional`);
    if (menu.source?.data) {
      assert.ok(!menu.source.data.includes('/'), `${e.id}: source.data is a file name in the example folder`);
      await fs.access(path.join(e.dir, menu.source.data));
    }
  }
});

test('every photo in a photo book example has a public-domain licence in NOTICES.md', async () => {
  for (const e of (await sourceExamples()).filter((x) => x.source.kind === 'photo-book')) {
    const notices = await fs.readFile(path.join(e.dir, 'NOTICES.md'), 'utf8');
    for (const photo of (await fs.readdir(path.join(e.dir, e.source.photos))).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
      const line = notices.split('\n').find((l) => l.includes(photo));
      assert.ok(line, `${e.id}: ${photo} isn't in NOTICES.md`);
      assert.match(line, LICENCE, `${e.id}: ${photo} has no CC0 or public-domain licence in NOTICES.md`);
      assert.match(line, /https?:\/\//, `${e.id}: ${photo} has no source URL in NOTICES.md`);
    }
  }
});
