import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkGalleryGrade, contentProblems, imageProblems, recordProblems, webpSize } from '../galleryGrade.mjs';

const good = { brief: 'A poster for a Friday gig at a small Melbourne venue.', check: { errors: 0, warnings: 2, at: '2026-12-30', kit: '0.7.0' }, critic: { verdict: 'ship', appeal: 4 }, panel: { by: 'Iven', score: 4, at: '2026-12-31' } };
// A 1×1 lossy WebP header with the given size.
function webp(width, height, pad = 0) {
  const b = Buffer.alloc(30 + pad);
  b.write('RIFF', 0, 'ascii');
  b.write('WEBP', 8, 'ascii');
  b.write('VP8 ', 12, 'ascii');
  b.writeUInt16LE(width, 26);
  b.writeUInt16LE(height, 28);
  return b;
}
const page = (body, lang = 'en') => `<!doctype html><html lang="${lang}"><head><title>Feima Design</title><style>.x{}</style></head><body>${body}</body></html>`;

test('a record passes only when all three gates passed', () => {
  assert.deepEqual(recordProblems(good), []);
  assert.match(recordProblems({ ...good, critic: { verdict: 'polish', appeal: 4 } }).join(), /gate 2 needs ship/);
  assert.match(recordProblems({ ...good, critic: { verdict: 'ship', appeal: 3 } }).join(), /appeal 3; gate 2 needs 4/);
  assert.match(recordProblems({ ...good, panel: { by: 'Iven', score: 3, at: 'x' } }).join(), /score 3; gate 3 needs 4/);
  assert.match(recordProblems({ ...good, check: { errors: 1, warnings: 0, at: 'x' } }).join(), /1 error/);
  assert.match(recordProblems({}).join(), /brief/);
});

test('content lint: product names in visible text, lang, deck slides', () => {
  assert.deepEqual(contentProblems(page('<h1>Night Market</h1><!-- Open Design -->'), 'prototype'), []);
  assert.match(contentProblems(page('<h1>HTML Anything</h1>'), 'prototype').join(), /names "HTML Anything"/);
  assert.match(contentProblems('<html><body>x</body></html>', 'prototype').join(), /no lang/);
  assert.match(contentProblems(page('<section class="slide">1</section>'.repeat(6)), 'deck').join(), /6 slides; a gallery deck has at least 8/);
  assert.deepEqual(contentProblems(page('<section class="slide">1</section>'.repeat(8)), 'deck'), []);
});

test('images: listed, WebP, small and within budget', async () => {
  assert.deepEqual(webpSize(webp(1200, 800)), { width: 1200, height: 800 });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-grade-img-'));
  await fs.mkdir(path.join(dir, 'assets'));
  await fs.writeFile(path.join(dir, 'assets', 'hero.webp'), webp(2400, 1600, 300 * 1024));
  await fs.writeFile(path.join(dir, 'assets', 'band.jpg'), Buffer.alloc(200 * 1024));
  await fs.writeFile(path.join(dir, 'IMAGES.md'), '- hero.webp: Openverse, CC0, https://example.org/photo\n');
  const problems = await imageProblems(dir);
  assert.ok(problems.some((p) => p.startsWith('assets/band.jpg: not listed')));
  assert.ok(problems.some((p) => p.startsWith('assets/band.jpg: images are WebP')));
  assert.ok(problems.some((p) => /hero\.webp: 2400×1600; at most 1600/.test(p)));
  assert.ok(problems.some((p) => /images total 500 KB; the budget is 400 KB/.test(p)));
});

test('new overlay examples need a record; baseline ones and featured upstream ones are only noted', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-grade-'));
  const local = path.join(root, 'local');
  const assets = path.join(root, 'assets');
  for (const id of ['old-one', 'new-one', 'graded']) await fs.mkdir(path.join(local, 'examples', id), { recursive: true });
  await fs.mkdir(path.join(assets, 'examples', 'upstream-star'), { recursive: true });
  await fs.writeFile(path.join(local, 'gallery-grade-baseline.json'), JSON.stringify({ examples: ['old-one'] }));
  await fs.writeFile(path.join(local, 'examples', 'graded', 'gallery-grade.json'), JSON.stringify(good));
  await fs.writeFile(path.join(local, 'examples', 'graded', 'example.html'), page('<h1>Gig night</h1>'));
  const tiers = new Map([['upstream-star', { tier: 'featured', order: 0 }]]);
  const { problems, notes } = await checkGalleryGrade({ localRoot: local, assetsRoot: assets, tiers, modeOf: () => 'prototype' });
  assert.deepEqual(problems, ['new-one: new examples need gallery-grade.json (see docs/contributing/examples.md)']);
  assert.deepEqual(notes, ['upstream-star: featured without gallery-grade.json; it predates the gallery-grade bar']);
});
