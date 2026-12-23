import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { accountCopies, codexVersionsInLogs, formatCheckItems, runChatGptChecks, startInstalledServer, type CheckItem } from '../../chatgptCheck';
import { runInstallChatGpt } from '../../chatgptCommand';
import { chatGptPaths, marketplaceEntry, type ChatGptPaths } from '../../chatgptSetup';

// A stand-in MCP server: answers initialize and tools/list over stdio, and
// fails if it can find `node` on its PATH (ChatGPT desktop's PATH often has none).
const FAKE_SERVER = `
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const msg = JSON.parse(line);
  if (msg.id === 1) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-06-18', capabilities: {}, serverInfo: { name: 'fake', version: '1' } } }) + '\\n');
  if (msg.id === 2) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 2, result: { tools: [{ name: 'a' }, { name: 'b' }, { name: 'cwd:' + process.cwd() }] } }) + '\\n');
});
`;
const CRASHING_SERVER = `console.error('Error: Cannot find module "@feimacode/open-design-agent-kit-mcp"'); process.exit(1);`;

async function tempHome(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), 'od-chatgpt-check-'));
}

async function writeJson(file: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2));
}

async function install(paths: ChatGptPaths, opts: { command?: string; server?: string; marketplace?: boolean; codexLayout?: boolean } = {}): Promise<void> {
  await writeJson(path.join(paths.pluginDir, 'plugin.json'), { name: 'feima-design', version: '9.9.9' });
  if (opts.codexLayout !== false) await writeJson(path.join(paths.pluginDir, '.codex-plugin', 'plugin.json'), { name: 'feima-design', version: '9.9.9', mcpServers: './.codex-mcp.json' });
  await fs.writeFile(path.join(paths.pluginDir, 'server.js'), opts.server ?? FAKE_SERVER);
  await writeJson(path.join(paths.pluginDir, 'mcp.json'), {
    mcpServers: { 'feima-design': { type: 'stdio', command: opts.command ?? process.execPath, args: ['${PLUGIN_ROOT}/server.js'], env: { OPEN_DESIGN_LAUNCHER: 'chatgpt-plugin' } } },
  });
  if (opts.marketplace !== false) await writeJson(paths.marketplace, { name: 'personal', plugins: [marketplaceEntry(paths)] });
}

async function snapshot(dir: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (d: string): Promise<void> => {
    for (const e of await fs.readdir(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) await walk(full);
      else out.push(`${path.relative(dir, full)}:${(await fs.stat(full)).mtimeMs}`);
    }
  };
  await walk(dir);
  return out.sort();
}

function byId(items: CheckItem[], id: CheckItem['id']): CheckItem | undefined {
  return items.find((i) => i.id === id);
}

const quiet = { procVersion: null, timeoutMs: 10_000 } as const;

