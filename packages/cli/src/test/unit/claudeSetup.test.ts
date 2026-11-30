import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { MalformedLaunchJsonError, openDesignLaunchEntry } from '@feimacode/open-design-agent-kit-core';
import { MalformedMcpJsonError, mergeClaudeLaunchConfig, mergeClaudeMcpConfig, writeClaudeSkills } from '../../claudeSetup';
import { cliVersion } from '../../packageVersion';


const GENERATED_MARKER = '<!-- generated:open-design-agent-kit -->';

async function makeAssetRoot(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-claude-assets-'));
  await fs.mkdir(path.join(root, 'feima-design'), { recursive: true });
  await fs.writeFile(path.join(root, 'feima-design', 'SKILL.md'), `---\nname: feima-design\n---\n\n${GENERATED_MARKER}\n\nOverview.\n`);
  await fs.mkdir(path.join(root, 'guizang-ppt'), { recursive: true });
  await fs.writeFile(path.join(root, 'guizang-ppt', 'SKILL.md'), `---\nname: guizang-ppt\n---\n\n${GENERATED_MARKER}\n\nCurated.\n`);
  return root;
}

async function makeTargetPath(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-target-'));
}

describe('writeClaudeSkills', () => {
  it('writes every skill from the asset root into .claude/skills/', async () => {
    const target = await makeTargetPath();
    const { writtenCount } = await writeClaudeSkills(target, await makeAssetRoot());
    assert.strictEqual(writtenCount, 2);
    const overview = await fs.readFile(path.join(target, '.claude', 'skills', 'feima-design', 'SKILL.md'), 'utf8');
    assert.match(overview, /Overview\./);
  });

  it('removes the open-design skills an init from before the rename wrote', async () => {
    const target = await makeTargetPath();
    const legacy = path.join(target, '.claude', 'skills', 'open-design-poster');
    await fs.mkdir(legacy, { recursive: true });
    await fs.writeFile(path.join(legacy, 'SKILL.md'), `---\nname: open-design-poster\n---\n\n${GENERATED_MARKER}\n`);
    await writeClaudeSkills(target, await makeAssetRoot());
    assert.strictEqual(await fs.access(legacy).then(() => true, () => false), false);
  });

  it('removes a stale generated skill directory not present in the current asset root', async () => {
    const target = await makeTargetPath();
    const assetRoot1 = await makeAssetRoot();
    await fs.mkdir(path.join(assetRoot1, 'old-entry'), { recursive: true });
    await fs.writeFile(path.join(assetRoot1, 'old-entry', 'SKILL.md'), `---\nname: old-entry\n---\n\n${GENERATED_MARKER}\n\nOld.\n`);
    await writeClaudeSkills(target, assetRoot1);
    assert.ok(await fs.access(path.join(target, '.claude', 'skills', 'old-entry')).then(() => true, () => false));

    const assetRoot2 = await makeAssetRoot(); // no 'old-entry' this time
    await writeClaudeSkills(target, assetRoot2);
    assert.strictEqual(
      await fs.access(path.join(target, '.claude', 'skills', 'old-entry')).then(() => true, () => false),
      false,
      'a directory carrying our own generated marker, no longer in the source, should be removed',
    );
  });

  it('never deletes a hand-authored skill directory lacking the generated marker', async () => {
    const target = await makeTargetPath();
    await fs.mkdir(path.join(target, '.claude', 'skills', 'my-own-skill'), { recursive: true });
    await fs.writeFile(path.join(target, '.claude', 'skills', 'my-own-skill', 'SKILL.md'), '---\nname: my-own-skill\n---\n\nHand-written.\n');

    await writeClaudeSkills(target, await makeAssetRoot());

    const stillThere = await fs.readFile(path.join(target, '.claude', 'skills', 'my-own-skill', 'SKILL.md'), 'utf8');
    assert.match(stillThere, /Hand-written\./);
  });
});

describe('mergeClaudeMcpConfig', () => {
  it('creates a fresh .mcp.json when none exists', async () => {
    const target = await makeTargetPath();
    const { created } = await mergeClaudeMcpConfig(target);
    assert.strictEqual(created, true);
    const config = JSON.parse(await fs.readFile(path.join(target, '.mcp.json'), 'utf8'));
    assert.deepStrictEqual(config.mcpServers['feima-design'], { command: 'npx', args: ['-y', `@feimacode/open-design-agent-kit-mcp@${cliVersion()}`] });
  });

  it('preserves other existing MCP servers when merging', async () => {
    const target = await makeTargetPath();
    await fs.writeFile(
      path.join(target, '.mcp.json'),
      JSON.stringify({ mcpServers: { 'some-other-server': { command: 'foo' } } }, null, 2),
    );

    const { created } = await mergeClaudeMcpConfig(target);
    assert.strictEqual(created, false);
    const config = JSON.parse(await fs.readFile(path.join(target, '.mcp.json'), 'utf8'));
    assert.deepStrictEqual(config.mcpServers['some-other-server'], { command: 'foo' });
    assert.ok(config.mcpServers['feima-design']);
  });

  it('replaces the open-design entry an older init wrote, but keeps a hand-made one', async () => {
    const ours = await makeTargetPath();
    await fs.writeFile(path.join(ours, '.mcp.json'), JSON.stringify({ mcpServers: { 'open-design': { command: 'npx', args: ['-y', '@feimacode/open-design-agent-kit-mcp@0.4.0'] } } }));
    await mergeClaudeMcpConfig(ours);
    const migrated = JSON.parse(await fs.readFile(path.join(ours, '.mcp.json'), 'utf8'));
    assert.deepStrictEqual(Object.keys(migrated.mcpServers), ['feima-design']);

    const theirs = await makeTargetPath();
    await fs.writeFile(path.join(theirs, '.mcp.json'), JSON.stringify({ mcpServers: { 'open-design': { command: 'node', args: ['/my/fork/server.js'] } } }));
    await mergeClaudeMcpConfig(theirs);
    const kept = JSON.parse(await fs.readFile(path.join(theirs, '.mcp.json'), 'utf8'));
    assert.deepStrictEqual(Object.keys(kept.mcpServers).sort(), ['feima-design', 'open-design']);
  });

  it('throws MalformedMcpJsonError on invalid existing JSON, without overwriting it', async () => {
    const target = await makeTargetPath();
    const mcpJsonPath = path.join(target, '.mcp.json');
    await fs.writeFile(mcpJsonPath, '{ not valid json');

    await assert.rejects(() => mergeClaudeMcpConfig(target), MalformedMcpJsonError);
    const stillBroken = await fs.readFile(mcpJsonPath, 'utf8');
    assert.strictEqual(stillBroken, '{ not valid json');
  });

  it('is idempotent across repeated runs', async () => {
    const target = await makeTargetPath();
    await mergeClaudeMcpConfig(target);
    await mergeClaudeMcpConfig(target);
    const config = JSON.parse(await fs.readFile(path.join(target, '.mcp.json'), 'utf8'));
    assert.strictEqual(Object.keys(config.mcpServers).length, 1);
  });
});

