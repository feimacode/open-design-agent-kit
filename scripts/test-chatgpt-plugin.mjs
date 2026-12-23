#!/usr/bin/env node
// Smoke test for the ChatGPT desktop plugin (openspec add-chatgpt-desktop-plugin):
// unzips it into a temp folder outside this checkout, checks plugin.json, that
// skills/ equals the repo's .agents/skills/, then starts the server the way
// mcp.json says (${PLUGIN_ROOT} replaced, cwd = the plugin folder, as ChatGPT
// does), completes an MCP initialize + tools/list handshake, and checks the
// managed-folder tools are offered (no folder of its own); then starts it once
// more as ChatGPT runs a zip uploaded in its Plugins screen (mcp.json as
// written, ${PLUGIN_ROOT} not filled in, another working folder). Proves the plugin
// runs with no repo node_modules, no npx and no network.
//
// Usage: node scripts/test-chatgpt-plugin.mjs <file.zip> [--version <x.y.z>] [--hosted <https://…/mcp>]
// --hosted checks the directory zip instead: plugin.json, the gateway URL in
// mcp.json, review metadata, and no bundled server.
import { execFileSync, spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BYTES = 40 * 1024 * 1024;
const REQUIRED_TOOLS = ['list_feima_design_skills', 'prepare_feima_design_brief', 'register_feima_design_artifact', 'use_feima_design_managed_workspace', 'write_feima_design_file'];

const log = (msg) => console.log(`[test-chatgpt-plugin] ${msg}`);
function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full, base)));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out.sort();
}

