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


test('the VS Code get-started walkthrough prefills the restaurant-menu command without submitting it', async () => {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const walkthrough = manifest.contributes.walkthroughs.find((item) => item.id === 'getStarted');
  assert.ok(walkthrough, 'getStarted walkthrough exists');

  const step = walkthrough.steps.find((item) => item.id === 'menu');
  assert.ok(step, 'menu step exists');
  assert.equal(step.title, 'Make a restaurant menu');
  assert.deepEqual(
    walkthrough.steps.slice(walkthrough.steps.indexOf(step) - 1, walkthrough.steps.indexOf(step) + 2).map((item) => item.id),
    ['photoBook', 'menu', 'export'],
  );
  assert.match(step.description, /printed menu/);
  assert.match(step.description, /QR-code phone menu/);
  assert.match(step.description, /screen menu board/);
  assert.match(step.description, /one menu file/);

  const command = step.description.match(/\[Start a restaurant menu\]\(command:workbench\.action\.chat\.open\?([^)]+)\)/);
  assert.ok(command, 'step links to Copilot Chat');
  const args = JSON.parse(decodeURIComponent(command[1]));
  assert.equal(args.query, '/feima-design-menu ');
  assert.equal(args.isPartialQuery, true, 'the command is only prefilled');

  assert.equal(step.media.markdown, 'media/walkthrough/menu.md');
  const markdownPath = path.join(root, 'packages', 'vscode', step.media.markdown);
  const markdown = await fs.readFile(markdownPath, 'utf8');
  assert.match(markdown, /^# Make a restaurant menu/m);
  assert.match(markdown, /`menu\.json`/);
  assert.match(markdown, /\[Read the guide\]\(https:\/\/github\.com\/feimacode\/open-design-agent-kit\/blob\/main\/docs\/guides\/restaurant-menus\.md\)/);
});
