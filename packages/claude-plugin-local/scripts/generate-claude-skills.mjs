#!/usr/bin/env node
// Generates one explicit-only Claude Code skill per curated Feima Design
// entry (see packages/content/scripts/curatedEntries.mjs for the shared
// detection logic shared with packages/vscode's chatPromptFiles generator).
// `disable-model-invocation: true` gives each one exactly the old
// "explicit-only shortcut" behavior a flat commands/*.md file used to (that
// format is now legacy — see openspec/changes/agent-plugin-support/design.md
// Decision 4's correction). Run as part of `npm run sync-content`.
// Idempotent: clears and rewrites the generated skill folders on every run.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectCuratedEntries } from '../../content/scripts/curatedEntries.mjs';
import { forVariant, loadLocalPrompts, promptIsForHost, promptIsForVariant, renderPromptBody } from '../../content/scripts/localPrompts.mjs';
import { buildRemixableExamplesReference } from '../../content/scripts/remixableExamplesReference.mjs';
import { fillVoiceRegion, loadVoice } from '../../content/scripts/voice.mjs';
import { fillRubricRegion, rubricFromPrompts } from '../../content/scripts/critiqueRubric.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// The agent lives in packages/claude-plugin, the plugin submitted to the Claude
// plugin directory; build-local-plugin.mjs copies it into this one. Skills are
// rendered twice (openspec add-hosted-skill-sets): the hosted text into
// packages/claude-plugin (it connects to the hosted server), the local text into
// packages/claude-plugin-local. Skills marked hosted: none are local only.
const pluginRoot = path.resolve(__dirname, '..', '..', 'claude-plugin');
const assetsRoot = path.resolve(pluginRoot, '..', 'content', 'assets', 'open-design');
const SKILL_DIRS = { hosted: path.join(pluginRoot, 'skills'), local: path.resolve(__dirname, '..', 'skills') };
// The overview's single source; each plugin gets its own render.
export const OVERVIEW_SOURCE = path.resolve(pluginRoot, '..', 'content', 'local', 'overview', 'SKILL.md');
const GENERATED_MARKER = '<!-- generated:curated-entry -->';
// The hand-authored overviews whose voice region this script fills (openspec plain-language-replies).
// The hand-authored critic agent whose rubric region this script fills (openspec add-design-critic).
const CRITIC_AGENT = path.join(pluginRoot, 'agents', 'design-critic.md');
const VSCODE_INSTRUCTIONS = path.resolve(pluginRoot, '..', 'vscode', 'instructions', 'open-design.instructions.md');

// A skill's folder must be named like its `name` (the Agent Skills spec); the
// Claude plugin directory's scan can't list a skill whose two differ.
function skillDirName(entry) {
  return entry.publicId.replace(/:/g, '-');
}

function skillMdContent(entry) {
  const placeholder = entry.examplePrompt
    ? entry.examplePrompt.replace(/"/g, '\\"')
    : `What do you want to build with ${entry.displayName}?`;
  // Hyphens, not colons: VS Code's chat input treats a colon in a prompt
  // name as a subcommand separator and renders/inserts it as a literal
  // space (`od:video:x` -> `/od video x`), which looks broken next to
  // Claude Code's own colon-preserving display. A hyphenated form renders
  // identically (and is typed identically) everywhere.
  const invocationName = skillDirName(entry);
  return `---
name: "${invocationName}"
description: ${entry.displayName} (Feima Design) — use only when the user explicitly runs this skill
disable-model-invocation: true
argument-hint: a brief describing what to build (optional — defaults to a starting example)
---

${GENERATED_MARKER}

Use the Feima Design skill \`${entry.publicId}\` (${entry.displayName}).

Brief: "$ARGUMENTS", or if empty: "${placeholder}"

Call \`prepare_feima_design_brief\` (the feima-design MCP server's tool) with skillId "${entry.publicId}" and this brief — call \`list_feima_design_design_systems\` first if the user names a brand or visual direction, or \`recommend_feima_design_design_systems\` if they name none and no design system is active. Author the files yourself with your own file-editing tools per the returned instructions, then call \`register_feima_design_artifact\`.
`;
}

// Hand-written, host-agnostic prompts from packages/content/local/prompts/
// (e.g. feima-design-social-post), rendered as explicit-only skills.
// Unlike the per-entry curated skills, these are workflows the model should
// reach on its own for a matching request — so no disable-model-invocation.
function localPromptSkillMdContent(prompt, variant = 'local') {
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

async function isGeneratedSkillDir(dir) {
  const skillMd = path.join(dir, 'SKILL.md');
  if (!(await pathExists(skillMd))) return false;
  const content = await fs.readFile(skillMd, 'utf8');
  return content.includes(GENERATED_MARKER);
}

async function main() {
  const entries = await collectCuratedEntries(assetsRoot);
  const prompts = (await loadLocalPrompts(assetsRoot)).filter((p) => promptIsForHost(p, 'claude'));

  // The voice region is filled in the overview's source, then rendered.
  const voice = await loadVoice(assetsRoot);
  // The overview source keeps the regions (each build renders its variant); VS Code's instructions are local only.
  await fs.writeFile(OVERVIEW_SOURCE, fillVoiceRegion(await fs.readFile(OVERVIEW_SOURCE, 'utf8'), voice));
  await fs.writeFile(VSCODE_INSTRUCTIONS, fillVoiceRegion(await fs.readFile(VSCODE_INSTRUCTIONS, 'utf8'), forVariant(voice, 'local').trim()));
  const overview = await fs.readFile(OVERVIEW_SOURCE, 'utf8');
  const reference = await buildRemixableExamplesReference(assetsRoot);

  for (const [variant, skillsDir] of Object.entries(SKILL_DIRS)) {
    await fs.mkdir(skillsDir, { recursive: true });
    const existing = await fs.readdir(skillsDir, { withFileTypes: true });
    for (const entry of existing) {
      if (!entry.isDirectory() || entry.name === 'feima-design') continue;
      const dir = path.join(skillsDir, entry.name);
      if (await isGeneratedSkillDir(dir)) await fs.rm(dir, { recursive: true, force: true });
    }

    for (const entry of entries) {
      const dir = path.join(skillsDir, skillDirName(entry));
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'SKILL.md'), skillMdContent(entry));
    }

    for (const prompt of prompts.filter((p) => promptIsForVariant(p, variant))) {
      const dir = path.join(skillsDir, prompt.name);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'SKILL.md'), localPromptSkillMdContent(prompt, variant));
    }

    const referencesDir = path.join(skillsDir, 'feima-design', 'references');
    await fs.mkdir(referencesDir, { recursive: true });
    await fs.writeFile(path.join(skillsDir, 'feima-design', 'SKILL.md'), forVariant(overview, variant));
    await fs.writeFile(path.join(referencesDir, 'remixable-examples.md'), reference);
  }

  await fs.writeFile(CRITIC_AGENT, fillRubricRegion(await fs.readFile(CRITIC_AGENT, 'utf8'), rubricFromPrompts(prompts)));

  const hostedCount = prompts.filter((p) => promptIsForVariant(p, 'hosted')).length;
  console.log(`Generated ${entries.length} curated and ${prompts.length} local-prompt Feima Design skills (${hostedCount} in the hosted plugin).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