describe('install chatgpt --check (add-chatgpt-install-check)', () => {
  it('passes a good install and starts the server from home with no node on the PATH', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths);
    const items = await runChatGptChecks(paths, quiet);
    assert.deepStrictEqual(
      items.filter((i) => i.status === 'fail'),
      [],
    );
    assert.strictEqual(byId(items, 'plugin')?.status, 'ok');
    assert.strictEqual(byId(items, 'marketplace')?.status, 'ok');
    assert.strictEqual(byId(items, 'node')?.status, 'ok');
    assert.match(byId(items, 'server')!.message, /lists 3 tools/);
    assert.match(formatCheckItems(items), /Everything checks out/);
  });

  it('starts the server with the home folder as its working directory', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths);
    const r = await startInstalledServer(paths, 10_000);
    assert.ok(r.ok, r.error);
  });

  it('fails with the install command when nothing is installed', async () => {
    const paths = chatGptPaths(await tempHome());
    const items = await runChatGptChecks(paths, { ...quiet, installCommand: 'feima install chatgpt' });
    assert.strictEqual(byId(items, 'plugin')?.status, 'fail');
    assert.strictEqual(byId(items, 'marketplace')?.status, 'fail');
    assert.match(byId(items, 'plugin')!.fix!, /feima install chatgpt/);
    assert.strictEqual(byId(items, 'server'), undefined);
  });

  it('fails a marketplace without our entry', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths, { marketplace: false });
    await writeJson(paths.marketplace, { plugins: [{ name: 'other' }] });
    const items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.strictEqual(byId(items, 'marketplace')?.status, 'fail');
    assert.match(byId(items, 'marketplace')!.message, /no feima-design entry/);
  });

  it('fails a server started with plain node, which ChatGPT often cannot find', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths, { command: 'node' });
    const items = await runChatGptChecks(paths, quiet);
    assert.strictEqual(byId(items, 'node')?.status, 'fail');
    assert.match(byId(items, 'node')!.fix!, /pins the Node/);
    assert.strictEqual(byId(items, 'server')?.status, 'fail');
  });

  it('fails a pinned Node that no longer exists', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths, { command: path.join(paths.home, 'gone', 'node') });
    const items = await runChatGptChecks(paths, quiet);
    assert.match(byId(items, 'node')!.message, /not found/);
    assert.strictEqual(byId(items, 'server')?.status, 'fail');
  });

  it('reports the server\'s first error line when it stops at once', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths, { server: CRASHING_SERVER });
    const items = await runChatGptChecks(paths, quiet);
    const server = byId(items, 'server')!;
    assert.strictEqual(server.status, 'fail');
    assert.match(server.message, /exit code 1.*Cannot find module/);
  });

  it('fails a plugin without the .codex-plugin layout, and warns when ChatGPT still runs an older copy', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths, { codexLayout: false });
    await fs.mkdir(path.join(paths.home, '.codex', 'plugins', 'cache', 'personal', 'feima-design', '0.5.1'), { recursive: true });
    await writeJson(path.join(paths.home, '.codex', 'plugins', 'cache', 'personal', 'feima-design', '0.5.1', 'plugin.json'), { name: 'feima-design' });
    const items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.strictEqual(byId(items, 'layout')?.status, 'fail');
    assert.strictEqual(byId(items, 'stale-copy')?.status, 'warn');
    assert.match(byId(items, 'stale-copy')!.message, /0\.5\.1.*not the 9\.9\.9/);
    // ChatGPT's own copy is not an account upload.
    assert.strictEqual(byId(items, 'account-copy'), undefined);
  });

  it('warns about leftovers from before the rename and copies uploaded to the account', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths);
    await writeJson(path.join(paths.home, '.codex', 'plugins', 'open-design', 'plugin.json'), { name: 'open-design' });
    await writeJson(path.join(paths.home, '.codex', 'plugins', 'cache', 'created-by-me-remote', 'feima-design', '1.0.0', '.codex-plugin', 'plugin.json'), { name: 'feima-design' });
    const items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.strictEqual(byId(items, 'leftovers')?.status, 'warn');
    assert.strictEqual(byId(items, 'account-copy')?.status, 'warn');
    assert.match(byId(items, 'account-copy')!.message, /created-by-me-remote/);
    assert.deepStrictEqual(await accountCopies(paths), [path.join(paths.home, '.codex', 'plugins', 'cache', 'created-by-me-remote', 'feima-design', '1.0.0')]);
  });

  it('tells an uploaded copy whose server cannot start (literal ${PLUGIN_ROOT}) from one that can', async () => {
    const paths = chatGptPaths(await tempHome());
    const copy = (v: string) => path.join(paths.home, '.codex', 'plugins', 'cache', 'created-by-me-remote', 'feima-design', v);
    // As ChatGPT rebuilt a 0.5.1-dev.28 zip: .mcp.json from the root mcp.json, ${PLUGIN_ROOT} left as written.
    await writeJson(path.join(copy('0.5.1-dev.28'), '.codex-plugin', 'plugin.json'), { name: 'feima-design', mcpServers: './.mcp.json' });
    await writeJson(path.join(copy('0.5.1-dev.28'), '.mcp.json'), { mcpServers: { 'feima-design': { type: 'stdio', command: 'node', args: ['${PLUGIN_ROOT}/server/out/index.js'] } } });
    let items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.strictEqual(byId(items, 'account-copy')?.status, 'warn');
    assert.match(byId(items, 'account-copy')!.message, /PLUGIN_ROOT/);

    // A newer zip starts through the bootstrap script, which finds the folder itself.
    await fs.rm(copy('0.5.1-dev.28'), { recursive: true });
    await writeJson(path.join(copy('0.5.1-dev.29'), '.codex-plugin', 'plugin.json'), { name: 'feima-design', mcpServers: './.mcp.json' });
    await writeJson(path.join(copy('0.5.1-dev.29'), '.mcp.json'), { mcpServers: { 'feima-design': { type: 'stdio', command: 'node', args: ['-e', 'require(...)', '${PLUGIN_ROOT}'] } } });
    items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.strictEqual(byId(items, 'account-copy')?.status, 'info');
  });

  it('warns when ~/.codex/config.toml registers its own feima-design server, which ChatGPT runs instead of the plugin\'s', async () => {
    const home = await tempHome();
    const paths = chatGptPaths(home);
    const config = path.join(home, '.codex', 'config.toml');
    await fs.mkdir(path.dirname(config), { recursive: true });
    await fs.writeFile(config, '[mcp_servers.askrighto]\ncommand = "npx"\n');
    assert.strictEqual(byId(await runChatGptChecks(paths, quiet), 'codex-config'), undefined, 'another server is fine');
    await fs.writeFile(config, '[mcp_servers.feima-design]\ncommand = "npx"\nargs = ["-y", "@feimacode/open-design-agent-kit-mcp@latest"]\n');
    const item = byId(await runChatGptChecks(paths, quiet), 'codex-config');
    assert.strictEqual(item?.status, 'warn');
    assert.ok(item!.fix!.includes(config) && /\[mcp_servers\.feima-design\]/.test(item!.fix!));
  });

  it('warns under WSL when ChatGPT for Windows has its own plugin folder', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths);
    const items = await runChatGptChecks(paths, { procVersion: 'Linux version 5.15.153.1-microsoft-standard-WSL2', windowsHomes: ['/mnt/c/Users/ana'], startServer: false });
    assert.strictEqual(byId(items, 'wsl')?.status, 'warn');
    assert.match(byId(items, 'wsl')!.fix!, /Windows terminal/);
    const plain = await runChatGptChecks(paths, { procVersion: 'Linux version 6.1', windowsHomes: ['/mnt/c/Users/ana'], startServer: false });
    assert.strictEqual(byId(plain, 'wsl'), undefined);
  });

  it('reads the Codex version from the logs, and never fails on it', async () => {
    const home = await tempHome();
    const paths = chatGptPaths(home);
    await install(paths);
    let items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.strictEqual(byId(items, 'codex-version')?.status, 'info');
    assert.match(byId(items, 'codex-version')!.message, /unknown/);
    await fs.writeFile(path.join(home, '.codex', 'logs_2.sqlite'), Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from('{"client_version":"0.146.0"}\0client_version=0.177.1')]));
    assert.deepStrictEqual(await codexVersionsInLogs(path.join(home, '.codex')), ['0.146.0', '0.177.1']);
    items = await runChatGptChecks(paths, { ...quiet, startServer: false });
    assert.match(byId(items, 'codex-version')!.message, /0\.146\.0, 0\.177\.1/);
  });

  it('writes nothing', async () => {
    const paths = chatGptPaths(await tempHome());
    await install(paths);
    await writeJson(path.join(paths.home, '.codex', 'plugins', 'open-design', 'plugin.json'), { name: 'open-design' });
    const before = await snapshot(paths.home);
    const code = await runInstallChatGpt('chatgpt', { check: true }, paths);
    assert.strictEqual(code, 0);
    assert.deepStrictEqual(await snapshot(paths.home), before);
  });

  it('install exits 1 and keeps the files when the server does not start', async () => {
    const paths = chatGptPaths(await tempHome());
    const dir = await tempHome();
    const zipFile = path.join(dir, 'plugin.zip');
    await fs.writeFile(
      zipFile,
      zipSync({
        'plugin.json': strToU8(JSON.stringify({ name: 'feima-design', version: '9.9.9' })),
        'server.js': strToU8(CRASHING_SERVER),
        'mcp.json': strToU8(JSON.stringify({ mcpServers: { 'feima-design': { command: 'node', args: ['${PLUGIN_ROOT}/server.js'] } } })),
      }),
    );
    const code = await runInstallChatGpt('chatgpt', { from: zipFile }, paths);
    assert.strictEqual(code, 1);
    assert.ok((await fs.stat(path.join(paths.pluginDir, 'server.js'))).isFile());
    const ok = await runInstallChatGpt('chatgpt', { from: zipFile }, paths, async () => ({ ok: true, tools: 5 }));
    assert.strictEqual(ok, 0);
  });
});
