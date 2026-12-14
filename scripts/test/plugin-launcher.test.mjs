// The local plugin's launcher (packages/claude-plugin-local/scripts/open-design-mcp.mjs),
// run against a stand-in server that prints its working folder and launcher.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MCP_PACKAGE = '@feimacode/open-design-agent-kit-mcp';

async function fakePlugin() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'fd-launcher-'));
  await fs.mkdir(path.join(root, 'scripts'));
  await fs.copyFile(path.join(repoRoot, 'packages', 'claude-plugin-local', 'scripts', 'open-design-mcp.mjs'), path.join(root, 'scripts', 'open-design-mcp.mjs'));
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ type: 'module', dependencies: { [MCP_PACKAGE]: '0.0.0' } }));
  const server = path.join(root, 'node_modules', ...MCP_PACKAGE.split('/'), 'out');
  await fs.mkdir(server, { recursive: true });
  await fs.writeFile(path.join(server, 'index.js'), 'console.log(JSON.stringify({ cwd: process.cwd(), launcher: process.env.OPEN_DESIGN_LAUNCHER }));');
  return root;
}

const run = (root, cwd, env = {}) =>
  JSON.parse(execFileSync(process.execPath, [path.join(root, 'scripts', 'open-design-mcp.mjs')], { cwd, env: { ...process.env, OPEN_DESIGN_LAUNCHER: '', ...env }, encoding: 'utf8' }));

test('Claude: keeps the start folder and marks the server as the Claude plugin', async () => {
  const root = await fakePlugin();
  const project = await fs.mkdtemp(path.join(os.tmpdir(), 'fd-project-'));
  const out = run(root, project);
  assert.equal(await fs.realpath(out.cwd), await fs.realpath(project));
  assert.equal(out.launcher, 'claude-plugin');
});

test('Codex: started in the plugin folder, runs from home and keeps the chatgpt-plugin launcher', async () => {
  const root = await fakePlugin();
  const out = run(root, root, { OPEN_DESIGN_LAUNCHER: 'chatgpt-plugin', PLUGIN_ROOT: root });
  assert.equal(await fs.realpath(out.cwd), await fs.realpath(os.homedir()));
  assert.equal(out.launcher, 'chatgpt-plugin');
});
