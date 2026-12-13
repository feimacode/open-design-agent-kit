#!/usr/bin/env node
// Hosted skills name no hidden tool (openspec add-hosted-skill-sets).
//
// The hosted server hides the tools that need the user's own computer or
// accounts (REMOTE_HIDDEN_TOOLS in packages/mcp-server/src/remote.ts). Every
// skill a hosted build carries is rendered with its hosted text and searched
// for those names, as whole words:
//   - packages/claude-plugin/skills (the Claude hosted plugin and the source of
//     the Claude directory copy), as committed;
//   - the ChatGPT hosted zip's skills, rendered into a temporary folder;
//   - the hosted server's prompts and the skill bodies prepare_feima_design_brief
//     returns there.
// It also checks that the overview and every local skill have well-formed
// local-only / hosted-only regions. Task prompts are checked when they load.
//
//   node ./scripts/check-hosted-skills.mjs
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { forVariant, loadLocalPrompts, promptIsForVariant, renderPromptBody, variantRegionProblems } from './localPrompts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const contentRoot = path.resolve(here, '..');
const packages = path.resolve(contentRoot, '..');
const assetsRoot = path.join(contentRoot, 'assets', 'open-design');

/** The hidden tool names, read from the server's source so there is one list. */
export async function hiddenToolNames(remoteSource = path.join(packages, 'mcp-server', 'src', 'remote.ts')) {
  const text = await fs.readFile(remoteSource, 'utf8');
  const block = text.match(/export const REMOTE_HIDDEN_TOOLS[^=]*=\s*\{([\s\S]*?)\n\};/);
  if (!block) throw new Error(`REMOTE_HIDDEN_TOOLS not found in ${remoteSource}`);
  const names = [...block[1].matchAll(/^\s*([a-z0-9_]+):/gm)].map((m) => m[1]);
  if (names.length < 10) throw new Error(`REMOTE_HIDDEN_TOOLS parsed to ${names.length} names; expected about 20. Has remote.ts changed shape?`);
  return names;
}

/** `[tool, …]` hidden tools `text` names as whole words. */
export function hiddenToolsIn(text, names) {
  return names.filter((name) => new RegExp(`(^|[^a-z0-9_])${name}($|[^a-z0-9_])`).test(text));
}

async function markdownFiles(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await markdownFiles(full)));
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

async function main() {
  const names = await hiddenToolNames();
  const problems = [];
  const rel = (file) => path.relative(path.resolve(packages, '..'), file);
  const scan = (label, text) => {
    for (const tool of hiddenToolsIn(text, names)) problems.push(`${label} names ${tool}, which the hosted server hides`);
  };

  // Regions are well formed in every source that isn't a task prompt.
  const sources = [path.join(contentRoot, 'local', 'overview', 'SKILL.md'), ...(await markdownFiles(path.join(contentRoot, 'local', 'skills')))];
  for (const file of sources) {
    for (const problem of variantRegionProblems(await fs.readFile(file, 'utf8'))) problems.push(`${rel(file)}: ${problem}`);
  }

  // The Claude hosted plugin, as committed.
  for (const file of await markdownFiles(path.join(packages, 'claude-plugin', 'skills'))) scan(rel(file), await fs.readFile(file, 'utf8'));

  // The ChatGPT hosted zip's skills.
  const stage = await fs.mkdtemp(path.join(os.tmpdir(), 'od-hosted-skills-'));
  try {
    const { generateCodexSkills } = await import(pathToFileURL(path.join(packages, 'codex', 'scripts', 'generate-codex-skills.mjs')).href);
    const log = console.log;
    console.log = () => {};
    try {
      await generateCodexSkills(stage, 'hosted');
    } finally {
      console.log = log;
    }
    for (const file of await markdownFiles(stage)) scan(`ChatGPT hosted zip ${path.relative(stage, file)}`, await fs.readFile(file, 'utf8'));
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }

  // The hosted server's prompts and the skill bodies its brief tool returns.
  for (const prompt of (await loadLocalPrompts(assetsRoot)).filter((p) => promptIsForVariant(p, 'hosted') && (!p.hosts || p.hosts.includes('mcp')))) {
    scan(`hosted MCP prompt ${prompt.name}`, renderPromptBody(prompt, '', 'mcp', 'hosted'));
  }
  for (const file of await markdownFiles(path.join(contentRoot, 'local', 'skills'))) {
    scan(`hosted brief for ${rel(file)}`, forVariant(await fs.readFile(file, 'utf8'), 'hosted'));
  }

  if (problems.length > 0) {
    console.error(
      `Hosted skills name tools the hosted server hides:\n${problems.map((p) => `  - ${p}`).join('\n')}\n` +
        'Put that text in a <!-- local-only --> region (with a <!-- hosted-only --> alternative if the hosted skill needs one), ' +
        'or mark the skill hosted: none, then run `npm run sync-content`.',
    );
    process.exit(1);
  }
  console.log(`Hosted skills name none of the ${names.length} tools the hosted server hides.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
