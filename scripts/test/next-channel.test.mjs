import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { devVersion, buildNextPlugins, DEV_HOST } from '../next-channel.mjs';

test('a dev build sorts above the last release and the current prerelease', () => {
  assert.equal(devVersion('0.5.0-beta.1', ['0.4.0', '0.5.0-beta.1'], 41), '0.5.0-dev.41');
  assert.equal(devVersion('0.5.0', ['0.4.0', '0.5.0'], 42), '0.6.0-dev.42');
  assert.equal(devVersion('0.5.0', ['0.4.0'], 7), '0.5.0-dev.7');
  assert.throws(() => devVersion('0.5.0', [], 'x'), /whole number/);
});

test('writes both marketplaces and points the plugins at the dev server and host', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'next-channel-'));
  try {
    await buildNextPlugins({ version: '0.5.0-dev.3', out });
    const read = async (...p) => JSON.parse(await fs.readFile(path.join(out, ...p), 'utf8'));

    const claude = await read('.claude-plugin', 'marketplace.json');
    assert.deepEqual(claude.plugins.map((p) => [p.name, p.source]), [
      ['feima-design-next', './plugins/claude-local'],
      ['feima-design-next-hosted', './plugins/claude-hosted'],
    ]);
    const copilot = await read('.github', 'plugin', 'marketplace.json');
    assert.deepEqual(copilot.plugins.map((p) => p.source), ['./plugins/copilot']);

    const local = await read('plugins', 'claude-local', 'package.json');
    assert.equal(local.dependencies['@feimacode/open-design-agent-kit-mcp'], '0.5.0-dev.3');
    assert.equal((await read('plugins', 'claude-local', '.claude-plugin', 'plugin.json')).name, 'feima-design-next');
    await assert.rejects(fs.access(path.join(out, 'plugins', 'claude-local', 'node_modules')));
    await fs.access(path.join(out, 'plugins', 'claude-local', 'scripts', 'open-design-mcp.mjs'));
    // Codex and ChatGPT desktop read the Agent Plugins manifest; its mcp.json
    // must use ${PLUGIN_ROOT}, the only placeholder Codex expands there.
    const agent = await read('plugins', 'claude-local', 'plugin.json');
    assert.equal(agent.name, 'feima-design-next');
    assert.equal(agent.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
    const agentMcp = await read('plugins', 'claude-local', 'mcp.json');
    assert.deepEqual(agentMcp.mcpServers['feima-design'].args, ['${PLUGIN_ROOT}/scripts/open-design-mcp.mjs']);
    assert.equal(agentMcp.mcpServers['feima-design'].env.OPEN_DESIGN_LAUNCHER, 'chatgpt-plugin');
    await fs.access(path.join(out, 'plugins', 'claude-local', 'skills', 'feima-design', 'SKILL.md'));

    const hosted = await read('plugins', 'claude-hosted', '.mcp.json');
    assert.equal(hosted.mcpServers['feima-design'].url, DEV_HOST);
    assert.equal((await read('plugins', 'claude-hosted', '.claude-plugin', 'plugin.json')).name, 'feima-design-next-hosted');

    const copilotMcp = await read('plugins', 'copilot', 'mcp.json');
    assert.deepEqual(copilotMcp.mcpServers['feima-design'], { type: 'stdio', command: 'npx', args: ['-y', '@feimacode/open-design-agent-kit-mcp@0.5.0-dev.3'] });
    await fs.access(path.join(out, 'plugins', 'copilot', 'com.github.copilot', 'agents', 'design-critic.md'));
    assert.equal((await read('plugins', 'copilot', 'plugin.json')).name, 'feima-design-next');
    assert.match(await fs.readFile(path.join(out, 'README.md'), 'utf8'), /can break/);

    // The repo's own hosted plugin keeps the prod URL.
    const prod = JSON.parse(await fs.readFile(new URL('../../packages/claude-plugin/.mcp.json', import.meta.url), 'utf8'));
    assert.notEqual(prod.mcpServers['feima-design'].url, DEV_HOST);
  } finally {
    await fs.rm(out, { recursive: true, force: true });
  }
});