describe('mergeClaudeLaunchConfig', () => {
  const launchJson = (target: string) => path.join(target, '.claude', 'launch.json');
  const entryFor = (target: string) => openDesignLaunchEntry({ workspaceRoot: target, version: cliVersion() });

  it('creates .claude/launch.json with only the feima-design-preview configuration', async () => {
    const target = await makeTargetPath();
    const { outcome } = await mergeClaudeLaunchConfig(target);
    assert.strictEqual(outcome, 'created');
    const config = JSON.parse(await fs.readFile(launchJson(target), 'utf8'));
    assert.strictEqual(config.version, '0.0.1');
    assert.deepStrictEqual(config.configurations, [entryFor(target)]);
    assert.deepStrictEqual(entryFor(target).runtimeArgs.slice(1, 5), [`@feimacode/open-design-agent-kit@${cliVersion()}`, 'preview', '--no-open', '--root-latest']);
  });

  it('adds itself beside existing configurations and leaves them unchanged', async () => {
    const target = await makeTargetPath();
    await fs.mkdir(path.join(target, '.claude'), { recursive: true });
    const web = { name: 'web', runtimeExecutable: 'npm', runtimeArgs: ['run', 'dev'], port: 3000 };
    await fs.writeFile(launchJson(target), JSON.stringify({ version: '0.0.1', configurations: [web] }));

    const { outcome } = await mergeClaudeLaunchConfig(target);
    assert.strictEqual(outcome, 'updated');
    const config = JSON.parse(await fs.readFile(launchJson(target), 'utf8'));
    assert.deepStrictEqual(config.configurations, [web, entryFor(target)]);
  });

  it('replaces the open-design-preview configuration from before the rename in place', async () => {
    const target = await makeTargetPath();
    await fs.mkdir(path.join(target, '.claude'), { recursive: true });
    const web = { name: 'web', runtimeExecutable: 'npm', port: 3000 };
    const legacy = { name: 'open-design-preview', runtimeExecutable: 'npx', runtimeArgs: ['old'], port: 1234 };
    await fs.writeFile(launchJson(target), JSON.stringify({ version: '0.0.1', configurations: [legacy, web] }));
    await mergeClaudeLaunchConfig(target);
    const config = JSON.parse(await fs.readFile(launchJson(target), 'utf8'));
    assert.deepStrictEqual(config.configurations, [entryFor(target), web]);
  });

  it('updates its own configuration in place', async () => {
    const target = await makeTargetPath();
    await fs.mkdir(path.join(target, '.claude'), { recursive: true });
    const web = { name: 'web', runtimeExecutable: 'npm', port: 3000 };
    const stale = { name: 'feima-design-preview', runtimeExecutable: 'npx', runtimeArgs: ['old'], port: 1234 };
    await fs.writeFile(launchJson(target), JSON.stringify({ version: '0.0.1', configurations: [stale, web] }));

    await mergeClaudeLaunchConfig(target);
    const config = JSON.parse(await fs.readFile(launchJson(target), 'utf8'));
    assert.deepStrictEqual(config.configurations, [entryFor(target), web]);
  });

  it('is a no-op on re-run', async () => {
    const target = await makeTargetPath();
    await mergeClaudeLaunchConfig(target);
    const before = await fs.readFile(launchJson(target), 'utf8');
    const { outcome } = await mergeClaudeLaunchConfig(target);
    assert.strictEqual(outcome, 'unchanged');
    assert.strictEqual(await fs.readFile(launchJson(target), 'utf8'), before);
  });

  it('throws on invalid existing JSON, without overwriting it', async () => {
    const target = await makeTargetPath();
    await fs.mkdir(path.join(target, '.claude'), { recursive: true });
    await fs.writeFile(launchJson(target), '{ nope');
    await assert.rejects(() => mergeClaudeLaunchConfig(target), MalformedLaunchJsonError);
    assert.strictEqual(await fs.readFile(launchJson(target), 'utf8'), '{ nope');
  });
});
