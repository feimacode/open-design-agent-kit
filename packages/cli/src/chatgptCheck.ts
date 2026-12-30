// `install chatgpt --check` (openspec add-chatgpt-install-check): explains in
// plain words why Feima Design's tools don't show up in ChatGPT desktop. The
// app shows no error when a plugin's server fails to start; the tools are just
// missing. Each item names what it looked at and, when it fails, the command or
// step that fixes it. The check writes nothing.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, promises as fs } from 'node:fs';
import * as path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { LEGACY_PLUGIN_NAME, PLUGIN_NAME, legacyPluginDir, type ChatGptPaths } from './chatgptSetup';

export type CheckStatus = 'ok' | 'fail' | 'warn' | 'info';

export interface CheckItem {
  id: 'plugin' | 'layout' | 'stale-copy' | 'marketplace' | 'node' | 'leftovers' | 'account-copy' | 'codex-config' | 'wsl' | 'codex-version' | 'server';
  status: CheckStatus;
  message: string;
  fix?: string;
}

export interface CheckOptions {
  /** Start the installed server the way ChatGPT does. Default true. */
  startServer?: boolean;
  /** How long the server gets to answer initialize and tools/list. Default 20 s. */
  timeoutMs?: number;
  /** The command that reinstalls, shown in fixes. */
  installCommand?: string;
  /** For tests: what /proc/version says (undefined = read it). */
  procVersion?: string | null;
  /** For tests: Windows user folders a WSL install can see (undefined = list /mnt/c/Users). */
  windowsHomes?: string[];
  env?: NodeJS.ProcessEnv;
}

export const MIN_NODE_MAJOR = 18;
const DEFAULT_INSTALL = 'npx @feimacode/open-design-agent-kit install chatgpt';

interface McpServer {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** The installed plugin's server entry, as Codex reads it: .codex-mcp.json first, then the portable mcp.json. */
export async function installedServer(pluginDir: string): Promise<{ file: string; server: McpServer } | undefined> {
  for (const name of ['.codex-mcp.json', 'mcp.json']) {
    const file = path.join(pluginDir, name);
    try {
      const data = (await readJson(file)) as { mcpServers?: Record<string, McpServer> };
      const server = data.mcpServers?.[PLUGIN_NAME];
      if (server) return { file, server };
    } catch {
      // try the next layout
    }
  }
  return undefined;
}

function expand(value: string, pluginDir: string): string {
  return value.replace(/\$\{(?:PLUGIN_ROOT|CLAUDE_PLUGIN_ROOT)\}/g, pluginDir);
}

/** Node's major version from `<node> --version`, or an error line. */
export function nodeVersion(command: string): { major?: number; version?: string; error?: string } {
  const r = spawnSync(command, ['--version'], { encoding: 'utf8', timeout: 10_000, windowsHide: true });
  if (r.error) return { error: (r.error as NodeJS.ErrnoException).code === 'ENOENT' ? 'not found' : r.error.message };
  const version = (r.stdout ?? '').trim();
  const m = /^v(\d+)\./.exec(version);
  if (!m) return { error: `answered "${version || (r.stderr ?? '').trim()}"` };
  return { major: Number(m[1]), version };
}

/** PATH with every folder that holds a `node` removed, as ChatGPT desktop's own PATH often is. */
export function pathWithoutNode(envPath: string | undefined, platform = process.platform): string {
  const sep = platform === 'win32' ? ';' : ':';
  const names = platform === 'win32' ? ['node.exe', 'node.cmd'] : ['node'];
  return (envPath ?? '')
    .split(sep)
    .filter((dir) => dir && !names.some((n) => existsSync(path.join(dir, n))))
    .join(sep);
}


export interface ServerStartResult {
  ok: boolean;
  tools?: number;
  error?: string;
}

/**
 * Starts the installed server the way ChatGPT desktop does: the plugin folder
 * filled in, the home folder as working directory (unless the config names
 * one) and a PATH with no `node` on it; then asks for initialize and
 * tools/list over stdio.
 */
export async function startInstalledServer(paths: ChatGptPaths, timeoutMs = 20_000, env: NodeJS.ProcessEnv = process.env): Promise<ServerStartResult> {
  const found = await installedServer(paths.pluginDir);
  if (!found?.server.command) return { ok: false, error: `no "${PLUGIN_NAME}" server in the plugin's mcp.json` };
  const { server } = found;
  const command = expand(server.command!, paths.pluginDir);
  const args = (server.args ?? []).map((a) => expand(a, paths.pluginDir));
  const cwd = server.cwd ? path.resolve(paths.pluginDir, expand(server.cwd, paths.pluginDir)) : paths.home;
  const childEnv: NodeJS.ProcessEnv = { ...env, ...(server.env ?? {}), PATH: pathWithoutNode(env.PATH) };
  if (process.platform === 'win32') delete childEnv.Path;

  return new Promise<ServerStartResult>((resolve) => {
    let settled = false;
    let stdout = '';
    let stderr = '';
    const child = spawn(command, args, { cwd, env: childEnv, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const finish = (result: ServerStartResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      resolve(result);
    };
    const firstErrorLine = (): string | undefined => stderr.split(/\r?\n/).map((l) => l.trim()).find((l) => /error|cannot|not found|ENOENT|failed/i.test(l)) ?? stderr.split(/\r?\n/).map((l) => l.trim()).find(Boolean);
    const timer = setTimeout(() => finish({ ok: false, error: `no answer within ${Math.round(timeoutMs / 1000)} s${firstErrorLine() ? `: ${firstErrorLine()}` : ''}` }), timeoutMs);
    child.on('error', (err) => finish({ ok: false, error: (err as NodeJS.ErrnoException).code === 'ENOENT' ? `${command} not found` : err.message }));
    child.on('exit', (code) => finish({ ok: false, error: `the server stopped (exit code ${code})${firstErrorLine() ? `: ${firstErrorLine()}` : ''}` }));
    child.stderr.on('data', (d: Buffer) => {
      stderr += d.toString();
    });
    child.stdout.on('data', (d: Buffer) => {
      stdout += d.toString();
      let nl: number;
      while ((nl = stdout.indexOf('\n')) >= 0) {
        const line = stdout.slice(0, nl).trim();
        stdout = stdout.slice(nl + 1);
        if (!line) continue;
        let msg: { id?: number; result?: { tools?: unknown[] }; error?: { message?: string } };
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }
        if (msg.id === 1) {
          if (msg.error) return finish({ ok: false, error: `initialize failed: ${msg.error.message ?? 'unknown error'}` });
          send({ jsonrpc: '2.0', method: 'notifications/initialized' });
          send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
        } else if (msg.id === 2) {
          if (msg.error) return finish({ ok: false, error: `tools/list failed: ${msg.error.message ?? 'unknown error'}` });
          const tools = Array.isArray(msg.result?.tools) ? msg.result!.tools!.length : 0;
          return finish(tools > 0 ? { ok: true, tools } : { ok: false, error: 'the server listed no tools' });
        }
      }
    });
    const send = (msg: unknown): void => {
      if (!settled) child.stdin.write(`${JSON.stringify(msg)}\n`);
    };
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'feima-design-install-check', version: '1' } },
    });
  });
}

