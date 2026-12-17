import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const manifestPath = path.join(root, 'packages', 'vscode', 'package.json');

test('the VS Code get-started walkthrough prefills the photo-book command without submitting it', async () => {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const walkthrough = manifest.contributes.walkthroughs.find((item) => item.id === 'getStarted');
  assert.ok(walkthrough, 'getStarted walkthrough exists');

  const step = walkthrough.steps.find((item) => item.id === 'photoBook');
  assert.ok(step, 'photoBook step exists');
  assert.equal(step.title, 'Make a photo book');
  assert.match(step.description, /folder on your computer/);
  assert.match(step.description, /`\.\/Japan`/);

  const command = step.description.match(/\[Start a photo book\]\(command:workbench\.action\.chat\.open\?([^)]+)\)/);
  assert.ok(command, 'step links to Copilot Chat');
  const args = JSON.parse(decodeURIComponent(command[1]));
  assert.equal(args.query, '/feima-design-photo-book ');
  assert.equal(args.isPartialQuery, true, 'the command is only prefilled');

  assert.equal(step.media.markdown, 'media/walkthrough/photo-book.md');
  const markdownPath = path.join(root, 'packages', 'vscode', step.media.markdown);
  const markdown = await fs.readFile(markdownPath, 'utf8');
  assert.match(markdown, /^# Make a photo book/m);
  assert.match(markdown, /`\.\/Japan`/);
  assert.match(markdown, /\[Read the guide\]\(https:\/\/github\.com\/feimacode\/open-design-agent-kit\/blob\/main\/docs\/guides\/photo-albums\.md\)/);
});
test('the VS Code get-started walkthrough prefills the explore command after the first-design step', async () => {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const walkthrough = manifest.contributes.walkthroughs.find((item) => item.id === 'getStarted');
  const ids = walkthrough.steps.map((item) => item.id);
  assert.equal(ids[ids.indexOf('generate') + 1], 'explore', 'explore comes right after generate');

  const step = walkthrough.steps.find((item) => item.id === 'explore');
  assert.equal(step.title, 'Explore design directions');
  const command = step.description.match(/\[Explore directions\]\(command:workbench\.action\.chat\.open\?([^)]+)\)/);
  assert.ok(command, 'step links to Copilot Chat');
  const args = JSON.parse(decodeURIComponent(command[1]));
  assert.equal(args.query, '/feima-design-explore ');
  assert.equal(args.isPartialQuery, true, 'the command is only prefilled');

  const markdown = await fs.readFile(path.join(root, 'packages', 'vscode', step.media.markdown), 'utf8');
  assert.match(markdown, /^# Explore design directions/m);
  assert.match(markdown, /docs\/guides\/explore-directions\.md/);
});