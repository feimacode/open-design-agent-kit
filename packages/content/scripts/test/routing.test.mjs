// The hand-authored overviews route a clear request straight to its task
// (site audit, redesign, explore…) instead of asking "what would you like to
// make?" first. Guard that every task prompt a host gets is routed, and that
// the "don't ask when the request is clear" rule stays in place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalPrompts, promptIsForHost, promptIsForVariant } from '../localPrompts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const packages = path.resolve(here, '..', '..', '..');
const assetsRoot = path.join(packages, 'content', 'assets', 'open-design');
const OVERVIEWS = [
  { host: 'claude', file: path.join(packages, 'claude-plugin-local', 'skills', 'feima-design', 'SKILL.md') },
  // The hosted plugin's overview routes only the skills it carries (openspec add-hosted-skill-sets).
  { host: 'claude', variant: 'hosted', file: path.join(packages, 'claude-plugin', 'skills', 'feima-design', 'SKILL.md') },
  { host: 'vscode', file: path.join(packages, 'vscode', 'instructions', 'open-design.instructions.md') },
];

function routingRegion(text) {
  const match = text.match(/<!-- routing:start -->([\s\S]*?)<!-- routing:end -->/);
  assert.ok(match, 'missing <!-- routing:start --> … <!-- routing:end --> region');
  return match[1];
}

for (const { host, file, variant = 'local' } of OVERVIEWS) {
  test(`${host} ${variant} overview routes every task before the flow and asks only when unclear`, async () => {
    const text = await fs.readFile(file, 'utf8');
    const region = routingRegion(text);
    assert.ok(text.indexOf('<!-- routing:end -->') < text.indexOf('1. Call `list_feima_design_skills`'), 'routing comes before the build flow');
    const tasks = (await loadLocalPrompts(assetsRoot)).filter((p) => p.modelTrigger && promptIsForHost(p, host) && promptIsForVariant(p, variant));
    assert.ok(tasks.length > 10);
    const missing = tasks.map((p) => p.name).filter((name) => !region.includes(`\`${name}\``));
    assert.deepEqual(missing, [], 'task prompts the routing region does not name');
    assert.match(region, /don't open with "what would you like to make\?"/);
    assert.match(region, /in order without stopping/);
    assert.match(region, /only when the request names no task/);
  });
}

test('photo book changes go to the book tool, not HTML edits', async () => {
  const prompts = await loadLocalPrompts(assetsRoot);
  const book = prompts.find((p) => p.name === 'feima-design-photo-book');
  const edit = prompts.find((p) => p.name === 'feima-design-edit');
  assert.ok(book && edit);
  for (const p of [book, edit]) assert.match(p.body, /edit_feima_design_photo_book/, `${p.name} names the book tool`);
  assert.match(book.body, /resolvedCommentIds/);
  for (const { file } of OVERVIEWS) assert.match(routingRegion(await fs.readFile(file, 'utf8')), /edit_feima_design_photo_book/);
});

test('menu changes go to the menu tool, not HTML edits', async () => {
  const prompts = await loadLocalPrompts(assetsRoot);
  const menu = prompts.find((p) => p.name === 'feima-design-menu');
  const edit = prompts.find((p) => p.name === 'feima-design-edit');
  assert.ok(menu && edit);
  for (const p of [menu, edit]) assert.match(p.body, /edit_feima_design_menu/, `${p.name} names the menu tool`);
  assert.match(menu.body, /resolvedCommentIds/);
  assert.match(menu.body, /sync_feima_design_menu/);
  assert.match(menu.body, /confirm/, 'prices read from a photo, PDF or website are confirmed');
  for (const { file } of OVERVIEWS) assert.match(routingRegion(await fs.readFile(file, 'utf8')), /edit_feima_design_menu/);
});
