#!/usr/bin/env node
// Starts the plugin's MCP server. Claude Code installs the plugin's locked
// dependencies at install time, so the server is normally already in
// node_modules and runs from there. Claude Desktop installs none, so this
// falls back to `npx` with the same pinned version (downloaded once, then
// cached). No dependencies of its own: it has to run before any are installed.
// Codex and ChatGPT desktop start it too, from .codex-mcp.json (named by
// .codex-plugin/plugin.json), with OPEN_DESIGN_LAUNCHER=chatgpt-plugin and the plugin folder
// as the working folder.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const MCP_PACKAGE = '@feimacode/open-design-agent-kit-mcp';
const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const installed = path.join(pluginRoot, 'node_modules', ...MCP_PACKAGE.split('/'), 'out', 'index.js');

function command() {
  if (existsSync(installed)) return { cmd: process.execPath, args: [installed] };
  const pin = JSON.parse(readFileSync(path.join(pluginRoot, 'package.json'), 'utf8')).dependencies[MCP_PACKAGE];
  return { cmd: process.platform === 'win32' ? 'npx.cmd' : 'npx', args: ['-y', `${MCP_PACKAGE}@${pin}`] };
}

const { cmd, args } = command();
// OPEN_DESIGN_LAUNCHER tells the server it runs for the plugin, so in Claude
// Desktop it can hand its tools to the Feima Design desktop extension when that
// is running too (openspec add-desktop-extension-bundle).
// Codex and ChatGPT desktop set it to chatgpt-plugin in .codex-mcp.json; keep that.
const launcher = process.env.OPEN_DESIGN_LAUNCHER?.trim() === 'chatgpt-plugin' ? 'chatgpt-plugin' : 'claude-plugin';
const env = { ...process.env, OPEN_DESIGN_LAUNCHER: launcher };
// The plugin's own folder is never the user's: Codex starts plugin servers
// there. Started from it, the server runs from home instead, so it doesn't
// save designs into the plugin (with the npx fallback the server isn't inside
// the plugin folder, so it can't tell) and uses MCP roots or the managed folder.
const within = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};
const cwd = within(pluginRoot, process.cwd()) ? os.homedir() : process.cwd();
// Windows can only start npx.cmd through a shell. Node itself starts without
// one: cmd.exe would split an unquoted C:\Program Files\nodejs\node.exe (#66).
const child = spawn(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && cmd.endsWith('.cmd'), env });
child.on('error', (err) => {
  console.error(`open-design: could not start the MCP server with ${cmd} (${err.message}). Node.js 18 or later must be on PATH.`);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
