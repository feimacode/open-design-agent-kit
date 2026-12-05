import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criticLine, preferenceLine, ruleComparison } from '../evals/lib.mjs';
import { judgePairs, kitResult, pairsToJudge, parseVerdict } from '../evals/judge.mjs';
import { renderScorecard, resultSections } from '../evals/scorecard.mjs';

const design = (warnings, extra = {}) => ({ checkOk: true, errors: {}, warnings, ...extra });

test('ruleComparison gives each rule its share per arm, sorted by the difference', () => {
  const scores = [
    { arm: 'kit', brief: 'a', repeat: 1, designs: [design({ contrast: 1 }), design({})] },
    { arm: 'bare', brief: 'a', repeat: 1, designs: [design({ contrast: 2, 'slop-glow': 1 }), design({ 'slop-glow': 1 })] },
  ];
  const table = ruleComparison(scores).split('\n');
  assert.equal(table[2], '| `slop-glow` | 0% | 100% | +100 pts |');
  assert.equal(table[3], '| `contrast` | 50% | 50% | +0 pts |');
  assert.equal(ruleComparison(scores.slice(0, 1)), undefined);
});

test('the judge sees the pair in random order and the kit result follows the order', async () => {
  assert.equal(kitResult('first', true), 'win');
  assert.equal(kitResult('first', false), 'loss');
  assert.equal(kitResult('same', true), 'tie');
  assert.deepEqual(parseVerdict('Sure: {"pick":"second","why":"Clearer."}'), { pick: 'second', why: 'Clearer.' });
  assert.equal(parseVerdict('{"pick":"both"}'), undefined);
  const scores = [
    { arm: 'kit', brief: 'a', repeat: 1, designs: [design({}, { screenshot: new URL(import.meta.url).pathname })] },
    { arm: 'bare', brief: 'a', repeat: 1, designs: [design({}, { screenshot: new URL(import.meta.url).pathname })] },
    { arm: 'kit', brief: 'b', repeat: 1, designs: [] },
  ];
  const pairs = pairsToJudge(scores);
  assert.equal(pairs.length, 1);
  const seen = [];
  const call = async ({ messages }) => {
    seen.push(messages);
    return { choices: [{ message: { content: '{"pick":"first","why":"Better hierarchy."}' } }] };
  };
  const out = await judgePairs({ pairs, briefsById: new Map([['a', { request: 'A poster' }]]), endpoint: {}, random: () => 0.9, call });
  assert.equal(out[0].result, 'loss', 'kit shown second, first picked');
  assert.match(seen[0][1].content[0].text, /A poster/);
  assert.doesNotMatch(JSON.stringify(seen[0][1].content.filter((p) => p.type === 'text')), /kit|bare/i);
  assert.match(preferenceLine(out), /won 0, tied 0 and lost 1 of 1 pairs/);
});

test('criticLine counts verdicts', () => {
  assert.equal(criticLine([{ designs: [{ critic: { verdict: 'ship' } }, { critic: { verdict: 'polish' } }, {}] }]), 'Critic verdicts: ship 1, polish 1, rework 0 (of 2 designs with a critique).');
});

test('the scorecard takes the newest evidence of each kind from RESULTS.md', () => {
  const results = `# Results\n\n## 2026-12-01 — old\n\n- Kit: 0.5.0\n\nCritic verdicts: ship 1, polish 0, rework 0 (of 1 designs with a critique).\n\n## 2026-12-05 — two arms\n\n- Kit: 0.6.0\n\nPer rule, the share of designs each check fired on:\n\n| Rule | A | B | D |\n|---|---|---|---|\n| \`contrast\` | 0% | 50% | +50 pts |\n\nBlind preference (judge, random order, no labels): the kit's design won 3, tied 1 and lost 1 of 5 pairs.\n`;
  assert.equal(resultSections(results).length, 2);
  const card = renderScorecard({ calibratedAt: null, rules: {} }, results);
  assert.match(card, /\| `contrast` \| 0% \| 50% \| \+50 pts \|\n\nFrom \(2026-12-05, kit 0\.6\.0/);
  assert.match(card, /won 3, tied 1 and lost 1 of 5 pairs\. From \(2026-12-05/);
  assert.match(card, /Critic verdicts: ship 1.*From \(2026-12-01, kit 0\.5\.0/);
  assert.match(card, /Not calibrated yet/);
});
