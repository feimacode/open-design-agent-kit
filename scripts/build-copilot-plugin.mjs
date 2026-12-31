#!/usr/bin/env node
// Builds packages/copilot-plugin, the Feima Design plugin for GitHub Copilot
// (Copilot CLI and the Copilot app), listed in the awesome-copilot
// marketplace. It is the same plugin as packages/claude-plugin-local, in the
// Agent Plugins v1.0.0 layout Copilot expects, with the Claude-only passages
// (`<!-- claude-only -->` blocks: Claude artifacts and sync) left out:
//   plugin.json                        the manifest
//   mcp.json                           runs the pinned server with `npx`, so
//                                      Copilot sees and manages the server
//                                      process itself (no wrapper script)
//   assets/icon.png                    the plugin's icon (no manifest field for it)
//   skills/                            standard skills
//   com.github.copilot/agents/*.md     Copilot-specific content: the agent, with
//                                      Copilot tool names in its frontmatter
//
// Owned by this script: everything but README.md.
//
//   node scripts/build-copilot-plugin.mjs           write them
//   node scripts/build-copilot-plugin.mjs --check   fail if they are stale
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(repoRoot, 'packages', 'claude-plugin');
const localRoot = path.join(repoRoot, 'packages', 'claude-plugin-local');
const pluginRoot = path.join(repoRoot, 'packages', 'copilot-plugin');
const MCP_PACKAGE = '@feimacode/open-design-agent-kit-mcp';
/** Source folder (assets from packages/claude-plugin, skills and agents from packages/claude-plugin-local) -> folder in the Copilot plugin. */
const COPIED = { assets: 'assets', skills: 'skills', agents: path.join('com.github.copilot', 'agents') };
/** Folders this script owns: files in them that it didn't write are removed. */
const OWNED = ['assets', 'skills', 'com.github.copilot', 'agents', 'scripts'];
/** Claude Code tool names -> Copilot tool aliases, for agent frontmatter. */
const COPILOT_TOOLS = { Read: 'read', Glob: 'search', Grep: 'search', Edit: 'edit', Write: 'edit', MultiEdit: 'edit', Bash: 'execute', WebFetch: 'web', WebSearch: 'web', Task: 'agent' };
const CLAUDE_ONLY_RE = /\n?<!-- claude-only -->[\s\S]*?<!-- \/claude-only -->\n?/g;
const REPO_URL = 'https://github.com/feimacode/open-design-agent-kit';
/**
 * Copilot lists an MCP server's tools with the server's name in front
 * (feima-design-list_feima_design_skills), so a skill's bare tool names cost the
 * agent a failed call ("Tool does not exist") before it finds the prefixed one.
 */
export const COPILOT_TOOL_NOTE =
  '> **Tool names in GitHub Copilot:** Copilot lists this plugin\'s tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.';

/** The top-level fields the Agent Plugins 1.0 manifest schema allows; awesome-copilot refuses any other. */
const MANIFEST_FIELDS = ['$schema', 'name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'extensions'];

/** What awesome-copilot's checks would refuse in the built files (path -> content): unknown manifest fields, frontmatter that isn't valid YAML. */
export function listingProblems(files) {
  const problems = [];
  for (const [rel, content] of files) {
    const text = content.toString('utf8');
    if (rel === 'plugin.json') {
      for (const field of Object.keys(JSON.parse(text))) {
        if (!MANIFEST_FIELDS.includes(field)) problems.push(`plugin.json: "${field}" is not an Agent Plugins 1.0 field`);
      }
    } else if (rel.endsWith('.md') && text.startsWith('---\n')) {
      try {
        matter(text, {}); // options given, so gray-matter doesn't answer from its cache
      } catch (err) {
        problems.push(`${rel}: frontmatter is not valid YAML (${err.reason ?? err.message}); a value containing ": " needs quotes or other wording`);
      }
    }
  }
  return problems;
}

const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

async function walk(dir, base = dir) {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full, base)));
    else files.push(path.relative(base, full));
  }
  return files;
}

/** An agent's `tools: Read, Glob, Grep` line in Copilot's form: `tools: ['read', 'search']`. */
function copilotTools(text, file) {
  return text.replace(/^(---\n[\s\S]*?^)tools: (.+)$/m, (_, head, list) => {
    const tools = [];
    for (const name of list.split(',').map((t) => t.trim()).filter(Boolean)) {
      const alias = COPILOT_TOOLS[name];
      if (!alias) throw new Error(`${file}: no Copilot tool alias for "${name}"; add it to COPILOT_TOOLS`);
      if (!tools.includes(alias)) tools.push(alias);
    }
    return `${head}tools: [${tools.map((t) => `'${t}'`).join(', ')}]`;
  });
}

