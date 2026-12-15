#!/usr/bin/env node
// The `next` channel: what each dev build publishes (see
// docs/contributing/releasing.md, "Branches and channels").
//
//   node scripts/next-channel.mjs version <run number>
//     Prints the dev build's version, e.g. 0.5.0-dev.41. The base is the
//     packages' version without its prerelease part; once that version is
//     already on npm (dev right after a release), the base moves to the next
//     minor, so a dev build always sorts above `latest`.
//
//   node scripts/next-channel.mjs plugins --version <v> --out <dir> [--host <url>]
//     Writes the feimacode/feima-design-next repository: two marketplaces
//     (Claude, Copilot) and four plugins built from this checkout's plugin
//     folders, pointed at the dev server (`npx …@<v>`) and the dev host.
//     Nothing in this repository changes; the hosted plugin here keeps the
//     prod URL on every branch.
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copilotMcpConfig } from './build-copilot-plugin.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MCP_PACKAGE = '@feimacode/open-design-agent-kit-mcp';
export const DEV_HOST = 'https://design-dev.feimacode.com/mcp';
export const NEXT_REPO = 'feimacode/feima-design-next';

/** The read-only catalogue endpoint beside a hosted `/mcp` URL. */
export const catalogueUrl = (host) => host.replace(/\/mcp\/?$/, '/catalogue/mcp');

const parse = (v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-.+)?$/.exec(v);
  if (!m) throw new Error(`not a version: ${v}`);
  return m.slice(1, 4).map(Number);
};

/** The dev build version for `current` (a package.json version) given the versions already on npm. */
export function devVersion(current, published, run) {
  if (!/^\d+$/.test(String(run))) throw new Error(`run number must be a whole number, got ${run}`);
  let [major, minor, patch] = parse(current);
  if (published.includes(`${major}.${minor}.${patch}`)) {
    minor += 1;
    patch = 0;
  }
  return `${major}.${minor}.${patch}-dev.${run}`;
}

const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
const writeJson = (file, value) => fs.writeFile(file, JSON.stringify(value, null, 2) + '\n', 'utf8');

async function copyTree(from, to, skip) {
  await fs.cp(from, to, { recursive: true, filter: (src) => !skip.includes(path.basename(src)) });
}

const README = (version, host) => `# Feima Design next

Preview builds of [Feima Design](https://github.com/feimacode/open-design-agent-kit), rebuilt every night from its \`dev\` branch. They can break: for everyday use, install \`feima-design\` from the main repository instead.

This build: server \`${MCP_PACKAGE}@${version}\` (npm tag \`next\`), hosted server \`${host}\`. This repository is written by a workflow; changes made here are overwritten.

## Install

**Claude Code:** \`/plugin marketplace add ${NEXT_REPO}\`, then \`/plugin install feima-design-next@feima-design-next\` (runs the server on your computer, needs Node.js) or \`/plugin install feima-design-next-hosted@feima-design-next\` (uses the dev host).

**claude.ai and Claude Desktop:** Customize > Plugins > Add marketplace, enter \`${NEXT_REPO}\`, and install **Feima Design next hosted** (designs on the dev host) or **Feima Design next serverless** (designs made in Claude's sandbox and kept in your Claude artifacts; only the read-only catalogue of design systems and examples is on the dev host). Chat runs only these two.

**Codex and ChatGPT desktop (Codex mode):** \`codex plugin marketplace add ${NEXT_REPO}\`, then install **Feima Design next** from the plugin list and restart. It runs the server on your computer and needs Node.js (\`node\` and \`npx\` on the PATH).

**GitHub Copilot CLI:** \`copilot plugin marketplace add ${NEXT_REPO}\`, then \`copilot plugin install feima-design-next@feima-design-next\`.

Install one Feima Design plugin at a time: the stable and next plugins have the same skills.
`;

