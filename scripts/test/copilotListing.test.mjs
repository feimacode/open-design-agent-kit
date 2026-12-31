// The Copilot build refuses what the awesome-copilot marketplace would refuse
// (scripts/build-copilot-plugin.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listingProblems } from '../build-copilot-plugin.mjs';

const problems = (rel, text) => listingProblems(new Map([[rel, Buffer.from(text)]]));

test('refuses a manifest field outside Agent Plugins 1.0', () => {
  assert.deepEqual(problems('plugin.json', '{"name":"x","version":"1.0.0"}'), []);
  assert.match(problems('plugin.json', '{"name":"x","icon":"./assets/icon.png"}')[0], /"icon"/);
});

test('refuses frontmatter that is not valid YAML, every time it is asked', () => {
  const bad = '---\nname: x\ndescription: restore a version: that is a library\n---\n\nBody\n';
  assert.match(problems('skills/x/SKILL.md', bad)[0], /not valid YAML/);
  assert.match(problems('skills/x/SKILL.md', bad)[0], /not valid YAML/);
  assert.deepEqual(problems('skills/x/SKILL.md', bad.replace('version: that', 'version; that')), []);
});