/** A copied file as Copilot sees it: Claude-only blocks dropped from Markdown, Copilot tool names in agents. */
function forCopilot(rel, content, isAgent) {
  if (!rel.endsWith('.md')) return content;
  let text = content.toString('utf8');
  if (text.includes('<!-- claude-only -->')) text = text.replace(CLAUDE_ONLY_RE, '\n').replace(/\n{3,}/g, '\n\n');
  if (isAgent) text = copilotTools(text, rel);
  else if (/\b[a-z_]+_feima_design_[a-z_]*\b/.test(text)) text = withToolNote(text);
  return Buffer.from(text);
}

/** The tool-name note, right after the frontmatter. */
export function withToolNote(text) {
  const front = /^---\n[\s\S]*?\n---\n/.exec(text);
  const at = front ? front[0].length : 0;
  return `${text.slice(0, at)}\n${COPILOT_TOOL_NOTE}\n${text.slice(at)}`;
}

async function expectedFiles() {
  const files = new Map();
  for (const [from, to] of Object.entries(COPIED)) {
    // Skills and agents come from the local plugin: packages/claude-plugin's are the hosted render (openspec add-hosted-skill-sets), and Copilot runs the local server.
    const root = from === 'assets' ? sourceRoot : localRoot;
    for (const rel of await walk(path.join(root, from))) {
      files.set(path.join(to, rel), forCopilot(rel, await fs.readFile(path.join(root, from, rel)), from === 'agents'));
    }
  }

  const claude = await readJson(path.join(sourceRoot, '.claude-plugin', 'plugin.json'));
  const manifest = {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
    name: claude.name,
    version: claude.version,
    description: claude.description,
    author: { name: claude.author.name, url: 'https://github.com/feimacode' },
    homepage: `${REPO_URL}/tree/main/packages/copilot-plugin`,
    repository: REPO_URL,
    license: claude.license,
    keywords: [...claude.keywords, 'copilot', 'mcp'],
    // No `icon`: the GitHub Copilot app would show it, but it isn't an Agent
    // Plugins 1.0 field and awesome-copilot refuses a manifest that has it.
  };
  files.set('plugin.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));

  const pin = (await readJson(path.join(localRoot, 'package.json'))).dependencies[MCP_PACKAGE];
  files.set('mcp.json', Buffer.from(`${JSON.stringify(copilotMcpConfig(pin), null, 2)}\n`));
  return files;
}

/** The plugin's mcp.json: Copilot starts the pinned server with npx and manages that process. */
export function copilotMcpConfig(version) {
  return {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
    mcpServers: {
      'feima-design': { type: 'stdio', command: 'npx', args: ['-y', `${MCP_PACKAGE}@${version}`] },
    },
  };
}

async function main() {
  const check = process.argv.includes('--check');
  const expected = await expectedFiles();
  const refused = listingProblems(expected);
  if (refused.length) throw new Error(`awesome-copilot would refuse packages/copilot-plugin:\n  ${refused.join('\n  ')}`);
  const problems = [];

  for (const [rel, content] of expected) {
    const actual = await fs.readFile(path.join(pluginRoot, rel)).catch(() => null);
    if (actual && actual.equals(content)) continue;
    if (check) problems.push(`${actual ? 'stale' : 'missing'} ${rel}`);
    else {
      await fs.mkdir(path.dirname(path.join(pluginRoot, rel)), { recursive: true });
      await fs.writeFile(path.join(pluginRoot, rel), content);
    }
  }
  for (const item of OWNED) {
    for (const rel of (await walk(path.join(pluginRoot, item))).map((r) => path.join(item, r))) {
      if (expected.has(rel)) continue;
      if (check) problems.push(`unexpected ${rel}`);
      else await fs.rm(path.join(pluginRoot, rel));
    }
  }
  if (!check) {
    for (const item of OWNED) await removeEmptyDirs(path.join(pluginRoot, item));
  }

  if (problems.length) {
    console.error(`packages/copilot-plugin is out of date (run node scripts/build-copilot-plugin.mjs):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`${check ? '✓ packages/copilot-plugin is up to date' : 'Built packages/copilot-plugin'} (${expected.size} files).`);
}

async function removeEmptyDirs(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => null);
  if (!entries) return;
  for (const entry of entries) if (entry.isDirectory()) await removeEmptyDirs(path.join(dir, entry.name));
  if ((await fs.readdir(dir)).length === 0) await fs.rmdir(dir);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
