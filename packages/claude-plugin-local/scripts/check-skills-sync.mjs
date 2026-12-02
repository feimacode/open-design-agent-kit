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
import { loadLocalPrompts, promptIsForHost, renderPromptBody } from '../../content/scripts/localPrompts.mjs';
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
function localPromptSkillMdContent(prompt) {
  return `---
name: "${prompt.name}"
description: ${prompt.description}${prompt.modelTrigger ? ` — ${prompt.modelTrigger}` : ''}
argument-hint: ${prompt.argumentHint ?? 'a brief'}
---

<!-- generated:curated-entry -->

${renderPromptBody(prompt, `"$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "${prompt.placeholder}")`, 'claude')}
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
  const expectedIds = new Set([...entries.map(skillDirName), ...localPrompts.map((p) => p.name)]);

  const problems = [];

  for (const entry of entries) {
    const committedPath = path.join(committedSkillsDir, skillDirName(entry), 'SKILL.md');
    if (!(await pathExists(committedPath))) {
      problems.push(`missing generated skill for curated entry "${entry.id}" (skills/${skillDirName(entry)})`);
      continue;
    }
    const committed = await fs.readFile(committedPath, 'utf8');
    const expected = skillMdContent(entry);
    if (committed !== expected) problems.push(`stale generated skill content for "${entry.id}"`);
  }

  for (const prompt of localPrompts) {
    const committedPath = path.join(committedSkillsDir, prompt.name, 'SKILL.md');
    if (!(await pathExists(committedPath))) {
      problems.push(`missing generated skill for local prompt "${prompt.name}"`);
      continue;
    }
    if ((await fs.readFile(committedPath, 'utf8')) !== localPromptSkillMdContent(prompt)) {
      problems.push(`stale generated skill content for local prompt "${prompt.name}"`);
    }
  }

  // Only flags directories the generator itself would recognize as its own
  // output (carrying the generated-marker) — mirrors generate-claude-skills.mjs's
  // own cleanup check exactly, so a user's hand-authored skill under
  // skills/ (no marker) is never mistaken for drift.
  const existingDirs = (await fs.readdir(committedSkillsDir, { withFileTypes: true }))
    .filter((e) => e.isDirectory() && e.name !== 'feima-design')
    .map((e) => e.name);
  for (const dirName of existingDirs) {
    if (expectedIds.has(dirName)) continue;
    const skillMdPath = path.join(committedSkillsDir, dirName, 'SKILL.md');
    if (!(await pathExists(skillMdPath))) continue;
    const content = await fs.readFile(skillMdPath, 'utf8');
    if (content.includes('<!-- generated:curated-entry -->')) {
      problems.push(`stale generated skill directory not in the current curated set: "${dirName}"`);
    }
  }

  const referencePath = path.join(committedSkillsDir, 'feima-design', 'references', 'remixable-examples.md');
  if (!(await pathExists(referencePath))) {
    problems.push('missing skills/feima-design/references/remixable-examples.md');
  } else {
    const committedReference = await fs.readFile(referencePath, 'utf8');
    const expectedReference = await buildRemixableExamplesReference(assetsRoot);
    if (committedReference !== expectedReference) problems.push('stale skills/feima-design/references/remixable-examples.md');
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
  for (const file of [
    path.join(committedSkillsDir, 'feima-design', 'SKILL.md'),
    path.join(repoRoot, '.agents', 'skills', 'feima-design', 'SKILL.md'),
    path.join(repoRoot, 'packages', 'cli', 'assets', 'claude-skills', 'feima-design', 'SKILL.md'),
    path.join(repoRoot, 'packages', 'cli', 'assets', 'codex-skills', 'feima-design', 'SKILL.md'),
    path.join(repoRoot, 'packages', 'vscode', 'instructions', 'open-design.instructions.md'),
  ]) {
    if ((await pathExists(file)) && !voiceRegionIsCurrent(await fs.readFile(file, 'utf8'), voice)) problems.push(`stale or missing voice block in ${path.relative(repoRoot, file)}`);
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
        `Run \`npm run sync-content\` and commit the refreshed packages/claude-plugin/skills/.`,
    );
    process.exit(1);
  }

  console.log(`packages/claude-plugin/skills/ is in sync with the curated content (${entries.length} entries).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
