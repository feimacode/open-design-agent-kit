import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { applyTierOrder, checkExampleTiers, parseExampleTiers, resolveExampleTiers } from '../exampleTiers.mjs';

async function fixture(tiers, scorecard) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-tiers-'));
  for (const id of ['poster-new', 'poster-old', 'deck-a', 'deck-b']) await fs.mkdir(path.join(root, 'examples', id), { recursive: true });
  await fs.writeFile(path.join(root, 'example-tiers.json'), JSON.stringify(tiers));
  const card = path.join(root, 'example-scorecard.json');
  if (scorecard) await fs.writeFile(card, JSON.stringify(scorecard));
  return { root, card };
}

test('resolve: replaces hides the original, an explicit tier wins, featured keeps file order', () => {
  const t = resolveExampleTiers(parseExampleTiers({ $c: 'x', 'deck-b': { tier: 'featured' }, 'poster-new': { tier: 'featured', replaces: ['poster-old'] }, 'deck-a': { replaces: ['deck-b'] } }));
  assert.deepEqual(t.get('poster-old'), { tier: 'hidden', reason: 'Replaced by poster-new.' });
  assert.equal(t.get('deck-b').tier, 'featured');
  assert.equal(t.get('deck-b').order, 0);
  assert.equal(t.get('poster-new').order, 1);
  const back = resolveExampleTiers(parseExampleTiers({ 'poster-new': { tier: 'hidden', reason: 'r', replaces: ['poster-old'] } }));
  assert.equal(back.get('poster-old'), undefined);
});

test('applyTierOrder puts featured first and drops hidden', () => {
  const t = resolveExampleTiers(parseExampleTiers({ 'deck-b': { tier: 'featured' }, 'deck-a': { tier: 'hidden', reason: 'broken' } }));
  assert.deepEqual(applyTierOrder(['deck-a', 'poster-new', 'deck-b'], t, (x) => x), ['deck-b', 'poster-new']);
});

test('check: unknown ids, bad tiers, hidden without reason, unknown replaces', async () => {
  const { root, card } = await fixture({ nope: { tier: 'listed' }, 'deck-a': { tier: 'shiny' }, 'deck-b': { tier: 'hidden' }, 'poster-new': { replaces: ['gone', 'poster-new'] } });
  const problems = await checkExampleTiers(root, card);
  assert.ok(problems.some((p) => p.includes('nope: unknown example id')));
  assert.ok(problems.some((p) => p.includes('deck-a: tier must be one of')));
  assert.ok(problems.some((p) => p.includes('deck-b: a hidden example needs a reason')));
  assert.ok(problems.some((p) => p.includes('replaces unknown example "gone"')));
  assert.ok(problems.some((p) => p.includes('replaces itself')));
});

test('check: featured must be error-free in the scorecard', async () => {
  const missing = await fixture({ 'deck-a': { tier: 'featured' } });
  assert.match((await checkExampleTiers(missing.root, missing.card))[0], /deck-a: featured but missing/);
  const failing = await fixture({ 'deck-a': { tier: 'featured' } }, { examples: { 'deck-a': { ok: true, errors: 2, warnings: 0 } } });
  assert.match((await checkExampleTiers(failing.root, failing.card))[0], /2 check error/);
  const clean = await fixture({ 'deck-a': { tier: 'featured' } }, { examples: { 'deck-a': { ok: true, errors: 0, warnings: 3 } } });
  assert.deepEqual(await checkExampleTiers(clean.root, clean.card), []);
});
