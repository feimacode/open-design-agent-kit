// Hosted and local skill text (openspec add-hosted-skill-sets).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { forVariant, loadLocalPrompts, promptIsForVariant, renderPromptBody, variantRegionProblems } from '../localPrompts.mjs';
import { hiddenToolNames, hiddenToolsIn } from '../check-hosted-skills.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const packages = path.resolve(here, '..', '..', '..');
const assetsRoot = path.join(packages, 'content', 'assets', 'open-design');

const SAMPLE = 'A\n<!-- local-only -->Pass the path.<!-- /local-only --><!-- hosted-only -->Attach it.<!-- /hosted-only -->\nB\n   <!-- local-only -->\n   Local para\n   <!-- /local-only -->\n<!-- hosted-only -->\nHosted para\n<!-- /hosted-only -->\nC\n';

test('local render keeps local text and drops hosted text', () => {
  assert.equal(forVariant(SAMPLE, 'local'), 'A\nPass the path.\nB\n   Local para\nC\n');
});

test('hosted render keeps hosted text and drops local text', () => {
  assert.equal(forVariant(SAMPLE, 'hosted'), 'A\nAttach it.\nB\nHosted para\nC\n');
});

test('text without regions is unchanged in both renders', () => {
  const text = 'Plain text\n\n<!-- claude-only -->kept<!-- /claude-only -->\n';
  assert.equal(forVariant(text, 'local'), text);
  assert.equal(forVariant(text, 'hosted'), text);
});

test('nested, unopened and unclosed regions are reported', () => {
  assert.equal(variantRegionProblems(SAMPLE).length, 0);
  assert.equal(variantRegionProblems('<!-- local-only -->a<!-- hosted-only -->b<!-- /hosted-only --><!-- /local-only -->').length > 0, true);
  assert.equal(variantRegionProblems('a<!-- /local-only -->').length, 1);
  assert.equal(variantRegionProblems('<!-- hosted-only -->a').length, 1);
});

test('an unknown variant is refused', () => {
  assert.throws(() => forVariant('x', 'cloud'), /Unknown variant/);
});

test('every task prompt says how it behaves hosted, and none-skills stay local', async () => {
  const prompts = await loadLocalPrompts(assetsRoot);
  for (const p of prompts) assert.ok(['full', 'partial', 'none'].includes(p.hosted), `${p.name} has hosted: ${p.hosted}`);
  const none = prompts.filter((p) => p.hosted === 'none').map((p) => p.name).sort();
  assert.deepEqual(none, ['feima-design-docs', 'feima-design-preview', 'feima-design-recurring', 'feima-design-site-audit']);
  for (const p of prompts) {
    assert.equal(promptIsForVariant(p, 'local'), true);
    assert.equal(promptIsForVariant(p, 'hosted'), p.hosted !== 'none');
  }
});

test('a prompt without the hosted field fails to load', async () => {
  const root = await fs.mkdtemp(path.join(packages, '..', '.tmp-hosted-'));
  try {
    await fs.mkdir(path.join(root, 'prompts'));
    await fs.writeFile(path.join(root, 'voice.md'), 'Voice.\n');
    await fs.writeFile(path.join(root, 'prompts', 'x.md'), '---\nname: x\ndescription: y\n---\n\n{{brief}}\n\n{{voice}}\n');
    await assert.rejects(loadLocalPrompts(root), /hosted/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('hidden tools come from the server list and match whole words', async () => {
  const names = await hiddenToolNames();
  assert.ok(names.includes('audit_feima_design_site'));
  assert.ok(names.includes('read_feima_design_source'));
  assert.deepEqual(hiddenToolsIn('call `audit_feima_design_site` now', names), ['audit_feima_design_site']);
  assert.deepEqual(hiddenToolsIn('call audit_feima_design_sites', names), []);
});

test('partial prompts name hidden tools only in local text', async () => {
  const names = await hiddenToolNames();
  const prompts = (await loadLocalPrompts(assetsRoot)).filter((p) => p.hosted === 'partial');
  assert.ok(prompts.length >= 5);
  for (const p of prompts) {
    assert.deepEqual(hiddenToolsIn(renderPromptBody(p, '', 'mcp', 'hosted'), names), [], p.name);
  }
  const deck = prompts.find((p) => p.name === 'feima-design-deck-from-source');
  assert.match(renderPromptBody(deck, '', 'claude', 'local'), /read_feima_design_source/);
});
