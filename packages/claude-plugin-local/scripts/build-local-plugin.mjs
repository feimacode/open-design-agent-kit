#!/usr/bin/env node
// Copies the plugin in packages/claude-plugin into this one (openspec
// deploy-hosted-gateway). packages/claude-plugin is the plugin submitted to the
// Claude plugin directory, which only accepts local MCP servers from Verified
// organizations, so it connects to the hosted gateway over HTTP and has no
// package.json, lockfile or launcher. This package is the plugin the repo's
// marketplace installs: the same manifest, icon and agent, with its own
// .mcp.json, package.json, lockfile and launcher running the server locally.
// Skills are not copied: generate-claude-skills.mjs renders the local variant
// into this package and the hosted variant into packages/claude-plugin
// (openspec add-hosted-skill-sets).
//
// It also carries a Codex manifest (.codex-plugin/plugin.json, written here from
// .claude-plugin/plugin.json) and .codex-mcp.json, for Codex and ChatGPT
// desktop's Codex mode, which install this plugin from the same marketplaces.
// Codex reads .codex-plugin/ before .claude-plugin/, and expands no
// placeholder in a .codex-plugin MCP file (${CLAUDE_PLUGIN_ROOT} stays literal
// text and the server never starts), so .codex-mcp.json runs the launcher by a
// relative path with "cwd": ".", which Codex resolves to the plugin folder.
// That works from Codex 0.146 (ChatGPT desktop, December 2026) on; a root
// Agent Plugins plugin.json would need a newer Codex. Claude Code reads only
// .claude-plugin/plugin.json and .mcp.json.
//
//   node ./scripts/build-local-plugin.mjs           copy them
//   node ./scripts/build-local-plugin.mjs --check   fail if the copies are stale
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localRoot = path.resolve(__dirname, '..');
const sourceRoot = path.resolve(localRoot, '..', 'claude-plugin');

// Owned by the copy: everything under these is replaced from packages/claude-plugin.
// skills/ isn't copied: generate-claude-skills.mjs renders the local text here
// and the hosted text there (openspec add-hosted-skill-sets).
const COPIED = ['.claude-plugin', 'assets', 'agents'];

async function walk(dir, base = dir) {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full, base)));
    else files.push(path.relative(base, full));
  }
  return files;
}

async function filesUnder(root) {
  const files = new Map();
  for (const item of COPIED) {
    for (const rel of await walk(path.join(root, item))) files.set(path.join(item, rel), path.join(root, item, rel));
  }
  return files;
}

const REPO_URL = 'https://github.com/feimacode/open-design-agent-kit';

/** The Codex manifest (.codex-plugin/plugin.json), from the Claude one. */
export function codexPluginManifest(claude) {
  return {
    name: claude.name,
    version: claude.version,
    description: claude.description,
    author: { name: claude.author.name, url: 'https://github.com/feimacode' },
    homepage: REPO_URL,
    repository: REPO_URL,
    license: claude.license,
    keywords: claude.keywords,
    skills: './skills/',
    mcpServers: './.codex-mcp.json',
    interface: {
      displayName: 'Feima Design',
      shortDescription: 'Posters, decks, pages, posts',
      developerName: 'feimacode',
      category: 'Productivity',
      capabilities: ['Interactive', 'Read', 'Write'],
      websiteURL: REPO_URL,
      supportURL: `${REPO_URL}/issues`,
      privacyPolicyURL: claude.privacyPolicyUrl,
      termsOfServiceURL: `${REPO_URL}/blob/main/docs/legal/terms.md`,
      brandColor: '#FF5A1F',
      composerIcon: claude.icon,
      logo: claude.icon,
    },
  };
}

async function main() {
  const check = process.argv.includes('--check');
  const expected = await filesUnder(sourceRoot);
  const existing = await filesUnder(localRoot);
  const problems = [];

  const claude = JSON.parse(await fs.readFile(path.join(sourceRoot, '.claude-plugin', 'plugin.json'), 'utf8'));
  const manifest = Buffer.from(`${JSON.stringify(codexPluginManifest(claude), null, 2)}\n`);
  const codexManifest = path.join(localRoot, '.codex-plugin', 'plugin.json');
  const actualManifest = await fs.readFile(codexManifest).catch(() => null);
  if (!actualManifest || !actualManifest.equals(manifest)) {
    if (check) problems.push(`${actualManifest ? 'stale' : 'missing'} .codex-plugin/plugin.json`);
    else {
      await fs.mkdir(path.dirname(codexManifest), { recursive: true });
      await fs.writeFile(codexManifest, manifest);
    }
  }

  for (const [rel, src] of expected) {
    const content = await fs.readFile(src);
    const actual = await fs.readFile(path.join(localRoot, rel)).catch(() => null);
    if (actual && actual.equals(content)) continue;
    if (check) problems.push(`${actual ? 'stale' : 'missing'} ${rel}`);
    else {
      await fs.mkdir(path.dirname(path.join(localRoot, rel)), { recursive: true });
      await fs.writeFile(path.join(localRoot, rel), content);
    }
  }
  for (const rel of existing.keys()) {
    if (expected.has(rel)) continue;
    if (check) problems.push(`unexpected ${rel}`);
    else await fs.rm(path.join(localRoot, rel));
  }

  if (problems.length) {
    console.error(`packages/claude-plugin-local is out of date with packages/claude-plugin (run npm run build-local-plugin):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`${check ? '✓ packages/claude-plugin-local matches' : 'Copied'} packages/claude-plugin (${expected.size} files).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
