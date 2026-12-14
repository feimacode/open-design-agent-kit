#!/usr/bin/env node
// Process safeguard, same family as packages/content/scripts/check-content-sync.mjs
// and packages/vscode/scripts/check-content-mirror.mjs: recomputes what
// generate-claude-skills.mjs would produce right now and diffs it in memory
// against what's actually committed under skills/, so a content refresh
// that forgot to also re-run generate-claude-skills.mjs (and commit the
// result) is caught, not silently shipped stale.
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectCuratedEntries } from '../../content/scripts/curatedEntries.mjs';
import { forVariant, loadLocalPrompts, promptIsForHost, promptIsForVariant, renderPromptBody } from '../../content/scripts/localPrompts.mjs';
import { buildRemixableExamplesReference } from '../../content/scripts/remixableExamplesReference.mjs';
import { checkIntegrationUsage } from '../../content/scripts/integrations.mjs';
import { loadVoice, voiceRegionIsCurrent } from '../../content/scripts/voice.mjs';
import { rubricFromPrompts, rubricRegionIsCurrent } from '../../content/scripts/critiqueRubric.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// The skills and agent live in packages/claude-plugin, the plugin submitted to the
// Claude plugin directory; build-local-plugin.mjs copies them into this one.
const pluginRoot = path.resolve(__dirname, '..', '..', 'claude-plugin');
const assetsRoot = path.resolve(pluginRoot, '..', 'content', 'assets', 'open-design');
const committedSkillsDir = path.join(pluginRoot, 'skills');
// The hosted text goes to packages/claude-plugin, the local text to this plugin (openspec add-hosted-skill-sets).
const VARIANT_DIRS = { hosted: committedSkillsDir, local: path.resolve(__dirname, '..', 'skills') };
const overviewSource = path.resolve(pluginRoot, '..', 'content', 'local', 'overview', 'SKILL.md');

// Duplicated from generate-claude-skills.mjs rather than imported, so this
// check exercises the exact same rendering logic as a fresh copy, not a
// shared closure that could silently diverge in a way that always agrees
// with itself.
function skillDirName(entry) {
  return entry.publicId.replace(/:/g, '-');
}

