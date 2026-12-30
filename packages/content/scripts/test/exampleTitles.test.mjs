import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkExampleTitles, parseExampleTitles } from '../exampleTitles.mjs';

const examples = new Map([
  ['neon-grid', { name: 'neon-grid', hidden: false }],
  ['old-page', { name: 'old-page', hidden: true }],
  ['menu', { name: 'Bistro menu', hidden: false }],
]);

test('names: comments and values that are not text are left out', () => {
  assert.deepEqual([...parseExampleTitles({ $comment: 'x', 'neon-grid': ' Neon grid ', menu: 3, 'old-page': '' })], [['neon-grid', 'Neon grid']]);
  assert.equal(parseExampleTitles([]).size, 0);
});

test('names: a shown example needs one; unknown folders and shared names fail', () => {
  assert.deepEqual(checkExampleTitles(new Map([['neon-grid', 'Neon grid']]), examples), []);
  assert.match(checkExampleTitles(new Map(), examples).join(), /^"neon-grid" has no display name/);
  const bad = checkExampleTitles(new Map([['neon-grid', 'Neon'], ['menu', 'neon'], ['gone', 'Gone']]), examples);
  assert.equal(bad.length, 2);
  assert.match(bad.join(), /"menu" and "neon-grid" are both named "neon"/);
  assert.match(bad.join(), /"gone" is not an example/);
});
