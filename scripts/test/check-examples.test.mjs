import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const tsx = path.join(root, 'node_modules', '.bin', 'tsx');
const run = (code) => JSON.parse(execFileSync(tsx, ['-e', `import * as m from './scripts/check-examples.ts'; ${code}`], { cwd: root, encoding: 'utf8' }));

test('CDN scripts are rewritten to the local substitutes, other URLs kept', () => {
  const html = [
    '<script src="https://cdn.tailwindcss.com"></script>',
    '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>',
    '<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0"></script>',
    '<script src="https://cdn.jsdelivr.net/npm/lodash@4/lodash.min.js"></script>',
  ].join('\n');
  const out = run(`process.stdout.write(JSON.stringify(m.substituteCdnScripts(${JSON.stringify(html)}, '../../_vendor')))`);
  assert.match(out.html, /src="\.\.\/\.\.\/_vendor\/@tailwindcss\/browser\/dist\/index\.global\.js"/);
  assert.match(out.html, /"three":"\.\.\/\.\.\/_vendor\/three\/build\/three\.module\.js"/);
  assert.match(out.html, /"three\/addons\/":"\.\.\/\.\.\/_vendor\/three\/examples\/jsm\/"/);
  assert.match(out.html, /_vendor\/chart\.js\/dist\/chart\.umd\.js/);
  assert.match(out.html, /cdn\.jsdelivr\.net\/npm\/lodash@4/);
  assert.deepEqual(out.substitutes, ['chart.js', 'tailwindcss (v4 browser build for the v3 play CDN)', 'three']);
});

test('only featured examples with errors or a failed run are problems', () => {
  const card = {
    $comment: '',
    generatedAt: '2026-12-23',
    examples: {
      a: { mode: 'image', tier: 'featured', ok: true, errors: 2, warnings: 0, codes: { overflow: 2 } },
      b: { mode: 'image', tier: 'featured', ok: false, errors: 0, warnings: 0, codes: {}, failure: 'timeout' },
      c: { mode: 'deck', tier: 'listed', ok: true, errors: 9, warnings: 1, codes: { contrast: 9, emoji: 1 } },
      d: { mode: 'deck', tier: 'featured', ok: true, errors: 0, warnings: 4, codes: { emoji: 4 } },
    },
  };
  const out = run(`process.stdout.write(JSON.stringify({ problems: m.featuredProblems(${JSON.stringify(card)}), md: m.summaryMarkdown(${JSON.stringify(card)}) }))`);
  assert.deepEqual(out.problems, ['a: featured but has 2 check error(s) (overflow)', 'b: featured but its check failed: timeout']);
  assert.match(out.md, /4 examples checked 2026-12-23: 2 with errors, 1 with warnings only, 0 clean, 1 failed to check\./);
  assert.match(out.md, /\| c \| listed \| 9 \| 1 \| contrast, emoji \|/);
});
