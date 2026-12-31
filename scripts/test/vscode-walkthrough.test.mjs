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

test('the VS Code get-started walkthrough prefills the site-audit command after the website design-system step', async () => {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const walkthrough = manifest.contributes.walkthroughs.find((item) => item.id === 'getStarted');
  assert.ok(walkthrough, 'getStarted walkthrough exists');

  const ids = walkthrough.steps.map((item) => item.id);
  assert.equal(ids.indexOf('siteAudit'), ids.indexOf('designSystemFromUrl') + 1, 'comes right after the website design-system step');

  const step = walkthrough.steps.find((item) => item.id === 'siteAudit');
  assert.ok(step, 'siteAudit step exists');
  assert.equal(step.title, 'Audit a website');
  assert.match(step.description, /live website/);

  const command = step.description.match(/\[Start a site audit\]\(command:workbench\.action\.chat\.open\?([^)]+)\)/);
  assert.ok(command, 'step links to Copilot Chat');
  const args = JSON.parse(decodeURIComponent(command[1]));
  assert.equal(args.query, '/feima-design-site-audit ');
  assert.equal(args.isPartialQuery, true, 'the command is only prefilled');
  assert.ok(
    manifest.contributes.chatPromptFiles.some((item) => item.path.endsWith('/feima-design-site-audit.prompt.md')),
    'the prefilled command is a registered prompt',
  );

  assert.equal(step.media.markdown, 'media/walkthrough/site-audit.md');
  const markdownPath = path.join(root, 'packages', 'vscode', step.media.markdown);
  const markdown = await fs.readFile(markdownPath, 'utf8');
  assert.match(markdown, /^# Audit a website/m);
  assert.match(markdown, /`\/feima-design-site-audit`/);
  assert.match(markdown, /\[Read the guide\]\(https:\/\/github\.com\/feimacode\/open-design-agent-kit\/blob\/main\/docs\/guides\/site-audit\.md\)/);
});