function startServer(command, args, options) {
  const child = spawn(command, args, { ...options, stdio: ['pipe', 'pipe', 'inherit'] });
  const results = [];
  let buf = '';
  child.stdout.on('data', (d) => {
    buf += d.toString();
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, idx);
      buf = buf.slice(idx + 1);
      if (!line.trim()) continue;
      try {
        results.push(JSON.parse(line));
      } catch {
        // Non-JSON stdout noise.
      }
    }
  });
  let nextId = 1;
  const notify = (method) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`);
  const request = async (method, params, timeoutMs = 20000) => {
    const id = nextId++;
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const found = results.find((r) => r.id === id);
      if (found) return found;
      if (child.exitCode !== null) throw new Error(`the server exited with code ${child.exitCode}`);
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`no response to ${method} within ${timeoutMs}ms`);
  };
  return { child, request, notify };
}

async function main() {
  const argv = process.argv.slice(2);
  const file = argv[0] && path.resolve(argv[0]);
  assert(file, 'usage: node scripts/test-chatgpt-plugin.mjs <file.zip> [--version <x.y.z>]');
  const versionFlag = argv.indexOf('--version');
  const expectedVersion =
    versionFlag !== -1 ? argv[versionFlag + 1] : JSON.parse(await fs.readFile(path.join(repoRoot, 'packages', 'mcp-server', 'package.json'), 'utf8')).version;

  const hostedFlag = argv.indexOf('--hosted');
  const hostedUrl = hostedFlag !== -1 ? argv[hostedFlag + 1] : undefined;

  const { size } = await fs.stat(file);
  assert(size <= MAX_BYTES, `${path.basename(file)} is ${(size / 1024 / 1024).toFixed(1)} MB, over ${MAX_BYTES / 1024 / 1024} MB`);
  log(`size ${(size / 1024 / 1024).toFixed(1)} MB`);

  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'od-chatgpt-plugin-test-'));
  let server;
  try {
    const pluginRoot = path.join(scratch, 'plugin');
    execFileSync('unzip', ['-q', file, '-d', pluginRoot], { stdio: 'inherit' });
    const manifest = JSON.parse(await fs.readFile(path.join(pluginRoot, 'plugin.json'), 'utf8'));
    assert(manifest.name === 'feima-design', `plugin.json name is ${manifest.name}`);
    assert(manifest.version === expectedVersion, `plugin.json version is ${manifest.version}, not ${expectedVersion}`);
    const onboarding = manifest.extensions?.['com.openai']?.onboardingSkill;
    assert(onboarding && (await fs.stat(path.join(pluginRoot, onboarding)).catch(() => null)), `onboardingSkill ${onboarding} is missing`);
    for (const icon of [manifest.extensions['com.openai'].interface?.composerIcon, manifest.extensions['com.openai'].interface?.logo]) {
      if (icon) assert(await fs.stat(path.join(pluginRoot, icon)).catch(() => null), `icon ${icon} is missing`);
    }
    // ChatGPT/Codex list a plugin's sidebar page (openai/ui global entrypoint) only
    // with "Interactive" (openspec add-sidebar-home-page, probe 2026-12-23).
    assert((manifest.extensions['com.openai'].interface?.capabilities ?? []).includes('Interactive'), 'plugin.json interface.capabilities must include "Interactive"');
    log(`plugin.json ${manifest.name}@${manifest.version} OK`);

    if (hostedUrl) {
      // The directory zip: the hosted gateway over streamable HTTP, no bundled server, OpenAI's review metadata.
      const mcp = JSON.parse(await fs.readFile(path.join(pluginRoot, 'mcp.json'), 'utf8'));
      const entry = mcp.mcpServers?.['feima-design'];
      assert(entry?.type === 'streamable-http' && entry.url === hostedUrl, `mcp.json must name ${hostedUrl} over streamable-http, not ${JSON.stringify(entry)}`);
      // The ChatGPT directory refuses an upload whose remote server doesn't declare its auth type.
      assert(['none', 'oauth', 'mixed'].includes(entry?.extensions?.['com.openai']?.auth?.type), `mcp.json must set extensions["com.openai"].auth.type, not ${JSON.stringify(entry?.extensions)}`);
      assert(!(await fs.stat(path.join(pluginRoot, 'server')).catch(() => null)), 'the hosted zip must not carry server/');
      const review = manifest.extensions['com.openai'].review;
      assert((review?.test_cases?.positive ?? []).length >= 5 && (review?.test_cases?.negative ?? []).length >= 3, 'plugin.json needs review test cases (5 positive, 3 negative)');
      const skills = await listFiles(path.join(pluginRoot, 'skills'));
      assert(skills.some((f) => f.endsWith('SKILL.md')), 'skills/ is empty');
      log(`hosted zip OK (${hostedUrl}, ${skills.length} skill files)`);
      log('PASS');
      return;
    }

    // The layout Codex reads (openspec add-chatgpt-install-check): same name and
    // version, the server path relative to the plugin folder, started there.
    const codexManifest = JSON.parse(await fs.readFile(path.join(pluginRoot, '.codex-plugin', 'plugin.json'), 'utf8'));
    assert(codexManifest.name === manifest.name && codexManifest.version === manifest.version, '.codex-plugin/plugin.json name or version differs from plugin.json');
    assert(codexManifest.mcpServers === './.codex-mcp.json' && codexManifest.skills === './skills/', '.codex-plugin/plugin.json must name ./.codex-mcp.json and ./skills/');
    const codexMcp = JSON.parse(await fs.readFile(path.join(pluginRoot, '.codex-mcp.json'), 'utf8'));
    const codexEntry = codexMcp.mcpServers?.['feima-design'];
    assert(codexEntry?.command === 'node' && codexEntry.cwd === '.' && codexEntry.args?.[0] === './server/out/index.js', '.codex-mcp.json must run node ./server/out/index.js with cwd "."');
    assert(!JSON.stringify(codexMcp).includes('${'), '.codex-mcp.json must hold no placeholder (Codex expands none there)');
    assert((codexManifest.interface?.capabilities ?? []).includes('Interactive'), '.codex-plugin/plugin.json interface.capabilities must include "Interactive"');
    log('.codex-plugin layout OK');

    const ours = await listFiles(path.join(repoRoot, '.agents', 'skills'));
    const theirs = await listFiles(path.join(pluginRoot, 'skills'));
    assert(JSON.stringify(ours) === JSON.stringify(theirs), 'skills/ lists different files from .agents/skills/');
    for (const rel of ours) {
      const [a, b] = await Promise.all([fs.readFile(path.join(repoRoot, '.agents', 'skills', rel)), fs.readFile(path.join(pluginRoot, 'skills', rel))]);
      assert(a.equals(b), `skills/${rel} differs from .agents/skills/${rel}`);
    }
    log(`skills/ matches .agents/skills/ (${ours.length} files)`);

    const mcp = JSON.parse(await fs.readFile(path.join(pluginRoot, 'mcp.json'), 'utf8'));
    const entry = mcp.mcpServers?.['feima-design'];
    assert(entry?.type === 'stdio' && entry.command === 'node', 'mcp.json feima-design is not a node stdio server');
    // ChatGPT's Plugins-screen upload drops a server whose entry has any other
    // field (a "cwd" made it vanish, 2026-12-14), so keep to these four.
    const extra = Object.keys(entry).filter((k) => !['type', 'command', 'args', 'env'].includes(k));
    assert(extra.length === 0, `mcp.json feima-design must hold only type, command, args and env (ChatGPT's upload drops the server otherwise), not ${extra.join(', ')}`);
    const args = entry.args.map((a) => a.replaceAll('${PLUGIN_ROOT}', pluginRoot));

    const home = path.join(scratch, 'home');
    await fs.mkdir(home, { recursive: true });
    const env = {
      PATH: process.env.PATH ?? '',
      HOME: home,
      USERPROFILE: home,
      XDG_CONFIG_HOME: path.join(home, '.config'),
      OPEN_DESIGN_PREVIEW: 'off',
      ...entry.env,
    };
    server = startServer(process.execPath, args, { cwd: pluginRoot, env });

    const init = await server.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'chatgpt-desktop-smoke-test', version: '0' } });
    assert(init.result?.serverInfo?.name === 'feima-design', `unexpected serverInfo: ${JSON.stringify(init)}`);
    assert(init.result.serverInfo.version === expectedVersion, `serverInfo version is ${init.result.serverInfo.version}`);
    server.notify('notifications/initialized');

    const list = await server.request('tools/list', {});
    const names = (list.result?.tools ?? []).map((t) => t.name);
    const missing = REQUIRED_TOOLS.filter((n) => !names.includes(n));
    assert(missing.length === 0, `tools/list is missing ${missing.join(', ')}`);
    log(`tools/list OK (${names.length} tools, managed-folder tools offered)`);

    const skills = await server.request('tools/call', { name: 'list_feima_design_skills', arguments: { query: 'poster' } });
    assert(!skills.result?.isError && /poster/i.test(JSON.stringify(skills.result)), 'list_feima_design_skills found no poster entries from the bundled content');
    log('bundled content resolves');
    server.child.kill();

    // A zip uploaded in ChatGPT desktop's own Plugins screen: ChatGPT copies
    // the root mcp.json entry to .mcp.json, and Codex starts it as written:
    // ${PLUGIN_ROOT} not filled in, the working folder the app's own, the
    // plugin under CODEX_HOME/plugins/cache/<marketplace>/feima-design/<version>.
    const codexHome = path.join(home, '.codex');
    const cached = path.join(codexHome, 'plugins', 'cache', 'created-by-me-remote', 'feima-design', manifest.version);
    await fs.mkdir(path.dirname(cached), { recursive: true });
    await fs.cp(pluginRoot, cached, { recursive: true });
    const appDir = path.join(scratch, 'app');
    await fs.mkdir(appDir, { recursive: true });
    server = startServer(process.execPath, entry.args, { cwd: appDir, env: { ...env, CODEX_HOME: codexHome } });
    const uploadedInit = await server.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'chatgpt-desktop-upload-test', version: '0' } });
    assert(uploadedInit.result?.serverInfo?.version === expectedVersion, `mcp.json with \${PLUGIN_ROOT} left as written did not start the server: ${JSON.stringify(uploadedInit)}`);
    server.notify('notifications/initialized');
    const uploadedList = await server.request('tools/list', {});
    assert((uploadedList.result?.tools ?? []).length === names.length, 'mcp.json with ${PLUGIN_ROOT} left as written lists a different set of tools');
    log('mcp.json starts with ${PLUGIN_ROOT} left as written (ChatGPT Plugins-screen upload)');
    log('PASS');
  } finally {
    server?.child.kill();
    await fs.rm(scratch, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`[test-chatgpt-plugin] ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