const PERSONAL_MARKETPLACE = 'personal';

/** The versions of ChatGPT's own copies of this install (~/.codex/plugins/cache/personal/feima-design/<version>). */
export async function personalCopies(paths: ChatGptPaths): Promise<string[]> {
  try {
    const dir = path.join(paths.home, '.codex', 'plugins', 'cache', PERSONAL_MARKETPLACE, PLUGIN_NAME);
    return (await fs.readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return [];
  }
}

/** Folders under ~/.codex/plugins/cache that hold a copy of this plugin uploaded to the person's account. */
export async function accountCopies(paths: ChatGptPaths): Promise<string[]> {
  const cache = path.join(paths.home, '.codex', 'plugins', 'cache');
  const found: string[] = [];
  const walk = async (dir: string, depth: number): Promise<void> => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const manifest of ['plugin.json', path.join('.codex-plugin', 'plugin.json'), path.join('.claude-plugin', 'plugin.json')]) {
      try {
        const name = ((await readJson(path.join(dir, manifest))) as { name?: string }).name;
        if (name === PLUGIN_NAME || name === LEGACY_PLUGIN_NAME) {
          found.push(dir);
          return;
        }
      } catch {
        // not a plugin folder
      }
    }
    if (depth === 0) return;
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'skills') continue;
      // cache/personal/ is ChatGPT's copy of this install, made when the plugin is turned on.
      if (dir === cache && e.name === PERSONAL_MARKETPLACE) continue;
      await walk(path.join(dir, e.name), depth - 1);
    }
  };
  await walk(cache, 4);
  return found.sort();
}

/**
 * Whether an uploaded copy's server can start. ChatGPT rebuilds an uploaded
 * plugin from its root mcp.json into .mcp.json, and Codex fills in no
 * ${PLUGIN_ROOT} there: zips up to 0.5.1-dev.28 named the server as
 * ${PLUGIN_ROOT}/server/out/index.js, which then never starts. Newer zips
 * start it through a script that finds the plugin folder itself.
 */