export async function buildNextPlugins({ version, out, host = DEV_HOST }) {
  await fs.rm(path.join(out, 'plugins'), { recursive: true, force: true });
  await fs.rm(path.join(out, '.claude-plugin'), { recursive: true, force: true });
  await fs.rm(path.join(out, '.github', 'plugin'), { recursive: true, force: true });
  const skip = ['node_modules', 'package-lock.json'];

  // Claude, local server: the launcher runs `npx <pin>` when no node_modules is installed.
  const local = path.join(out, 'plugins', 'claude-local');
  await copyTree(path.join(repoRoot, 'packages', 'claude-plugin-local'), local, [...skip, 'scripts']);
  await fs.mkdir(path.join(local, 'scripts'), { recursive: true });
  await fs.copyFile(path.join(repoRoot, 'packages', 'claude-plugin-local', 'scripts', 'open-design-mcp.mjs'), path.join(local, 'scripts', 'open-design-mcp.mjs'));
  const localPkg = await readJson(path.join(local, 'package.json'));
  localPkg.version = version;
  localPkg.dependencies = { [MCP_PACKAGE]: version };
  delete localPkg.devDependencies;
  delete localPkg.scripts;
  await writeJson(path.join(local, 'package.json'), localPkg);
  await renamePlugin(path.join(local, '.claude-plugin', 'plugin.json'), 'feima-design-next', version);
  // Codex and ChatGPT desktop read .codex-plugin/plugin.json.
  await renamePlugin(path.join(local, '.codex-plugin', 'plugin.json'), 'feima-design-next', version);

  // Claude, hosted: the dev host instead of prod.
  const hosted = path.join(out, 'plugins', 'claude-hosted');
  await copyTree(path.join(repoRoot, 'packages', 'claude-plugin'), hosted, skip);
  const mcp = await readJson(path.join(hosted, '.mcp.json'));
  for (const server of Object.values(mcp.mcpServers)) if (server.url) server.url = host;
  await writeJson(path.join(hosted, '.mcp.json'), mcp);
  await renamePlugin(path.join(hosted, '.claude-plugin', 'plugin.json'), 'feima-design-next-hosted', version);

  // Claude, serverless: skills and scripts in Claude's sandbox, plus the
  // read-only catalogue on the dev host.
  const serverless = path.join(out, 'plugins', 'claude-serverless');
  await copyTree(path.join(repoRoot, 'packages', 'claude-plugin-serverless'), serverless, skip);
  const catalogueMcp = await readJson(path.join(serverless, '.mcp.json'));
  for (const server of Object.values(catalogueMcp.mcpServers)) if (server.url) server.url = catalogueUrl(host);
  await writeJson(path.join(serverless, '.mcp.json'), catalogueMcp);
  await renamePlugin(path.join(serverless, '.claude-plugin', 'plugin.json'), 'feima-design-next-serverless', version);

  // Copilot: its mcp.json runs the pinned server with npx.
  const copilot = path.join(out, 'plugins', 'copilot');
  await copyTree(path.join(repoRoot, 'packages', 'copilot-plugin'), copilot, skip);
  await writeJson(path.join(copilot, 'mcp.json'), copilotMcpConfig(version));
  await renamePlugin(path.join(copilot, 'plugin.json'), 'feima-design-next', version);

  const owner = { name: 'feimacode' };
  const description = 'Preview builds of Feima Design from its dev branch. They can break; use feima-design from feimacode/open-design-agent-kit for everyday work.';
  await fs.mkdir(path.join(out, '.claude-plugin'), { recursive: true });
  await writeJson(path.join(out, '.claude-plugin', 'marketplace.json'), {
    name: 'feima-design-next',
    description,
    owner,
    plugins: [
      { name: 'feima-design-next', displayName: 'Feima Design next (local, needs Node.js)', description: `Preview of Feima Design, server ${version} on your computer.`, source: './plugins/claude-local', license: 'MIT', category: 'productivity' },
      { name: 'feima-design-next-hosted', displayName: 'Feima Design next hosted', description: `Preview of Feima Design on the dev host (${new URL(host).host}).`, source: './plugins/claude-hosted', license: 'MIT', category: 'productivity' },
      { name: 'feima-design-next-serverless', displayName: 'Feima Design next serverless', description: `Preview of the serverless Feima Design: designs are made in Claude's sandbox and kept in your Claude artifacts; only the read-only catalogue is on the dev host (${new URL(host).host}).`, source: './plugins/claude-serverless', license: 'MIT', category: 'productivity' },
    ],
  });
  await fs.mkdir(path.join(out, '.github', 'plugin'), { recursive: true });
  await writeJson(path.join(out, '.github', 'plugin', 'marketplace.json'), {
    name: 'feima-design-next',
    description,
    owner,
    plugins: [{ name: 'feima-design-next', description: `Preview of Feima Design, server ${version} on your computer.`, source: './plugins/copilot', license: 'MIT', category: 'productivity' }],
  });
  await fs.writeFile(path.join(out, 'README.md'), README(version, host), 'utf8');
}

async function renamePlugin(file, name, version) {
  const manifest = await readJson(file);
  manifest.name = name;
  manifest.version = version;
  if (manifest.description) manifest.description = `Preview build. ${manifest.description}`;
  const ui = manifest.interface;
  if (ui?.displayName) ui.displayName = `${ui.displayName} next`;
  await writeJson(file, manifest);
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

async function main() {
  const [command, first] = process.argv.slice(2);
  if (command === 'version') {
    const current = (await readJson(path.join(repoRoot, 'packages', 'mcp-server', 'package.json'))).version;
    let published = [];
    try {
      published = JSON.parse(execFileSync('npm', ['view', MCP_PACKAGE, 'versions', '--json'], { encoding: 'utf8' }));
    } catch {
      console.error(`[next-channel] couldn't list ${MCP_PACKAGE} versions on npm; assuming none`);
    }
    console.log(devVersion(current, [].concat(published), first));
  } else if (command === 'plugins') {
    const version = arg('--version');
    const out = arg('--out');
    if (!version || !out) throw new Error('plugins needs --version and --out');
    await buildNextPlugins({ version, out: path.resolve(out), host: arg('--host') ?? DEV_HOST });
    console.log(`[next-channel] wrote ${NEXT_REPO} for ${version} to ${out}`);
  } else {
    console.error('Usage: next-channel.mjs version <run number> | plugins --version <v> --out <dir> [--host <url>]');
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`[next-channel] FAILED: ${err.message}`);
    process.exit(1);
  });
}