function skillMdContent(entry) {
  const placeholder = entry.examplePrompt
    ? entry.examplePrompt.replace(/"/g, '\\"')
    : `What do you want to build with ${entry.displayName}?`;
  // Kept in sync with generate-claude-skills.mjs's own hyphenated-name
  // rationale (see there): colons render as spaces in VS Code's chat input.
  // The folder name is the same string.
  const invocationName = skillDirName(entry);
  return `---
name: "${invocationName}"
description: ${entry.displayName} (Feima Design) — use only when the user explicitly runs this skill
disable-model-invocation: true
argument-hint: a brief describing what to build (optional — defaults to a starting example)
---

<!-- generated:curated-entry -->

Use the Feima Design skill \`${entry.publicId}\` (${entry.displayName}).

Brief: "$ARGUMENTS", or if empty: "${placeholder}"

Call \`prepare_feima_design_brief\` (the feima-design MCP server's tool) with skillId "${entry.publicId}" and this brief — call \`list_feima_design_design_systems\` first if the user names a brand or visual direction, or \`recommend_feima_design_design_systems\` if they name none and no design system is active. Author the files yourself with your own file-editing tools per the returned instructions, then call \`register_feima_design_artifact\`.
`;
}

// Hand-written, host-agnostic prompts from packages/content/local/prompts/
// (e.g. feima-design-social-post), rendered as explicit-only skills.
// Unlike the per-entry curated skills, these are workflows the model should
// reach on its own for a matching request — so no disable-model-invocation.
function localPromptSkillMdContent(prompt, variant) {
  return `---
name: "${prompt.name}"
description: ${prompt.description}${prompt.modelTrigger ? ` — ${prompt.modelTrigger}` : ''}
argument-hint: ${prompt.argumentHint ?? 'a brief'}
---

<!-- generated:curated-entry -->

${renderPromptBody(prompt, `"$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "${prompt.placeholder}")`, 'claude', variant)}
`;
}

async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Every skill and overview that names a tool in its host-prefixed `mcp__plugin_…` form. */
async function prefixedToolNames(repoRoot) {
  const roots = [
    committedSkillsDir,
    path.join(repoRoot, '.agents', 'skills'),
    path.join(repoRoot, 'packages', 'cli', 'assets', 'claude-skills'),
    path.join(repoRoot, 'packages', 'cli', 'assets', 'codex-skills'),
    path.join(repoRoot, 'packages', 'content', 'local'),
  ];
  const problems = [];
  const walk = async (dir) => {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith('.md') && (await fs.readFile(full, 'utf8')).includes('mcp__plugin_')) {
        problems.push(`${path.relative(repoRoot, full)} names a tool with the mcp__plugin_ prefix; use the bare tool name so it works with the desktop extension too`);
      }
    }
  };
  for (const root of roots) if (await pathExists(root)) await walk(root);
  return problems;
}

const repoRoot = path.resolve(pluginRoot, '..', '..');

async function main() {
  const entries = await collectCuratedEntries(assetsRoot);
  const localPrompts = (await loadLocalPrompts(assetsRoot)).filter((p) => promptIsForHost(p, 'claude'));
  const problems = [];
  const overview = await fs.readFile(overviewSource, 'utf8');
  const expectedReference = await buildRemixableExamplesReference(assetsRoot);

  for (const [variant, skillsDir] of Object.entries(VARIANT_DIRS)) {
    const label = path.relative(repoRoot, skillsDir);
    const prompts = localPrompts.filter((p) => promptIsForVariant(p, variant));
    const expectedIds = new Set([...entries.map(skillDirName), ...prompts.map((p) => p.name)]);

    for (const entry of entries) {
      const committedPath = path.join(skillsDir, skillDirName(entry), 'SKILL.md');
      if (!(await pathExists(committedPath))) {
        problems.push(`missing generated skill for curated entry "${entry.id}" (${label}/${skillDirName(entry)})`);
        continue;
      }
      if ((await fs.readFile(committedPath, 'utf8')) !== skillMdContent(entry)) problems.push(`stale generated skill content for "${entry.id}" in ${label}`);
    }

    for (const prompt of prompts) {
      const committedPath = path.join(skillsDir, prompt.name, 'SKILL.md');
      if (!(await pathExists(committedPath))) {
        problems.push(`missing generated skill for local prompt "${prompt.name}" in ${label}`);
        continue;
      }
      if ((await fs.readFile(committedPath, 'utf8')) !== localPromptSkillMdContent(prompt, variant)) {
        problems.push(`stale generated skill content for local prompt "${prompt.name}" in ${label}`);
      }
    }

    // Only flags directories the generator itself would recognize as its own
    // output (carrying the generated-marker), so a hand-authored skill is never
    // mistaken for drift. In the hosted plugin this also catches a skill marked
    // hosted: none.
    const existingDirs = (await fs.readdir(skillsDir, { withFileTypes: true })).filter((e) => e.isDirectory() && e.name !== 'feima-design').map((e) => e.name);
    for (const dirName of existingDirs) {
      if (expectedIds.has(dirName)) continue;
      const skillMdPath = path.join(skillsDir, dirName, 'SKILL.md');
      if (!(await pathExists(skillMdPath))) continue;
      if ((await fs.readFile(skillMdPath, 'utf8')).includes('<!-- generated:curated-entry -->')) {
        problems.push(`stale generated skill directory in ${label}: "${dirName}"`);
      }
    }

    const overviewPath = path.join(skillsDir, 'feima-design', 'SKILL.md');
    if (!(await pathExists(overviewPath))) problems.push(`missing ${label}/feima-design/SKILL.md`);
    else if ((await fs.readFile(overviewPath, 'utf8')) !== forVariant(overview, variant)) problems.push(`stale ${label}/feima-design/SKILL.md (its source is packages/content/local/overview/SKILL.md)`);

    const referencePath = path.join(skillsDir, 'feima-design', 'references', 'remixable-examples.md');
    if (!(await pathExists(referencePath))) problems.push(`missing ${label}/feima-design/references/remixable-examples.md`);
    else if ((await fs.readFile(referencePath, 'utf8')) !== expectedReference) problems.push(`stale ${label}/feima-design/references/remixable-examples.md`);
  }

  // Third-party MCP tools keep the agent's per-call approval, and every host's
  // overview carries the shared integration block (openspec add-integration-registry).
  const integrationsFile = path.join(assetsRoot, 'integrations.json');
  if (await pathExists(integrationsFile)) {
    const registry = JSON.parse(await fs.readFile(integrationsFile, 'utf8'));
    const skillRoots = [committedSkillsDir, path.join(repoRoot, '.agents', 'skills'), path.join(repoRoot, 'packages', 'cli', 'assets', 'claude-skills'), path.join(repoRoot, 'packages', 'cli', 'assets', 'codex-skills')];
    const skills = [];
    for (const root of skillRoots) {
      if (!(await pathExists(root))) continue;
      for (const dir of await fs.readdir(root, { withFileTypes: true })) {
        const file = path.join(root, dir.name, 'SKILL.md');
        if (dir.isDirectory() && (await pathExists(file))) skills.push({ file: path.relative(repoRoot, file), content: await fs.readFile(file, 'utf8') });
      }
    }
    const overviewFiles = [
      path.join(committedSkillsDir, 'feima-design', 'SKILL.md'),
      path.join(repoRoot, '.agents', 'skills', 'feima-design', 'SKILL.md'),
      path.join(repoRoot, 'packages', 'cli', 'assets', 'claude-skills', 'feima-design', 'SKILL.md'),
      path.join(repoRoot, 'packages', 'cli', 'assets', 'codex-skills', 'feima-design', 'SKILL.md'),
      path.join(repoRoot, 'packages', 'vscode', 'instructions', 'open-design.instructions.md'),
    ];
    const overviews = [];
    for (const file of overviewFiles) {
      if (await pathExists(file)) overviews.push({ file: path.relative(repoRoot, file), content: await fs.readFile(file, 'utf8') });
      else problems.push(`missing overview ${path.relative(repoRoot, file)}`);
    }
    problems.push(...checkIntegrationUsage(registry, skills, overviews));
  }

  // Every overview carries the shared voice block (openspec plain-language-replies).
  const voice = await loadVoice(assetsRoot);
  // Rendered overviews carry the voice block rendered for their variant (local-only / hosted-only regions, openspec add-hosted-skill-sets).
  for (const [file, variant] of [
    [overviewSource, undefined],
    [path.join(committedSkillsDir, 'feima-design', 'SKILL.md'), 'hosted'],
    [path.join(VARIANT_DIRS.local, 'feima-design', 'SKILL.md'), 'local'],
    [path.join(repoRoot, '.agents', 'skills', 'feima-design', 'SKILL.md'), 'local'],
    [path.join(repoRoot, 'packages', 'cli', 'assets', 'claude-skills', 'feima-design', 'SKILL.md'), 'local'],
    [path.join(repoRoot, 'packages', 'cli', 'assets', 'codex-skills', 'feima-design', 'SKILL.md'), 'local'],
    [path.join(repoRoot, 'packages', 'vscode', 'instructions', 'open-design.instructions.md'), 'local'],
  ]) {
    const expected = variant ? forVariant(voice, variant).trim() : voice;
    if ((await pathExists(file)) && !voiceRegionIsCurrent(await fs.readFile(file, 'utf8'), expected)) problems.push(`stale or missing voice block in ${path.relative(repoRoot, file)}`);
  }

  // The design-critic agent carries the critique skill's rubric (openspec add-design-critic).
  const criticAgent = path.join(pluginRoot, 'agents', 'design-critic.md');
  if (!(await pathExists(criticAgent))) problems.push('missing agents/design-critic.md');
  else if (!rubricRegionIsCurrent(await fs.readFile(criticAgent, 'utf8'), rubricFromPrompts(localPrompts))) problems.push('stale rubric in agents/design-critic.md');

  // Skills name tools by their bare names, so they work with the plugin's server
  // and with the desktop extension's (openspec add-desktop-extension-bundle).
  problems.push(...(await prefixedToolNames(repoRoot)));

  // claude.ai and Claude Desktop warn "SKILL.md description cannot contain XML
  // tags" and store the description with angle brackets removed.
  for (const dir of await fs.readdir(committedSkillsDir)) {
    const file = path.join(committedSkillsDir, dir, 'SKILL.md');
    if (!(await pathExists(file))) continue;
    const description = (await fs.readFile(file, 'utf8')).match(/^description:(.*)$/m)?.[1] ?? '';
    if (/[<>]/.test(description)) problems.push(`skills/${dir}/SKILL.md: description has < or >, which claude.ai strips (reword the source prompt)`);
  }

  if (problems.length > 0) {
    console.error(
      `Claude Code skills drift detected:\n${problems.map((p) => `  - ${p}`).join('\n')}\n` +
        `Run \`npm run sync-content\` and commit the refreshed packages/claude-plugin/skills/ and packages/claude-plugin-local/skills/.`,
    );
    process.exit(1);
  }

  console.log(`packages/claude-plugin/skills/ (hosted) and packages/claude-plugin-local/skills/ (local) are in sync with the curated content (${entries.length} entries).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
