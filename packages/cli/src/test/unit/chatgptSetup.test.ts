import * as assert from 'node:assert';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import {
  chatGptPaths,
  downloadPluginZip,
  installChatGptPlugin,
  marketplaceEntry,
  mergeMarketplace,
  pluginZipUrl,
  uninstallChatGptPlugin,
  unpackZip,
} from '../../chatgptSetup';

function pluginZip(version: string, extra: Record<string, string> = {}): Uint8Array {
  return zipSync({
    'plugin.json': strToU8(JSON.stringify({ name: 'feima-design', version })),
    'mcp.json': strToU8('{}'),
    'skills/feima-design/SKILL.md': strToU8(`# v${version}`),
    ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, strToU8(v)])),
  });
}

async function tempHome(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), 'od-chatgpt-home-'));
}

describe('install chatgpt (add-chatgpt-desktop-plugin)', () => {
  it('first install creates the marketplace file and the plugin folder', async () => {
    const paths = chatGptPaths(await tempHome());
    const result = await installChatGptPlugin(pluginZip('0.4.0'), paths);
    assert.strictEqual(result.outcome, 'installed');
    assert.strictEqual(result.marketplace, 'created');
    const market = JSON.parse(await fs.readFile(paths.marketplace, 'utf8'));
    assert.deepStrictEqual(market.plugins, [marketplaceEntry(paths)]);
    assert.strictEqual(market.plugins[0].source.path, './.codex/plugins/feima-design');
    assert.strictEqual(await fs.readFile(path.join(paths.pluginDir, 'skills', 'feima-design', 'SKILL.md'), 'utf8'), '# v0.4.0');
  });

  it('pins the server to the Node that ran the install, so ChatGPT needs no node on its PATH', async () => {
    const paths = chatGptPaths(await tempHome());
    const mcp = JSON.stringify({ mcpServers: { 'feima-design': { type: 'stdio', command: 'node', args: ['${PLUGIN_ROOT}/server/out/index.js'] } } });
    const nodePath = 'C:\\Program Files\\nodejs\\node.exe';
    await installChatGptPlugin(pluginZip('0.4.0', { 'mcp.json': mcp }), paths, { nodePath });
    const written = JSON.parse(await fs.readFile(path.join(paths.pluginDir, 'mcp.json'), 'utf8'));
    assert.strictEqual(written.mcpServers['feima-design'].command, nodePath);
    assert.deepStrictEqual(written.mcpServers['feima-design'].args, ['${PLUGIN_ROOT}/server/out/index.js']);
    assert.strictEqual((await installChatGptPlugin(pluginZip('0.4.0', { 'mcp.json': mcp }), paths, { nodePath })).outcome, 'unchanged');
    // With .codex-mcp.json (the layout Codex 0.146 reads), only that file is pinned:
    // Codex 0.177 drops a root mcp.json server whose command is an absolute path.
    await installChatGptPlugin(pluginZip('0.4.2', { 'mcp.json': mcp, '.codex-mcp.json': mcp }), paths, { nodePath });
    assert.strictEqual(JSON.parse(await fs.readFile(path.join(paths.pluginDir, '.codex-mcp.json'), 'utf8')).mcpServers['feima-design'].command, nodePath);
    assert.strictEqual(JSON.parse(await fs.readFile(path.join(paths.pluginDir, 'mcp.json'), 'utf8')).mcpServers['feima-design'].command, 'node');
    // No nodePath: the zip's mcp.json is kept as shipped.
    await installChatGptPlugin(pluginZip('0.4.1', { 'mcp.json': mcp }), paths);
    assert.strictEqual(JSON.parse(await fs.readFile(path.join(paths.pluginDir, 'mcp.json'), 'utf8')).mcpServers['feima-design'].command, 'node');
  });

  it('keeps other plugins and fields, and re-running the same version changes nothing', async () => {
    const paths = chatGptPaths(await tempHome());
    await fs.mkdir(path.dirname(paths.marketplace), { recursive: true });
    const other = { name: 'notes', source: { source: 'local', path: './.codex/plugins/notes' } };
    await fs.writeFile(paths.marketplace, JSON.stringify({ name: 'mine', custom: true, plugins: [other] }));
    assert.strictEqual((await installChatGptPlugin(pluginZip('0.4.0'), paths)).marketplace, 'updated');
    const before = await fs.readFile(paths.marketplace, 'utf8');
    const market = JSON.parse(before);
    assert.strictEqual(market.name, 'mine');
    assert.strictEqual(market.custom, true);
    assert.deepStrictEqual(market.plugins[0], other);
    const again = await installChatGptPlugin(pluginZip('0.4.0'), paths);
    assert.strictEqual(again.outcome, 'unchanged');
    assert.strictEqual(again.marketplace, 'unchanged');
    assert.strictEqual(await fs.readFile(paths.marketplace, 'utf8'), before);
  });

  it('upgrades in place and drops files the new version no longer has', async () => {
    const paths = chatGptPaths(await tempHome());
    await installChatGptPlugin(pluginZip('0.4.0', { 'skills/old/SKILL.md': 'old' }), paths);
    const result = await installChatGptPlugin(pluginZip('0.5.0'), paths);
    assert.strictEqual(result.outcome, 'upgraded');
    assert.strictEqual(result.previousVersion, '0.4.0');
    await assert.rejects(fs.access(path.join(paths.pluginDir, 'skills', 'old')));
    const siblings = await fs.readdir(path.dirname(paths.pluginDir));
    assert.deepStrictEqual(siblings, ['feima-design']);
  });

  it('removes the open-design plugin folder and entry left by an install before the rename', async () => {
    const paths = chatGptPaths(await tempHome());
    const legacyDir = path.join(paths.home, '.codex', 'plugins', 'open-design');
    await fs.mkdir(legacyDir, { recursive: true });
    await fs.writeFile(path.join(legacyDir, 'plugin.json'), JSON.stringify({ name: 'open-design', version: '0.4.0' }));
    await fs.mkdir(path.dirname(paths.marketplace), { recursive: true });
    const legacyEntry = { name: 'open-design', source: { source: 'local', path: './.codex/plugins/open-design' } };
    await fs.writeFile(paths.marketplace, JSON.stringify({ name: 'personal', plugins: [legacyEntry] }));
    await installChatGptPlugin(pluginZip('0.5.0'), paths);
    await assert.rejects(fs.access(legacyDir));
    const market = JSON.parse(await fs.readFile(paths.marketplace, 'utf8'));
    assert.deepStrictEqual(market.plugins, [marketplaceEntry(paths)]);
  });

  it('leaves a malformed marketplace file alone', async () => {
    const paths = chatGptPaths(await tempHome());
    await fs.mkdir(path.dirname(paths.marketplace), { recursive: true });
    await fs.writeFile(paths.marketplace, '{ not json');
    assert.strictEqual(await mergeMarketplace(paths), 'malformed');
    assert.strictEqual(await fs.readFile(paths.marketplace, 'utf8'), '{ not json');
  });

  it('refuses a zip that is not the Feima Design plugin, keeping what was installed', async () => {
    const paths = chatGptPaths(await tempHome());
    await installChatGptPlugin(pluginZip('0.4.0'), paths);
    const wrong = zipSync({ 'plugin.json': strToU8(JSON.stringify({ name: 'other', version: '1.0.0' })) });
    await assert.rejects(installChatGptPlugin(wrong, paths), /not the Feima Design ChatGPT plugin/);
    assert.strictEqual(JSON.parse(await fs.readFile(path.join(paths.pluginDir, 'plugin.json'), 'utf8')).version, '0.4.0');
  });

  it('refuses zip entries that would land outside the plugin folder', async () => {
    const dest = await tempHome();
    await assert.rejects(unpackZip(zipSync({ '../escape.txt': strToU8('x') }), path.join(dest, 'p')), /outside its folder/);
  });

  it('uninstall removes only our folder and entry', async () => {
    const paths = chatGptPaths(await tempHome());
    await installChatGptPlugin(pluginZip('0.4.0'), paths);
    const market = JSON.parse(await fs.readFile(paths.marketplace, 'utf8'));
    market.plugins.push({ name: 'notes' });
    await fs.writeFile(paths.marketplace, JSON.stringify(market));
    assert.deepStrictEqual(await uninstallChatGptPlugin(paths), { folder: 'removed', marketplace: 'removed' });
    assert.deepStrictEqual(JSON.parse(await fs.readFile(paths.marketplace, 'utf8')).plugins, [{ name: 'notes' }]);
    await assert.rejects(fs.access(paths.pluginDir));
  });

  it('downloads the release zip and checks its checksum', async () => {
    const zip = pluginZip('0.4.0');
    const sum = createHash('sha256').update(zip).digest('hex');
    const fake = (body: Uint8Array | string, ok = true) => ({ ok, status: ok ? 200 : 404, arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer, text: async () => String(body) });
    const good = (async (url: string) => (url.endsWith('.sha256') ? fake(`${sum}  open-design-chatgpt-plugin-0.4.0.zip\n`) : fake(zip))) as unknown as typeof fetch;
    assert.deepStrictEqual(await downloadPluginZip('0.4.0', good), zip);
    const bad = (async (url: string) => (url.endsWith('.sha256') ? fake('0'.repeat(64)) : fake(zip))) as unknown as typeof fetch;
    await assert.rejects(downloadPluginZip('0.4.0', bad), /checksum doesn't match/);
    assert.strictEqual(pluginZipUrl('0.4.0'), 'https://github.com/feimacode/open-design-agent-kit/releases/download/v0.4.0/open-design-chatgpt-plugin-0.4.0.zip');
    assert.strictEqual(pluginZipUrl('0.6.0-rc.1'), 'https://github.com/feimacode/open-design-agent-kit/releases/download/v0.6.0-rc.1/open-design-chatgpt-plugin-0.6.0-rc.1.zip');
  });

  it('dev builds download the rolling dev-build pre-release', () => {
    assert.strictEqual(pluginZipUrl('0.6.0-dev.57'), 'https://github.com/feimacode/open-design-agent-kit/releases/download/dev-build/open-design-chatgpt-plugin-dev.zip');
  });
});