export async function uploadedCopyStarts(dir: string): Promise<boolean> {
  for (const name of ['.mcp.json', 'mcp.json']) {
    try {
      const data = (await readJson(path.join(dir, name))) as { mcpServers?: Record<string, McpServer> };
      const server = data.mcpServers?.[PLUGIN_NAME] ?? data.mcpServers?.[LEGACY_PLUGIN_NAME];
      if (!server) continue;
      return !(server.args ?? []).some((a) => /^\$\{(?:PLUGIN_ROOT|CLAUDE_PLUGIN_ROOT)\}[\\/]/.test(a));
    } catch {
      // try the next file
    }
  }
  return false;
}

/**
 * The Codex versions in ChatGPT desktop's logs (`client_version`). Logs are
 * kept in SQLite; the version strings sit in the file as text, so they are
 * read from the bytes and no SQLite library is needed.
 */
export async function codexVersionsInLogs(codexHome: string): Promise<string[] | undefined> {
  const versions = new Set<string>();
  let any = false;
  for (const name of ['logs_2.sqlite', 'logs_2.sqlite-wal', 'logs_1.sqlite']) {
    let bytes: Buffer;
    try {
      const file = path.join(codexHome, name);
      const stat = await fs.stat(file);
      if (stat.size > 512 * 1024 * 1024) continue;
      bytes = await fs.readFile(file);
    } catch {
      continue;
    }
    any = true;
    const text = bytes.toString('latin1');
    for (const m of text.matchAll(/client_version["'=:\s]{1,4}"?(\d+\.\d+\.\d+)/g)) versions.add(m[1]);
  }
  if (!any) return undefined;
  return [...versions].sort(compareVersions);
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

async function windowsHomesFromWsl(): Promise<string[]> {
  try {
    const users = await fs.readdir('/mnt/c/Users', { withFileTypes: true });
    const homes: string[] = [];
    for (const u of users) if (u.isDirectory() && (await exists(path.join('/mnt/c/Users', u.name, '.codex')))) homes.push(path.join('/mnt/c/Users', u.name));
    return homes;
  } catch {
    return [];
  }
}

async function readProcVersion(): Promise<string | null> {
  try {
    return await fs.readFile('/proc/version', 'utf8');
  } catch {
    return null;
  }
}

/** The Codex config file when it registers a server named feima-design itself, else undefined. */
export async function codexConfigServer(configPath: string): Promise<string | undefined> {
  let raw: string;
  try {
    raw = await fs.readFile(configPath, 'utf8');
  } catch {
    return undefined;
  }
  try {
    const parsed = parseToml(raw) as { mcp_servers?: Record<string, unknown> };
    return parsed.mcp_servers && Object.prototype.hasOwnProperty.call(parsed.mcp_servers, PLUGIN_NAME) ? configPath : undefined;
  } catch {
    // An unreadable file: fall back to the table header.
    return new RegExp(`^\\s*\\[mcp_servers\\.(?:"${PLUGIN_NAME}"|${PLUGIN_NAME})\\]`, 'm').test(raw) ? configPath : undefined;
  }
}

export async function runChatGptChecks(paths: ChatGptPaths, options: CheckOptions = {}): Promise<CheckItem[]> {
  const install = options.installCommand ?? DEFAULT_INSTALL;
  const items: CheckItem[] = [];

  // 1. The plugin folder.
  let version: string | undefined;
  try {
    const manifest = (await readJson(path.join(paths.pluginDir, 'plugin.json'))) as { name?: string; version?: string };
    if (manifest.name === PLUGIN_NAME) version = manifest.version;
  } catch {
    // missing or unreadable
  }
  if (version) items.push({ id: 'plugin', status: 'ok', message: `Feima Design ${version} is installed in ${paths.pluginDir}` });
  else items.push({ id: 'plugin', status: 'fail', message: `No Feima Design plugin in ${paths.pluginDir}`, fix: `Run: ${install}` });

  // 1b. The layout Codex reads, and ChatGPT's copy of the install.
  if (version) {
    if (!(await exists(path.join(paths.pluginDir, '.codex-plugin', 'plugin.json')))) {
      items.push({
        id: 'layout',
        status: 'fail',
        message: `Feima Design ${version} predates the plugin layout ChatGPT desktop's Codex reads (.codex-plugin/), so ChatGPT finds its skills but never starts its server`,
        fix: `Run: ${install} to get the newest release, which has it`,
      });
    }
    const copies = await personalCopies(paths);
    if (copies.length > 0 && !copies.includes(version) && !copies.includes('local')) {
      items.push({
        id: 'stale-copy',
        status: 'warn',
        message: `ChatGPT desktop is still using its copy of Feima Design ${copies.join(', ')} (in ${path.join(paths.home, '.codex', 'plugins', 'cache', PERSONAL_MARKETPLACE, PLUGIN_NAME)}), not the ${version} installed now`,
        fix: 'In ChatGPT, open Plugins, turn Feima Design off and on again under Personal, then quit and reopen the app',
      });
    }
  }

  // 2. The marketplace entry.
  let entryOk = false;
  let marketplaceMsg = `${paths.marketplace} doesn't exist`;
  try {
    const data = (await readJson(paths.marketplace)) as { plugins?: Array<{ name?: string; source?: { path?: string } }> };
    const entry = Array.isArray(data.plugins) ? data.plugins.find((p) => p?.name === PLUGIN_NAME) : undefined;
    if (entry?.source?.path === paths.sourcePath) entryOk = true;
    else if (entry) marketplaceMsg = `${paths.marketplace} lists feima-design at ${entry.source?.path ?? 'no path'}, not ${paths.sourcePath}`;
    else marketplaceMsg = `${paths.marketplace} has no feima-design entry`;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') marketplaceMsg = `${paths.marketplace} isn't valid JSON`;
  }
  items.push(entryOk ? { id: 'marketplace', status: 'ok', message: `Listed in ${paths.marketplace}` } : { id: 'marketplace', status: 'fail', message: marketplaceMsg, fix: `Run: ${install}` });

  // 3. The Node the server starts with.
  const found = version ? await installedServer(paths.pluginDir) : undefined;
  if (version) {
    const command = found?.server.command;
    if (!command) {
      items.push({ id: 'node', status: 'fail', message: `The plugin's mcp.json has no "${PLUGIN_NAME}" server`, fix: `Run: ${install}` });
    } else if (command === 'node' || command === 'npx') {
      items.push({
        id: 'node',
        status: 'fail',
        message: `The server starts with plain "${command}", which ChatGPT desktop often can't find (on Windows its PATH has only its own runtime)`,
        fix: `Run: ${install} (it pins the Node.js that runs it)`,
      });
    } else {
      const v = nodeVersion(expand(command, paths.pluginDir));
      if (v.error) items.push({ id: 'node', status: 'fail', message: `The server starts with ${command}, which is ${v.error}`, fix: `Install Node.js ${MIN_NODE_MAJOR} or later (nodejs.org), then run: ${install}` });
      else if ((v.major ?? 0) < MIN_NODE_MAJOR) items.push({ id: 'node', status: 'fail', message: `The server starts with Node.js ${v.version} (${command}); it needs ${MIN_NODE_MAJOR} or later`, fix: `Install a newer Node.js, then run: ${install}` });
      else items.push({ id: 'node', status: 'ok', message: `The server starts with Node.js ${v.version} (${command})` });
    }
  }

  // 4. Leftovers from before the rename.
  const leftovers: string[] = [];
  if (await exists(legacyPluginDir(paths))) leftovers.push(legacyPluginDir(paths));
  try {
    const data = (await readJson(paths.marketplace)) as { plugins?: Array<{ name?: string }> };
    if (Array.isArray(data.plugins) && data.plugins.some((p) => p?.name === LEGACY_PLUGIN_NAME)) leftovers.push(`the "${LEGACY_PLUGIN_NAME}" entry in ${paths.marketplace}`);
  } catch {
    // reported above
  }
  if (leftovers.length > 0) items.push({ id: 'leftovers', status: 'warn', message: `Found the plugin from before the rename to Feima Design: ${leftovers.join(' and ')}`, fix: `Run: ${install} (it removes them), then turn off "Open Design" in ChatGPT's Plugins page` });

  // 5. Copies uploaded to the person's ChatGPT account.
  const copies = await accountCopies(paths);
  const broken: string[] = [];
  for (const dir of copies) if (!(await uploadedCopyStarts(dir))) broken.push(dir);
  if (broken.length > 0) {
    items.push({
      id: 'account-copy',
      status: 'warn',
      message: `A copy of the plugin uploaded to your ChatGPT account is in ${broken.join(', ')}. It comes from a zip whose server can't start when uploaded (ChatGPT leaves \${PLUGIN_ROOT} in its path), so it shows the skills but no tools, and can hide this install's tools`,
      fix: 'In ChatGPT, open Plugins and remove the Feima Design (or Open Design) plugin you uploaded. Keep the one under Personal, or upload a newer zip (one built after 2026-12-13)',
    });
  }
  const working = copies.filter((dir) => !broken.includes(dir));
  if (working.length > 0) {
    items.push({
      id: 'account-copy',
      status: version ? 'warn' : 'info',
      message: `A copy of the plugin uploaded to your ChatGPT account is in ${working.join(', ')}${version ? '. With this install too, ChatGPT may run either one' : ''}`,
      ...(version ? { fix: 'Turn on only one Feima Design in ChatGPT\'s Plugins page: the one under Personal, or the one you uploaded' } : {}),
    });
  }

  // 5b. A Codex config entry under the same server name, from the Codex CLI setup
  // (`init`), takes the plugin's place: ChatGPT desktop runs that server instead,
  // so the plugin's tools and pages (the sidebar home page) never show.
  const configEntry = await codexConfigServer(path.join(paths.home, '.codex', 'config.toml'));
  if (configEntry) {
    items.push({
      id: 'codex-config',
      status: 'warn',
      message: `${configEntry} has its own [mcp_servers.${PLUGIN_NAME}] entry. ChatGPT desktop runs that server in place of the plugin's, so you get its version, not the plugin's, and no Feima Design page in the sidebar`,
      fix: `Delete the [mcp_servers.${PLUGIN_NAME}] section from ${configEntry}, then quit and reopen ChatGPT. The plugin brings its own server`,
    });
  }

  // 6. WSL and Windows.
  const procVersion = options.procVersion === undefined ? await readProcVersion() : options.procVersion;
  if (procVersion && /microsoft/i.test(procVersion)) {
    const homes = options.windowsHomes ?? (await windowsHomesFromWsl());
    if (homes.length > 0) {
      items.push({
        id: 'wsl',
        status: 'warn',
        message: `This is WSL, and ChatGPT for Windows keeps its plugins in ${homes.map((h) => path.join(h, '.codex')).join(', ')}. An install here only reaches ChatGPT running inside WSL`,
        fix: `If you use ChatGPT for Windows, run the install from a Windows terminal (PowerShell) too: ${install}`,
      });
    }
  }

  // 7. The Codex version ChatGPT desktop runs (from its logs; never fails).
  const versions = await codexVersionsInLogs(path.join(paths.home, '.codex'));
  if (versions === undefined) items.push({ id: 'codex-version', status: 'info', message: `No ChatGPT desktop logs in ${path.join(paths.home, '.codex')}, so the Codex version it runs is unknown (open ChatGPT desktop once, then check again)` });
  else if (versions.length === 0) items.push({ id: 'codex-version', status: 'info', message: 'Could not read the Codex version from ChatGPT desktop\'s logs' });
  else items.push({ id: 'codex-version', status: 'info', message: `Codex versions in ChatGPT desktop's logs: ${versions.join(', ')} (include this in a bug report)` });

  // 8. Start the server the way ChatGPT does.
  if (version && options.startServer !== false && found?.server.command) {
    const r = await startInstalledServer(paths, options.timeoutMs ?? 20_000, options.env ?? process.env);
    items.push(
      r.ok
        ? { id: 'server', status: 'ok', message: `The server starts from your home folder with no node on the PATH and lists ${r.tools} tools` }
        : { id: 'server', status: 'fail', message: `The server didn't start the way ChatGPT starts it: ${r.error}`, fix: `Run: ${install}. If it still fails, open an issue with this output: https://github.com/feimacode/open-design-agent-kit/issues` },
    );
  }
  return items;
}

const MARK: Record<CheckStatus, string> = { ok: 'ok  ', fail: 'FAIL', warn: 'warn', info: 'info' };

export function formatCheckItems(items: CheckItem[]): string {
  const lines: string[] = [];
  for (const item of items) {
    lines.push(`${MARK[item.status]}  ${item.message}`);
    if (item.fix && item.status !== 'ok') lines.push(`      Fix: ${item.fix}`);
  }
  const failed = items.filter((i) => i.status === 'fail').length;
  const warned = items.filter((i) => i.status === 'warn').length;
  lines.push('');
  lines.push(
    failed > 0
      ? `${failed} problem${failed === 1 ? '' : 's'} to fix${warned ? `, ${warned} warning${warned === 1 ? '' : 's'}` : ''}. After fixing, quit and reopen ChatGPT desktop.`
      : warned > 0
        ? `No problems, ${warned} warning${warned === 1 ? '' : 's'}. If the tools are still missing, quit and reopen ChatGPT desktop and check that Feima Design is turned on under Plugins > Personal.`
        : 'Everything checks out. If the tools are still missing, quit and reopen ChatGPT desktop and check that Feima Design is turned on under Plugins > Personal.',
  );
  return lines.join('\n');
}
