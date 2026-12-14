#!/usr/bin/env node
// Release gate (openspec add-chatgpt-install-check): ChatGPT desktop runs
// plugins through the Codex it bundles, and shows no error when it can't find
// or start a plugin's server. For each Codex version in
// packages/chatgpt-plugin/codex-versions.json this installs that Codex CLI from
// npm, then in a fresh home:
//   1. the ChatGPT plugin zip, by `install chatgpt --from <zip>` (the CLI from
//      this checkout), turned on with `codex plugin add feima-design@personal`;
//   2. the marketplace plugin (packages/claude-plugin-local), from this
//      checkout's .claude-plugin/marketplace.json, turned on the same way;
// and checks `codex mcp list` shows a feima-design server for each. Exits 1
// naming the version and plugin that failed.
//
//   node scripts/test-codex-plugins.mjs <chatgpt-plugin.zip> [--versions 0.146.0,0.177.1]
//
// Needs network to npm. A home outside the system temp folder, because Codex
// refuses to set up under it.
import { execFileSync } from 'node:child_process';
import { promises as fs, readFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = (msg) => console.log(`[test-codex-plugins] ${msg}`);

const args = process.argv.slice(2);
const zip = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--versions');
if (!zip) {
  console.error('usage: node scripts/test-codex-plugins.mjs <chatgpt-plugin.zip> [--versions a,b]');
  process.exit(2);
}
const versionsArg = args.includes('--versions') ? args[args.indexOf('--versions') + 1] : undefined;
const versions = versionsArg
  ? versionsArg.split(',').filter(Boolean)
  : JSON.parse(readFileSync(path.join(repoRoot, 'packages', 'chatgpt-plugin', 'codex-versions.json'), 'utf8')).versions;

const work = path.join(os.homedir(), '.cache', `feima-codex-gate-${process.pid}`);

function run(cmd, cmdArgs, opts = {}) {
  return execFileSync(cmd, cmdArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 300_000, ...opts });
}

function serverListed(codex, env, cwd) {
  const out = run(codex, ['mcp', 'list'], { env, cwd });
  return out.split('\n').some((line) => /^feima-design\s/.test(line) && /enabled/.test(line));
}

const failures = [];
try {
  for (const version of versions) {
    const prefix = path.join(work, `codex-${version}`);
    await fs.mkdir(prefix, { recursive: true });
    log(`installing @openai/codex@${version}`);
    run('npm', ['install', '--no-save', '--no-audit', '--no-fund', '--prefix', prefix, `@openai/codex@${version}`]);
    const codex = path.join(prefix, 'node_modules', '.bin', 'codex');
    const reported = run(codex, ['--version']).trim();
    if (!reported.endsWith(version)) failures.push(`codex ${version}: --version says "${reported}"`);

    // 1. The ChatGPT plugin zip, the way the docs install it.
    {
      const home = path.join(work, `home-zip-${version}`);
      await fs.mkdir(path.join(home, '.codex'), { recursive: true });
      const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, '.codex') };
      run(process.execPath, [path.join(repoRoot, 'node_modules', '.bin', 'tsx'), path.join(repoRoot, 'packages', 'cli', 'src', 'index.ts'), 'install', 'chatgpt', '--from', path.resolve(zip)], { env, cwd: home });
      run(codex, ['plugin', 'add', 'feima-design@personal'], { env, cwd: home });
      if (serverListed(codex, env, home)) log(`codex ${version}: ChatGPT plugin zip server found`);
      else failures.push(`codex ${version}: no feima-design server for the ChatGPT plugin zip (install chatgpt --from ${zip})`);
    }

    // 2. The marketplace plugin (packages/claude-plugin-local).
    {
      const home = path.join(work, `home-marketplace-${version}`);
      await fs.mkdir(path.join(home, '.codex'), { recursive: true });
      const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, '.codex') };
      run(codex, ['plugin', 'marketplace', 'add', repoRoot], { env, cwd: home });
      run(codex, ['plugin', 'add', 'feima-design@open-design-agent-kit'], { env, cwd: home });
      if (serverListed(codex, env, home)) log(`codex ${version}: marketplace plugin server found`);
      else failures.push(`codex ${version}: no feima-design server for the marketplace plugin (packages/claude-plugin-local)`);
    }
  }
} catch (err) {
  failures.push(`${err.message}${err.stderr ? `\n${err.stderr}` : ''}`);
} finally {
  await fs.rm(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  for (const f of failures) console.error(`[test-codex-plugins] FAIL ${f}`);
  process.exit(1);
}
log(`PASS (${versions.join(', ')})`);
